import type { RestockStockUnit } from "./data.server";

type BuildRestockBriefingInput = {
  today: string;
  stockUnits: RestockStockUnit[];
};

/**
 * Builds a factual briefing for AI-based inventory restocking.
 * All inventory and sales figures come from the POS data.
 */
export function buildRestockBriefing({
  today,
  stockUnits,
}: BuildRestockBriefingInput): string {
  if (stockUnits.length === 0) {
    return [
      `Analysis date: ${today}`,
      "",
      "No eligible stock-tracked products or variants were found.",
      "Return an empty suggestions array.",
    ].join("\n");
  }

  const lines = [
    `Analysis date: ${today}`,
    "",
    "INVENTORY AND SALES DATA",
    "",
    "CURRENT SALES WINDOWS:",
    "The 7-day, 14-day, and 30-day sales windows overlap.",
    "They represent different observation periods and must not be added together.",
    "",
    "HISTORICAL SEASONAL SALES:",
    "The seasonal sales figure represents the equivalent upcoming 30-day calendar period from the previous year.",
    "It is historical comparison data, not additional recent sales.",
    "Do not add historical sales to the current 30-day sales total.",
    "Use it only to identify possible recurring seasonal demand patterns.",
    "",
    "All quantities represent units sold or currently in stock.",
    "",
  ];

  for (const unit of stockUnits) {
    lines.push(
      [
        `Stock unit ID: ${unit.id}`,
        `Product: ${unit.name}`,
        `Category: ${unit.category.length ? unit.category.join(", ") : "Not specified"}`,
        `Stock unit: ${unit.displayName}`,
        `Current stock: ${unit.inStock}`,
        `Minimum stock threshold: ${unit.lowStock}`,
        "",
        `Sales (last 7 days): ${unit.sales.days7}`,
        `Sales (last 14 days): ${unit.sales.days14}`,
        `Sales (last 30 days): ${unit.sales.days30}`,
        `Sales (equivalent 30-day period last year): ${unit.sales.seasonalLastYear}`,
        "",
        `Selling price: ${unit.price}`,
        `Cost price: ${unit.costPrice}`,
      ].join("\n"),
      "",
    );
  }

  return lines.join("\n").trim();
}
