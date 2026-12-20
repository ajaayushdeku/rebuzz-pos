import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

import { askAiService } from "@/lib/ai-insights/askAiService.server";

import { collectRestockData } from "./collector.server";
import { buildRestockBriefing } from "./briefing.server";
import { selectRestockCandidates } from "./candidateSelector.server";
import { chunkArray, runWithConcurrency } from "./batch.server";
import type { RestockStockUnit } from "./data.server";

import {
  INVENTORY_RESTOCK_PROMPT,
  INVENTORY_RESTOCK_SCHEMA,
  INVENTORY_RESTOCK_VERSION,
} from "./prompt";

import {
  parseInventoryRestockSuggestions,
  type RestockSuggestion,
} from "./parser.server";

const RESTOCK_BATCH_SIZE = 10;
const RESTOCK_BATCH_CONCURRENCY = 2;
const RESTOCK_BATCH_RETRIES = 1;

type EnrichedRestockSuggestion = RestockSuggestion & {
  productId: string;
  variantId?: string;
  name: string;
  inStock: number;
  lowStock: number;
};

/**
 * Inventory restock-specific AI response.
 *
 * This avoids relying on the generic AiInsightsResponse contract,
 * which does not contain receiptProgress.
 */
type InventoryRestockInsights = {
  suggestions: unknown[];
  receiptProgress?: RestockReceiptProgress[];
};

export type RestockReceiptProgress = {
  stockUnitId: string;
  suggestedRestock: number;
  receivedQuantity: number;
  remainingQuantity: number;
  status: "pending" | "partially_completed" | "completed";
  receipts: {
    receiptId: string;
    quantity: number;
    receivedAt: string;
  }[];
  updatedAt?: string;
};

export type InventoryRestockResult = {
  suggestions: EnrichedRestockSuggestion[];
  receiptProgress: RestockReceiptProgress[];
  today: string;
  model?: string;
  generatedAt?: string;
  cached: boolean;
  stale: boolean;
  staleReason?: string;
  diagnostics: Awaited<ReturnType<typeof collectRestockData>>["diagnostics"];

  batchSummary?: {
    total: number;
    completed: number;
    failed: number;
    partial: boolean;
  };
};

type GenerateInventoryRestockInput = {
  token: string;
  refresh?: boolean;
};

type BatchResult = {
  suggestions: RestockSuggestion[];
  receiptProgress: RestockReceiptProgress[];
  model?: string;
  generatedAt?: string;
  cached: boolean;
  stale: boolean;
  staleReason?: string;
};

class RestockBatchError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "RestockBatchError";
  }
}

function createBatchCacheKey(
  today: string,
  stockUnits: RestockStockUnit[],
): string {
  const hash = createHash("sha256")
    .update(JSON.stringify(stockUnits))
    .digest("hex")
    .slice(0, 24);

  return `inventory-restock:${INVENTORY_RESTOCK_VERSION}:${today}:${hash}`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Predictive restocking batch failed";
}

/**
 * Creates deterministic monitoring recommendations for stock units
 * with recorded sales activity.
 *
 * AI recommendations always take precedence over these fallbacks.
 */
function createMonitoringFallbacks(
  stockUnits: RestockStockUnit[],
  existingSuggestions: RestockSuggestion[],
): RestockSuggestion[] {
  const existingIds = new Set(
    existingSuggestions.map((suggestion) => suggestion.stockUnitId),
  );

  return stockUnits.flatMap((unit): RestockSuggestion[] => {
    if (existingIds.has(unit.id)) return [];

    const { days7, days14, days30 } = unit.sales;

    // Any recorded sales in the requested windows qualify for monitoring.
    if (days7 <= 0 && days14 <= 0 && days30 <= 0) {
      return [];
    }

    let reason: string;

    if (days7 > 0) {
      reason = `Recorded ${days7} sales in the last 7 days. Monitor remaining stock and future demand.`;
    } else if (days14 > 0) {
      reason = `Recorded ${days14} sales in the last 14 days. Monitor stock movement and future demand.`;
    } else {
      reason = `Recorded ${days30} sales in the last 30 days. Monitor whether demand continues.`;
    }

    return [
      {
        stockUnitId: unit.id,
        type: "high_demand_watchlist",
        priority: "low",
        suggestedRestock: 0,
        reason,
        demandTrend: "insufficient_data",
        eventImpact: {
          level: "neutral",
          eventName: "",
          explanation: "No event-based demand adjustment was established.",
        },
      },
    ];
  });
}

async function analyzeBatch({
  token,
  today,
  stockUnits,
  refresh,
}: {
  token: string;
  today: string;
  stockUnits: RestockStockUnit[];
  refresh: boolean;
}): Promise<BatchResult> {
  const briefing = buildRestockBriefing({
    today,
    stockUnits,
  });

  // console.log("[inventory-restock] batch input sizes:", {
  //   stockUnits: stockUnits.length,
  //   briefingCharacters: briefing.length,
  //   promptCharacters: INVENTORY_RESTOCK_PROMPT.length,
  //   schemaCharacters: JSON.stringify(INVENTORY_RESTOCK_SCHEMA).length,
  // });

  const cacheKey = createBatchCacheKey(today, stockUnits);

  let lastFailure: RestockBatchError | null = null;

  for (let attempt = 0; attempt <= RESTOCK_BATCH_RETRIES; attempt++) {
    const answer = await askAiService<InventoryRestockInsights>({
      token,
      briefing,
      systemInstruction: INVENTORY_RESTOCK_PROMPT,
      responseSchema: INVENTORY_RESTOCK_SCHEMA,
      cacheKey,
      refresh: refresh || attempt > 0,
      endpoint: "/ai-insights/inventory-restock",
    });

    if (answer.ok) {
      try {
        const { insights, model, generatedAt, cached, stale, staleReason } =
          answer.data;

        // Inspect the AI response before parsing.
        // console.log("[inventory-restock] raw AI response:", {
        //   insights,
        //   stockUnitIds: stockUnits.map((unit) => unit.id),
        // });

        // Validate and normalize AI-generated suggestions.
        const suggestions = parseInventoryRestockSuggestions(
          insights,
          stockUnits,
        );

        // Inspect the parsed result.
        // console.log("[inventory-restock] parsed AI suggestions:", {
        //   inputCount: Array.isArray(insights?.suggestions)
        //     ? insights.suggestions.length
        //     : 0,
        //   outputCount: suggestions.length,
        //   suggestions,
        // });

        // Preserve receipt progress returned by the backend.
        const receiptProgress: RestockReceiptProgress[] = Array.isArray(
          insights.receiptProgress,
        )
          ? insights.receiptProgress
          : [];

        return {
          suggestions,
          receiptProgress,
          model,
          generatedAt,
          cached: cached === true,
          stale: stale === true,
          staleReason,
        };
      } catch (error) {
        lastFailure = new RestockBatchError(
          `Invalid batch response: ${getErrorMessage(error)}`,
          502,
        );
      }
    } else {
      const response = answer.response;

      let errorMessage = `Batch failed with status ${response.status}`;

      try {
        const body = await response.clone().json();

        if (typeof body?.error === "string") {
          errorMessage = body.error;
        }
      } catch {
        // Keep the fallback error message.
      }

      lastFailure = new RestockBatchError(errorMessage, response.status);

      // Do not retry permanent client errors.
      if (
        response.status >= 400 &&
        response.status < 500 &&
        response.status !== 408 &&
        response.status !== 429
      ) {
        break;
      }
    }
  }

  throw lastFailure ?? new RestockBatchError("Restock batch failed", 502);
}

/**
 * Generates predictive restocking suggestions.
 *
 * Inventory and sales facts are collected server-side.
 * AI output is validated per batch before aggregation.
 * Receipt progress is preserved and aggregated across batches.
 */

export async function generateInventoryRestock({
  token,
  refresh = false,
}: GenerateInventoryRestockInput) {
  const collected = await collectRestockData(token);
  const { stockUnits, today, diagnostics } = collected;

  if (stockUnits.length === 0) {
    return {
      ok: true as const,
      data: {
        suggestions: [],
        receiptProgress: [],
        today,
        cached: false,
        stale: false,
        diagnostics,
        batchSummary: {
          total: 0,
          completed: 0,
          failed: 0,
          partial: false,
        },
      } satisfies InventoryRestockResult,
    };
  }

  // AI only analyzes products with potentially meaningful restocking signals.
  const candidates = selectRestockCandidates(stockUnits);

  // console.log("[inventory-restock] candidate selection:", {
  //   totalStockUnits: stockUnits.length,
  //   candidateCount: candidates.length,
  //   candidateIds: candidates.map((unit) => unit.id),
  // });

  // console.log(
  //   "[inventory-restock] candidate inventory details:",
  //   candidates.map((unit) => ({
  //     id: unit.id,
  //     name: unit.name,
  //     stock: unit.inStock,
  //     minimumStock: unit.lowStock,
  //     sales: unit.sales,
  //   })),
  // );

  const batches = chunkArray(candidates, RESTOCK_BATCH_SIZE);

  // No AI requests are necessary when there are no restock candidates.
  const batchResults =
    batches.length > 0
      ? await runWithConcurrency(
          batches,
          RESTOCK_BATCH_CONCURRENCY,
          async (batch) =>
            analyzeBatch({
              token,
              today,
              stockUnits: batch,
              refresh,
            }),
        )
      : [];

  const successfulResults = batchResults
    .filter(
      (result): result is PromiseFulfilledResult<BatchResult> =>
        result.status === "fulfilled",
    )
    .map((result) => result.value);

  const failedResults = batchResults.filter(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );

  // Preserve all valid AI recommendations.
  const parsedSuggestions = successfulResults.flatMap(
    (result) => result.suggestions,
  );

  // Automatically include eligible monitoring products omitted by AI.
  const monitoringFallbacks = createMonitoringFallbacks(
    stockUnits,
    parsedSuggestions,
  );

  // console.log("[inventory-restock] monitoring fallback:", {
  //   eligibleMonitoringItems: monitoringFallbacks.length,
  //   stockUnitIds: monitoringFallbacks.map(
  //     (suggestion) => suggestion.stockUnitId,
  //   ),
  // });

  // Combine AI recommendations and deterministic monitoring fallbacks.
  const combinedSuggestions = [...parsedSuggestions, ...monitoringFallbacks];

  // Only fail completely when no batch succeeded and no monitoring
  // recommendations can be produced.
  if (successfulResults.length === 0 && combinedSuggestions.length === 0) {
    const firstFailure = failedResults[0];

    return {
      ok: false as const,
      response: buildBatchFailureResponse(
        firstFailure?.reason ??
          new RestockBatchError("All inventory batches failed", 502),
      ),
    };
  }

  // console.log("[inventory-restock] aggregated suggestions:", {
  //   aiSuggestions: parsedSuggestions.length,
  //   monitoringFallbacks: monitoringFallbacks.length,
  //   totalSuggestions: combinedSuggestions.length,
  // });

  const receiptProgress = successfulResults.flatMap(
    (result) => result.receiptProgress,
  );

  const stockUnitMap = new Map(stockUnits.map((unit) => [unit.id, unit]));

  // Enrich all recommendations with verified POS inventory data.
  const suggestions = combinedSuggestions
    .map((suggestion): EnrichedRestockSuggestion | null => {
      const stockUnit = stockUnitMap.get(suggestion.stockUnitId);

      if (!stockUnit) return null;

      return {
        ...suggestion,
        productId: stockUnit.productId,
        variantId: stockUnit.variantId,
        name: stockUnit.displayName,
        inStock: stockUnit.inStock,
        lowStock: stockUnit.lowStock,
      };
    })
    .filter((item): item is EnrichedRestockSuggestion => item !== null);

  const models = [
    ...new Set(
      successfulResults
        .map((result) => result.model)
        .filter((model): model is string => Boolean(model)),
    ),
  ];

  const generatedAtValues = successfulResults
    .map((result) => result.generatedAt)
    .filter((value): value is string => Boolean(value));

  const staleBatch = successfulResults.find((result) => result.stale);

  const hasFailedBatches = failedResults.length > 0;

  const result: InventoryRestockResult = {
    suggestions: suggestions.sort((a, b) => {
      const priorityRank = {
        high: 0,
        medium: 1,
        low: 2,
      };

      return priorityRank[a.priority] - priorityRank[b.priority];
    }),

    receiptProgress,

    today,

    model: models.length === 1 ? models[0] : undefined,

    generatedAt:
      generatedAtValues.length > 0
        ? generatedAtValues.sort().at(-1)
        : undefined,

    cached:
      !hasFailedBatches &&
      successfulResults.length > 0 &&
      successfulResults.every((batch) => batch.cached),

    stale: successfulResults.some((batch) => batch.stale),

    staleReason: staleBatch?.staleReason,

    diagnostics,

    batchSummary: {
      total: batches.length,
      completed: successfulResults.length,
      failed: failedResults.length,
      partial: hasFailedBatches,
    },
  };

  return {
    ok: true as const,
    data: result,
  };
}

function buildBatchFailureResponse(reason: unknown) {
  const message = getErrorMessage(reason);

  const status = reason instanceof RestockBatchError ? reason.status : 502;

  return NextResponse.json(
    {
      error: message,
      code: "INVENTORY_RESTOCK_BATCH_FAILED",
    },
    { status },
  );
}
