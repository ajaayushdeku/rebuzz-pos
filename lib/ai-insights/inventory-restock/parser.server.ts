import type { RestockStockUnit } from "./data.server";

export type RestockRecommendationType = "restock" | "high_demand_watchlist";

export type RestockPriority = "high" | "medium" | "low";

export type RestockDemandTrend =
  | "increasing"
  | "stable"
  | "decreasing"
  | "insufficient_data";

export type RestockEventImpactLevel = "positive" | "neutral" | "uncertain";

export type RestockSuggestion = {
  stockUnitId: string;
  type: RestockRecommendationType;
  priority: RestockPriority;
  suggestedRestock: number;
  reason: string;
  demandTrend: RestockDemandTrend;
  eventImpact: {
    level: RestockEventImpactLevel;
    eventName: string;
    explanation: string;
  };
};

const RECOMMENDATION_TYPES: RestockRecommendationType[] = [
  "restock",
  "high_demand_watchlist",
];

const PRIORITIES: RestockPriority[] = ["high", "medium", "low"];

const DEMAND_TRENDS: RestockDemandTrend[] = [
  "increasing",
  "stable",
  "decreasing",
  "insufficient_data",
];

const EVENT_IMPACT_LEVELS: RestockEventImpactLevel[] = [
  "positive",
  "neutral",
  "uncertain",
];

const MAX_REASON_CHARS = 500;
const MAX_EVENT_NAME_CHARS = 100;
const MAX_EVENT_EXPLANATION_CHARS = 300;

const MAX_SUGGESTIONS = 100;

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";

  return value.trim().slice(0, maxLength);
}

/**
 * Validates and normalizes AI-generated inventory recommendations.
 *
 * Only stock units supplied by the application are accepted.
 * The AI cannot introduce unknown products or variants.
 *
 * Restock recommendations require a positive quantity.
 * Watchlist recommendations must have a quantity of zero.
 */
export function parseInventoryRestockSuggestions(
  value: unknown,
  stockUnits: RestockStockUnit[],
): RestockSuggestion[] {
  const list = (value as { suggestions?: unknown } | null)?.suggestions;

  if (!Array.isArray(list)) return [];

  const validUnits = new Map(stockUnits.map((unit) => [unit.id, unit]));

  const seen = new Set<string>();

  const suggestions: RestockSuggestion[] = [];

  for (const rawEntry of list) {
    if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
      continue;
    }

    const entry = rawEntry as Record<string, unknown>;

    const stockUnitId = cleanText(entry.stockUnitId, 200);

    if (!stockUnitId || !validUnits.has(stockUnitId)) {
      continue;
    }

    // Prevent duplicate recommendations for the same stock unit.
    if (seen.has(stockUnitId)) {
      continue;
    }

    const type = entry.type;

    if (!RECOMMENDATION_TYPES.includes(type as RestockRecommendationType)) {
      continue;
    }

    const priority = entry.priority;

    if (!PRIORITIES.includes(priority as RestockPriority)) {
      continue;
    }

    const suggestedRestock = entry.suggestedRestock;

    if (
      typeof suggestedRestock !== "number" ||
      !Number.isSafeInteger(suggestedRestock)
    ) {
      continue;
    }

    // Restock requires a positive quantity.
    if (type === "restock" && suggestedRestock < 1) {
      continue;
    }

    // Watchlist recommendations must never suggest immediate purchasing.
    if (type === "high_demand_watchlist" && suggestedRestock !== 0) {
      continue;
    }

    const reason = cleanText(entry.reason, MAX_REASON_CHARS);

    if (!reason) continue;

    const demandTrend = entry.demandTrend;

    if (!DEMAND_TRENDS.includes(demandTrend as RestockDemandTrend)) {
      continue;
    }

    const rawEventImpact = entry.eventImpact;

    if (
      !rawEventImpact ||
      typeof rawEventImpact !== "object" ||
      Array.isArray(rawEventImpact)
    ) {
      continue;
    }

    const eventImpactData = rawEventImpact as Record<string, unknown>;

    const level = eventImpactData.level;

    if (!EVENT_IMPACT_LEVELS.includes(level as RestockEventImpactLevel)) {
      continue;
    }

    const eventName = cleanText(
      eventImpactData.eventName,
      MAX_EVENT_NAME_CHARS,
    );

    const explanation = cleanText(
      eventImpactData.explanation,
      MAX_EVENT_EXPLANATION_CHARS,
    );

    if (!explanation) continue;

    seen.add(stockUnitId);

    suggestions.push({
      stockUnitId,
      type: type as RestockRecommendationType,
      priority: priority as RestockPriority,
      suggestedRestock,
      reason,
      demandTrend: demandTrend as RestockDemandTrend,
      eventImpact: {
        level: level as RestockEventImpactLevel,
        eventName,
        explanation,
      },
    });

    if (suggestions.length >= MAX_SUGGESTIONS) {
      break;
    }
  }

  return suggestions;
}
