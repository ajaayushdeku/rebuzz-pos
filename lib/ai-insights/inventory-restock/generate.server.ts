import { askAiService } from "@/lib/ai-insights/askAiService.server";

import { collectRestockData } from "./collector.server";
import { buildRestockBriefing } from "./briefing.server";
import { INVENTORY_RESTOCK_PROMPT, INVENTORY_RESTOCK_SCHEMA } from "./prompt";
import {
  parseInventoryRestockSuggestions,
  type RestockSuggestion,
} from "./parser.server";

export type InventoryRestockResult = {
  suggestions: RestockSuggestion[];
  today: string;
  model?: string;
  generatedAt?: string;
  cached: boolean;
  stale: boolean;
  staleReason?: string;
  diagnostics: Awaited<ReturnType<typeof collectRestockData>>["diagnostics"];
};

type GenerateInventoryRestockInput = {
  token: string;
  refresh?: boolean;
};

/**
 * Generates predictive restocking suggestions using verified POS data.
 *
 * Inventory and sales information are collected server-side.
 * AI output is validated before being returned to the route.
 */
export async function generateInventoryRestock({
  token,
  refresh = false,
}: GenerateInventoryRestockInput) {
  const collected = await collectRestockData(token);

  if (collected.stockUnits.length === 0) {
    const result: InventoryRestockResult = {
      suggestions: [],
      today: collected.today,
      cached: false,
      stale: false,
      diagnostics: collected.diagnostics,
    };

    return {
      ok: true as const,
      data: result,
    };
  }

  const briefing = buildRestockBriefing({
    today: collected.today,
    stockUnits: collected.stockUnits,
  });

  // console.log("[inventory-restock] Prompt sizes:", {
  //   systemInstruction: INVENTORY_RESTOCK_PROMPT.length,
  //   briefing: briefing.length,
  //   responseSchema: JSON.stringify(INVENTORY_RESTOCK_SCHEMA).length,
  //   stockUnits: collected.stockUnits.length,
  // });

  const answer = await askAiService({
    token,
    briefing,
    systemInstruction: INVENTORY_RESTOCK_PROMPT,
    responseSchema: INVENTORY_RESTOCK_SCHEMA,

    // One daily restocking analysis per business.
    // Changing the prompt version retires previous cached answers.
    // cacheKey: `inventory-restock:${INVENTORY_RESTOCK_VERSION}:${collected.today}`,

    refresh,
    endpoint: "/ai-insights/inventory-restock",
  });

  if (!answer.ok) {
    return answer;
  }

  // console.log(
  //   "[inventory-restock] Stock unit details:",
  //   JSON.stringify(
  //     collected.stockUnits.map((unit) => ({
  //       id: unit.id,
  //       name: unit.displayName,
  //       inStock: unit.inStock,
  //       lowStock: unit.lowStock,
  //       sales: unit.sales,
  //     })),
  //     null,
  //     2,
  //   ),
  // );
  const { insights, model, generatedAt, cached, stale, staleReason } =
    answer.data;

  const parsedSuggestions = parseInventoryRestockSuggestions(
    insights,
    collected.stockUnits,
  );

  const stockUnitMap = new Map(
    collected.stockUnits.map((unit) => [unit.id, unit]),
  );

  const suggestions = parsedSuggestions
    .map((suggestion) => {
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
    .filter((item) => item !== null);

  const result: InventoryRestockResult = {
    suggestions,
    today: collected.today,
    model,
    generatedAt,
    cached: cached === true,
    stale: stale === true,
    staleReason,
    diagnostics: collected.diagnostics,
  };

  return {
    ok: true as const,
    data: result,
  };
}
