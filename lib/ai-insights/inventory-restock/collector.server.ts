import {
  fetchRestockInventory,
  fetchRestockSalesWindows,
  fetchRestockSeasonalSalesRows,
} from "@/lib/ai-insights/sections/posData.server";

import { nepalToday } from "@/lib/nepalDate";

import { prepareRestockData } from "./data.server";

/**
 * Collects fresh POS inventory, recent sales, and historical
 * seasonal sales, then prepares individual stock units.
 */
export async function collectRestockData(token: string) {
  const today = nepalToday();

  const [inventory, salesWindows, seasonalLastYear] = await Promise.all([
    fetchRestockInventory(token),
    fetchRestockSalesWindows(token, today),
    fetchRestockSeasonalSalesRows(token, today),
  ]);

  const { stockUnits, diagnostics } = prepareRestockData(inventory, {
    ...salesWindows,
    seasonalLastYear,
  });

  // console.log(
  //   "[inventory-restock] sales matching diagnostics:",
  //   JSON.stringify(diagnostics, null, 2),
  // );
  return {
    today,
    stockUnits,
    diagnostics,
  };
}
