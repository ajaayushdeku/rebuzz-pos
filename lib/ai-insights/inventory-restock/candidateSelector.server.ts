import type { RestockStockUnit } from "./data.server";

/**
 * Select stock units with meaningful restocking signals.
 *
 * This is a deterministic pre-filter, not the final recommendation.
 * AI decides whether to restock, watchlist, or omit each candidate.
 */
export function selectRestockCandidates(
  stockUnits: RestockStockUnit[],
): RestockStockUnit[] {
  return stockUnits.filter((unit) => {
    const { inStock, lowStock, sales } = unit;
    const { days7, days14, days30, seasonalLastYear } = sales;

    // Exclude units without any recent or historical demand evidence.
    if (days30 <= 0 && seasonalLastYear <= 0) {
      return false;
    }

    // Include critically low or depleted stock with demonstrated demand.
    if (inStock <= lowStock) {
      return true;
    }

    // Estimate demand over the next 14 days.
    const estimated14DayDemand = (days30 / 30) * 14;

    if (inStock <= Math.max(lowStock, estimated14DayDemand)) {
      return true;
    }

    // Compare the latest 7 days against the preceding 7 days.
    const previous7DaySales = Math.max(0, days14 - days7);

    const demandIsIncreasing =
      previous7DaySales > 0 && days7 >= 5 && days7 >= previous7DaySales * 1.25;

    if (demandIsIncreasing && inStock <= days30 * 2) {
      return true;
    }

    // Include meaningful historical seasonal demand.
    if (
      seasonalLastYear >= 5 &&
      inStock <= Math.max(lowStock * 2, seasonalLastYear)
    ) {
      return true;
    }

    // Include consistently high-selling products for monitoring.
    if (days30 >= 10 && inStock <= days30 * 2) {
      return true;
    }

    return false;
  });
}
