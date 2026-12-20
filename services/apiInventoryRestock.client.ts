export type InventoryRestockRecommendationType =
  | "restock"
  | "high_demand_watchlist";

export type InventoryRestockSuggestion = {
  stockUnitId: string;
  productId: string;
  variantId?: string;

  name: string;

  type: InventoryRestockRecommendationType;
  priority: "high" | "medium" | "low";
  suggestedRestock: number;
  reason: string;

  demandTrend: "increasing" | "stable" | "decreasing" | "insufficient_data";

  eventImpact: {
    level: "positive" | "neutral" | "uncertain";
    eventName: string;
    explanation: string;
  };

  inStock: number;
  lowStock: number;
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
  updatedAt: string;
};

export type InventoryRestockBatchSummary = {
  total: number;
  completed: number;
  failed: number;
  partial: boolean;
};

export type InventoryRestockResponse = {
  today: string;
  suggestions: InventoryRestockSuggestion[];
  receiptProgress?: RestockReceiptProgress[];

  model: string | null;
  generatedAt: string | null;

  cached: boolean;
  stale: boolean;
  staleReason?: string | null;

  diagnostics?: {
    matchedRows: number;
    ambiguousRows: number;
    unmatchedRows: number;
  };

  batchSummary?: InventoryRestockBatchSummary;
};

export type RecordRestockReceiptInput = {
  stockUnitId: string;
  receiptId: string;
  receivedQuantity: number;
};

export type RecordRestockReceiptResponse = {
  today: string;
  duplicate: boolean;
  progress: RestockReceiptProgress;
};

export async function fetchInventoryRestock(
  refresh = false,
): Promise<InventoryRestockResponse> {
  const response = await fetch(
    `/api/ai-insights/inventory-restock${refresh ? "?refresh=true" : ""}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(result?.error || "INVENTORY_RESTOCK_FAILED");
  }

  const data = result?.data;

  if (!data || typeof data !== "object") {
    throw new Error("INVALID_INVENTORY_RESTOCK_RESPONSE");
  }

  // Support both the direct response and the older nested insights structure.
  const insights = data.insights ?? data;

  return {
    today: data.today,
    suggestions: insights.suggestions ?? [],

    receiptProgress: insights.receiptProgress ?? data.receiptProgress ?? [],

    model: data.model ?? null,
    generatedAt: data.generatedAt ?? null,

    cached: data.cached === true,
    stale: data.stale === true,
    staleReason: data.staleReason ?? undefined,

    diagnostics: data.diagnostics,

    batchSummary: data.batchSummary,
  };
}

export async function recordRestockReceipt(
  input: RecordRestockReceiptInput,
): Promise<RecordRestockReceiptResponse> {
  const response = await fetch("/api/ai-insights/inventory-restock/receipt", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
    cache: "no-store",
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(result?.error || "INVENTORY_RESTOCK_RECEIPT_FAILED");
  }

  return result.data;
}
