import type { RestockStockUnit } from "./data.server";

type BuildRestockBriefingInput = {
  today: string;
  stockUnits: RestockStockUnit[];
};

/**
 * Builds a compact, factual briefing for AI-based inventory restocking.
 */
export function buildRestockBriefing({
  today,
  stockUnits,
}: BuildRestockBriefingInput): string {
  if (stockUnits.length === 0) {
    return [
      `Date: ${today}`,
      "No eligible stock-tracked products or variants.",
      "Return an empty suggestions array.",
    ].join("\n");
  }

  const lines = [
    `Date: ${today}`,
    `Stock units: ${stockUnits.length}`,
    "",
    "SALES FORMAT: [7d, 14d, 30d].",
    "Windows overlap; never add their quantities.",
    "Seasonal = sales during the equivalent upcoming 30-day period last year.",
    "Seasonal is historical comparison data, never additional current sales.",
    "Min = warning threshold, not an order quantity.",
    "Analyze every stock unit independently.",
    "",
    "INVENTORY:",
    "",
  ];

  for (const unit of stockUnits) {
    lines.push(
      [
        `ID: ${unit.id}`,
        `Product: ${unit.name}`,
        `Category: ${unit.category.length ? unit.category.join(", ") : "Not specified"}`,
        `Unit: ${unit.displayName}`,
        `Stock: ${unit.inStock}`,
        `Min: ${unit.lowStock}`,
        `Sales: [${unit.sales.days7},${unit.sales.days14},${unit.sales.days30}]`,
        `Seasonal: ${unit.sales.seasonalLastYear}`,
        `Price: ${unit.price}`,
        `Cost: ${unit.costPrice}`,
        "",
      ].join("\n"),
    );
  }

  return lines.join("\n").trim();
}
