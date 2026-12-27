/**
 * What the AI Insights section routes read from the POS, on the server.
 *
 * Each section route starts the same way — who is asking, whether they want a
 * fresh answer, what today is — and reads from the same few reports. Kept here
 * so the routes only differ in what they work out and what they ask.
 */

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { readCurrency } from "@/lib/ai-insights/collectBriefingData.server";
import {
  INVENTORY_PRODUCTS_PATH,
  mapInventoryProduct,
} from "@/lib/inventory/mapInventoryProduct";
import { nepalToday } from "@/lib/nepalDate";
import { stockOnHand } from "@/lib/salesVelocity";
import type { DailySalesRow } from "@/lib/ai-insights/sections/festivalPrep";
import type { ReportBill } from "@/lib/ai-insights/sections/hourPlaybook";
import type {
  CustomerRecord,
  HistoryPurchase,
} from "@/lib/ai-insights/sections/retention";
import type { EmployeeRecord } from "@/lib/ai-insights/sections/staffing";
import {
  MAX_MORE_BATCHES,
  shiftIsoDate,
  type DateWindow,
  type MenuProduct,
  type SalesByItemRow,
} from "@/lib/ai-insights/sections/shared";
import {
  RankedTopItem,
  TOP_ITEMS_MAX_ITEMS,
  TopItemDailySales,
} from "./topItems";

const BASE = process.env.NEXT_PUBLIC_API_URL;

const MAX_EXCLUDE = 40;
const MAX_EXCLUDE_CHARS = 200;

/**
 * A "Generate more" request: the next batch of cards for an answer already
 * on screen.
 *
 * `after` is that answer's `generatedAt`, so each batch is saved against the
 * answer it extends — a Refresh starts a new answer, and batches written for
 * the old one are never served as extensions of it. `exclude` is what the
 * section already shows, dismissed cards included, for the model not to
 * repeat.
 */
export interface MoreRequest {
  batch: number;
  after: string;
  exclude: string[];
}

type SectionRequest =
  | {
      ok: true;
      token: string;
      refresh: boolean;
      today: string;
      more: MoreRequest | null;
    }
  | { ok: false; response: NextResponse };

function readMore(raw: unknown): MoreRequest | null {
  const m = (raw ?? null) as Record<string, unknown> | null;
  if (!m) return null;
  const batch = m.batch;
  const after = m.after;
  if (
    typeof batch !== "number" ||
    !Number.isInteger(batch) ||
    batch < 1 ||
    batch > MAX_MORE_BATCHES ||
    typeof after !== "string" ||
    Number.isNaN(Date.parse(after))
  ) {
    return null;
  }
  const exclude = (Array.isArray(m.exclude) ? m.exclude : [])
    .filter((v): v is string => typeof v === "string" && v.trim() !== "")
    .slice(0, MAX_EXCLUDE)
    .map((v) => v.trim().slice(0, MAX_EXCLUDE_CHARS));
  return { batch, after, exclude };
}

/** The session, the refresh flag, today's date in Nepal, and any "more". */
export async function readSectionRequest(
  req: NextRequest,
): Promise<SectionRequest> {
  const token = (await cookies()).get("token")?.value;
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 }),
    };
  }

  const body = await req.json().catch(() => null);
  return {
    ok: true,
    token,
    // Strictly `true`, as at the AI service: only a deliberate refresh spends.
    refresh: body?.refresh === true,
    today: nepalToday(),
    more: readMore(body?.more),
  };
}

/**
 * Where a "Generate more" batch is saved.
 *
 * Its own section name (`…-more`), so the AI service's fallback to "the last
 * answer for this section" can never serve an extra batch as the section's
 * main answer, or the main answer as an extra batch. The answer it extends
 * and the batch number follow the date, all in the characters the service's
 * key allows.
 */
export function moreCacheKey(
  section: string,
  version: string,
  today: string,
  more: MoreRequest,
): string {
  const stamp = Math.floor(Date.parse(more.after) / 1000).toString(36);
  return `${section}-more:${version}:${today}-${stamp}-${more.batch}`;
}

/**
 * The lines that tell the model what is already on screen. Empty when nothing
 * is, so a first answer's briefing is unchanged.
 *
 * Takes only the part it reads rather than a whole `MoreRequest`. A `MoreRequest`
 * still satisfies it, so the day-scoped callers are unchanged — but the period
 * flow has no `after` timestamp to offer, and inventing one to satisfy a
 * parameter that is never read would be worse than widening the door.
 */
export function alreadyShownBriefing(
  more: { exclude: string[] } | null,
): string {
  if (!more || more.exclude.length === 0) return "";
  return [
    "",
    "",
    "Already shown to the owner — do not repeat these or close variations of them. Give different ones:",
    ...more.exclude.map((line) => `- ${line}`),
  ].join("\n");
}

/** The answer when a POS report a section needs did not load. */
export function salesDataUnavailable(section: string, error: unknown) {
  console.error(
    `[ai-insights/${section}] POS data failed:`,
    (error as Error)?.message,
  );
  return NextResponse.json(
    { error: "SALES_DATA_UNAVAILABLE" },
    { status: 502 },
  );
}

/** The business's currency symbol, "Rs" when it cannot be read. */
export async function currencySymbol(): Promise<string> {
  return (await readCurrency())?.symbol ?? "Rs";
}

async function posGet(token: string, path: string) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

/**
 * Shifts an ISO date by calendar years.
 * Clamps the day when the target year does not contain that date,
 * such as February 29 in a non-leap year.
 */
function shiftIsoYear(iso: string, years: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const targetYear = year + years;
  const lastDay = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();

  return new Date(Date.UTC(targetYear, month - 1, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export async function fetchSalesRows(
  token: string,
  { startDate, endDate }: DateWindow,
): Promise<SalesByItemRow[]> {
  const json = await posGet(
    token,
    `/business/report/salesByItem?startDate=${startDate}&endDate=${endDate}`,
  );
  // console.log(
  //   "[Sales Forecast] Sales by item response:",
  //   JSON.stringify(json.data?.slice?.(0, 5), null, 2),
  // );
  // console.log(
  //   "[Sales Forecast] Possible variant sales:",
  //   json.data?.filter((row: SalesByItemRow) => row.itemName?.includes("[")),
  // );
  return Array.isArray(json?.data) ? json.data : [];
}

/**
 * The sales report once per window, in parallel, oldest first.
 *
 * The report has no dates on its rows, only one row per price an item sold
 * at. Asked week by week, those rows become a timeline of prices.
 */
export async function fetchSalesRowsByWindow(
  token: string,
  windows: DateWindow[],
): Promise<SalesByItemRow[][]> {
  return Promise.all(windows.map((w) => fetchSalesRows(token, w)));
}

/** Fresh inventory data for predictive restocking, including variant stock. */
export async function fetchRestockInventory(
  token: string,
): Promise<ReturnType<typeof mapInventoryProduct>[]> {
  const json = await posGet(token, INVENTORY_PRODUCTS_PATH);
  const products: Record<string, unknown>[] = json?.data?.products ?? [];

  return products.map(mapInventoryProduct);
}

/** Raw sales rows for restocking, before any name-based merging. */
export async function fetchRestockSalesRows(
  token: string,
  window: DateWindow,
): Promise<{ itemName: string; count: number }[]> {
  const rows = await fetchSalesRows(token, window);

  return rows.flatMap((row) => {
    const itemName = row.itemName?.trim();
    const count = Number(row.count);

    if (!itemName || !Number.isFinite(count) || count <= 0) {
      return [];
    }

    return [{ itemName, count }];
  });
}

/** Three overlapping sales windows, calculated using Nepal's local date. */
export async function fetchRestockSalesWindows(
  token: string,
  today = nepalToday(),
) {
  const windows: DateWindow[] = [
    {
      startDate: shiftIsoDate(today, -6),
      endDate: today,
    },
    {
      startDate: shiftIsoDate(today, -13),
      endDate: today,
    },
    {
      startDate: shiftIsoDate(today, -29),
      endDate: today,
    },
  ];

  const [days7, days14, days30] = await Promise.all(
    windows.map((window) => fetchRestockSalesRows(token, window)),
  );

  return { days7, days14, days30 };
}

/**
 * Full sales rows for product-demand forecasting.
 *
 * Unlike fetchRestockSalesWindows, this preserves revenue and other
 * sales fields needed by the forecast.
 */
export async function fetchProductDemandSalesWindows(
  token: string,
  today = nepalToday(),
) {
  const windows: DateWindow[] = [
    {
      startDate: shiftIsoDate(today, -6),
      endDate: today,
    },
    {
      startDate: shiftIsoDate(today, -13),
      endDate: today,
    },
    {
      startDate: shiftIsoDate(today, -29),
      endDate: today,
    },
  ];

  const [days7, days14, days30] = await Promise.all(
    windows.map((window) => fetchSalesRows(token, window)),
  );

  return { days7, days14, days30 };
}

/**
 * Sales from the equivalent upcoming 30-day calendar period
 * in the previous year, used to identify seasonal demand patterns.
 *
 * Example:
 * Upcoming period: 2026-12-04 → 2027-01-02
 * Historical period: 2025-12-04 → 2026-01-02
 */
export async function fetchRestockSeasonalSalesRows(
  token: string,
  today = nepalToday(),
) {
  const upcomingStart = today;
  const upcomingEnd = shiftIsoDate(today, 29);

  const historicalWindow: DateWindow = {
    startDate: shiftIsoYear(upcomingStart, -1),
    endDate: shiftIsoYear(upcomingEnd, -1),
  };

  return fetchRestockSalesRows(token, historicalWindow);
}

/** Sales per day over a window. Days with no sales are not in the list. */
export async function fetchDailySales(
  token: string,
  { startDate, endDate }: DateWindow,
): Promise<DailySalesRow[]> {
  const json = await posGet(
    token,
    `/business/report/compare-sales-by-date?startDate=${startDate}&endDate=${endDate}`,
  );
  return Array.isArray(json?.data) ? json.data : [];
}

/** Every bill in a window, from the sales report. */
export async function fetchReportBills<T = ReportBill>(
  token: string,
  { startDate, endDate }: DateWindow,
): Promise<T[]> {
  const json = await posGet(
    token,
    `/business/report?startDate=${startDate}&endDate=${endDate}`,
  );
  const bills = json?.data?.report?.allBills;
  return Array.isArray(bills) ? bills : [];
}

/** The business's customers, with phone and loyalty points. */
export async function fetchCustomers(token: string): Promise<CustomerRecord[]> {
  const json = await posGet(token, "/business/users/roles/user");
  const users = json?.data?.users;
  return Array.isArray(users) ? users : [];
}

/**
 * One customer's purchases, items included.
 *
 * Read only for the few customers a section is about. An empty list when it
 * fails: a card without "usually orders" is still worth showing.
 */
export async function fetchCustomerHistory(
  token: string,
  customerId: string,
): Promise<HistoryPurchase[]> {
  try {
    const json = await posGet(
      token,
      `/business/users/${encodeURIComponent(customerId)}/history`,
    );
    const purchases = json?.customerPurchases;
    return Array.isArray(purchases) ? purchases : [];
  } catch {
    return [];
  }
}

/** The people on the staff list. */
export async function fetchEmployees(token: string): Promise<EmployeeRecord[]> {
  const json = await posGet(token, "/business/users/roles/employee");
  const users = json?.data?.users;
  return Array.isArray(users) ? users : [];
}

/** Category id → name. An empty map when the list cannot be read. */
async function fetchCategoryNames(token: string): Promise<Map<string, string>> {
  try {
    const json = await posGet(token, "/business/categories/");
    const list: { _id?: string; name?: string }[] =
      json?.data?.categories ?? [];
    return new Map(
      list
        .filter((c) => c._id && c.name)
        .map((c) => [String(c._id), String(c.name)]),
    );
  } catch {
    // Names are a nicety for the model; a menu without them still works.
    return new Map();
  }
}

/** A product's category field, which arrives as an id, a list, or an object. */
function categoryName(raw: unknown, names: Map<string, string>): string | null {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first === "string") return names.get(first) ?? null;
  if (first && typeof first === "object") {
    const obj = first as { name?: unknown; _id?: unknown };
    if (typeof obj.name === "string") return obj.name;
    if (typeof obj._id === "string") return names.get(obj._id) ?? null;
  }
  return null;
}

/**
 * The menu: every product with its price, cost, stock and description.
 *
 * Read from the endpoint that carries variants, for the reason given on
 * INVENTORY_PRODUCTS_PATH: without them, a product whose stock lives on its
 * variants looks empty.
 */
export async function fetchMenu(token: string): Promise<MenuProduct[]> {
  const [json, names] = await Promise.all([
    posGet(token, INVENTORY_PRODUCTS_PATH),
    fetchCategoryNames(token),
  ]);
  const raw: Record<string, unknown>[] = json?.data?.products ?? [];

  return raw.map((p) => {
    const item = mapInventoryProduct(p);
    const variants = item.variants ?? [];
    const variantPrices = variants.map((v) => v.price).filter((v) => v > 0);
    const variantCosts = variants.map((v) => v.costPrice).filter((v) => v > 0);

    return {
      id: item.id,
      name: item.name.trim(),
      categoryName: categoryName(p.categories, names),
      price:
        item.price > 0
          ? item.price
          : variantPrices.length > 0
            ? Math.min(...variantPrices)
            : 0,
      costPrice:
        (item.costPrice ?? 0) > 0
          ? item.costPrice
          : variantCosts.length > 0
            ? Math.min(...variantCosts)
            : 0,
      description:
        typeof p.description === "string" ? p.description.trim() : "",
      isAvailable: item.isAvailable,
      stock: stockOnHand(item),
      usesStocks: item.usesStocks,
      variantNames: variants
        .map((v) => v.optionValues.join(" · "))
        .filter(Boolean),

      // Preserve the product's own creation date.
      createdAt: item.createdAt ?? null,
      updatedAt: item.updatedAt ?? null,

      // Preserve each variant combination's individual timestamps.
      variants: variants.map((variant) => ({
        id: variant.id,
        optionValues: variant.optionValues,
        price: variant.price,
        costPrice: variant.costPrice,
        stock: variant.inStock,
        isAvailable: variant.isAvailable,
        createdAt: variant.createdAt ?? null,
        updatedAt: variant.updatedAt ?? null,
      })),
    };
  });
}

export interface DailyProductSales {
  date: string;
  rows: SalesByItemRow[];
}

export interface ItemSalesHistoryDailyRow {
  date: string;
  quantitySold: number;
  averageSellingPrice: number;
  averageCostPrice: number;
  totalRevenue: number;
  totalTax: number;
  totalCost: number;
  totalDiscount: number;
  netProfit: number;
  totalBills: number;
  variantBreakdown?: {
    variantId: string;
    variantName: string;
    quantitySold: number;
    averageSellingPrice: number;
    averageCostPrice: number;
    totalRevenue: number;
    totalTax: number;
    totalCost: number;
    totalDiscount: number;
    netProfit: number;
    totalBills: number;
  }[];
}

export interface ItemSalesHistoryData {
  product: {
    id: string;
    name: string;
    hasVariants: boolean;
  };
  variant?: {
    id: string;
    name: string;
    currentVariantId: string | null;
  };
  summary: {
    totalQuantitySold: number;
    totalRevenue: number;
    totalTax: number;
    totalCost: number;
    totalDiscount: number;
    netProfit: number;
    totalBills: number;
  };
  dailySales: ItemSalesHistoryDailyRow[];
}

export async function fetchDailyProductSales(
  token: string,
  { startDate, endDate }: DateWindow,
  concurrency = 5,
): Promise<DailyProductSales[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Daily sales concurrency must be a positive integer.");
  }

  if (startDate > endDate) {
    throw new Error("Daily sales start date must not be after end date.");
  }

  const dates: string[] = [];

  // Include every calendar day, even days with no sales.
  for (let date = startDate; date <= endDate; date = shiftIsoDate(date, 1)) {
    dates.push(date);
  }

  const results: DailyProductSales[] = [];

  // Fetch a limited number of daily reports concurrently.
  for (let i = 0; i < dates.length; i += concurrency) {
    const batch = dates.slice(i, i + concurrency);

    const batchResults = await Promise.all(
      batch.map(async (date) => ({
        date,
        rows: await fetchSalesRows(token, {
          startDate: date,
          endDate: date,
        }),
      })),
    );

    results.push(...batchResults);
  }

  return results;
}

/**
 * Sales history for one product over a date range.
 *
 * Without variantId:
 * - Returns product-level sales.
 * - For products with variants, includes aggregated sales across variants.
 *
 * With variantId:
 * - Returns sales for the requested variant only.
 *
 * Unlike fetchDailyProductSales, this requires only one request
 * regardless of how many days are in the requested period.
 */
export async function fetchItemSalesHistory(
  token: string,
  productId: string,
  window: DateWindow,
  variantId?: string,
): Promise<ItemSalesHistoryData> {
  if (!productId?.trim()) {
    throw new Error("Item sales history requires a product ID.");
  }

  const { startDate, endDate } = window;

  if (startDate > endDate) {
    throw new Error(
      "Item sales history start date must not be after end date.",
    );
  }

  const params = new URLSearchParams({
    startDate,
    endDate,
  });

  if (variantId?.trim()) {
    params.set("variantId", variantId);
  }

  const json = await posGet(
    token,
    `/business/report/item/${encodeURIComponent(productId)}/salesHistory?${params.toString()}`,
  );

  const data = json?.data;

  if (!data || !Array.isArray(data.dailySales)) {
    throw new Error(
      `Invalid item sales history response for product ${productId}.`,
    );
  }

  return data as ItemSalesHistoryData;
}

export async function fetchTopItemsDailySales(
  token: string,
  rankedItems: RankedTopItem[],
  window: { startDate: string; endDate: string },
  concurrency = 5,
): Promise<TopItemDailySales[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Top Items concurrency must be a positive integer.");
  }

  // Only the products displayed in Top Items analytics need daily history.
  const items = rankedItems.slice(0, TOP_ITEMS_MAX_ITEMS);

  // Generate every date in the requested period, inclusive.
  const dates: string[] = [];

  for (
    let date = window.startDate;
    date <= window.endDate;
    date = new Date(new Date(`${date}T00:00:00.000Z`).getTime() + 86400000)
      .toISOString()
      .slice(0, 10)
  ) {
    dates.push(date);
  }

  const results: TopItemDailySales[] = [];

  // Fetch product histories in controlled batches.
  for (let i = 0; i < items.length; i += concurrency) {
    const batch = items.slice(i, i + concurrency);

    const batchResults = await Promise.all(
      batch.map(async (item) => {
        try {
          const history = await fetchItemSalesHistory(token, item.id, window);

          return {
            productId: item.id,
            dailySales: history.dailySales,
          };
        } catch (error) {
          console.error(
            `[Top Items] Sales history failed for ${item.name}:`,
            error,
          );

          // Keep analytics generation working if one product's history fails.
          return {
            productId: item.id,
            dailySales: [],
          };
        }
      }),
    );

    for (const result of batchResults) {
      const historyByDate = new Map(
        result.dailySales.map((day) => [
          day.date,
          {
            unitsSold: Number(day.quantitySold) || 0,
            revenue: Number(day.totalRevenue) || 0,
          },
        ]),
      );

      // Include zero-sales days so daily trends remain continuous.
      for (const date of dates) {
        const day = historyByDate.get(date);

        results.push({
          date,
          productId: result.productId,
          unitsSold: day?.unitsSold ?? 0,
          revenue: day?.revenue ?? 0,
        });
      }
    }
  }

  return results;
}
