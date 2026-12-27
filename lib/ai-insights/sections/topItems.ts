import {
  num,
  productMatcher,
  type DateWindow,
  type MenuProduct,
  type SalesByItemRow,
} from "./shared";

/** Ranking weights. Keep these consistent across every Top Items batch. */
export const TOP_ITEMS_WEIGHTS = {
  netProfit: 0.45,
  units: 0.35,
  revenue: 0.2,
} as const;

export const TOP_ITEMS_BATCH_SIZE = 3;
export const TOP_ITEMS_MAX_ITEMS = 15;
export const TOP_ITEMS_MAX_BATCHES = TOP_ITEMS_MAX_ITEMS / TOP_ITEMS_BATCH_SIZE;

export const TOP_ITEMS_VERSION = "v2";

export type TopItemStrategyType =
  | "promotion"
  | "pricing"
  | "combo"
  | "visibility_upsell";

export interface TopItemStrategy {
  type: TopItemStrategyType;
  title: string;
  description: string;
}

export interface RankedTopItem {
  id: string;
  rank: number;
  name: string;
  category: string | null;
  units: number;
  revenue: number;
  netProfit: number;
  itemDiscount: number;
  score: number;
}

export interface TopItemRecommendation extends RankedTopItem {
  strategies: TopItemStrategy[];
}

export interface TopItemDailySales {
  date: string;
  productId: string;
  unitsSold: number;
  revenue: number;
}

interface ComparisonMetric {
  current: number;
  previous: number | null;
  change: number | null;
  changePercent: number | null;
  comparisonAvailable: boolean;
}

interface TopItemDailyTrend {
  date: string;
  unitsSold: number;
  revenue: number;
}

interface TopItemWeeklyTrend {
  weekStart: string;
  weekEnd: string;
  unitsSold: number;
  revenue: number;
}

type PerformanceHighlightCode =
  | "strong_performer"
  | "high_demand"
  | "declining_sales"
  | "high_profit_margin"
  | "low_profit_margin"
  | "consistent_performance";

type PerformanceHighlightTone =
  | "success"
  | "info"
  | "warning"
  | "danger"
  | "neutral";

interface PerformanceHighlight {
  code: PerformanceHighlightCode;
  label: string;
  tone: PerformanceHighlightTone;
}

export interface TopItemAnalytics {
  itemId: string;
  productId: string;

  metrics: {
    unitsSold: ComparisonMetric;
    revenue: ComparisonMetric;
    netProfit: ComparisonMetric;
    averageSellingPrice: ComparisonMetric;
    revenueSharePct: ComparisonMetric;
    profitMarginPct: ComparisonMetric;
  };

  trend: {
    daily: TopItemDailyTrend[];
    weekly: TopItemWeeklyTrend[];
  };

  bestSellingDay: {
    date: string;
    unitsSold: number;
    revenue: number;
  } | null;

  averageDailyUnitsSold: number;
  performanceHighlight: PerformanceHighlight;
}

export interface TopItemsAnalytics {
  schemaVersion: "v1";
  calculatedAt: string;
  currency: string;
  periodDayCount: number;

  businessRevenue: ComparisonMetric;
  previousBusinessRevenue: number | null;

  previousPeriod: {
    start: string;
    end: string;
  };

  items: TopItemAnalytics[];
}

interface ProductTotals {
  product: MenuProduct;
  units: number;
  revenue: number;
  netProfit: number;
  itemDiscount: number;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundPercent(value: number): number {
  return Number(value.toFixed(1));
}

function comparisonMetric(
  current: number,
  previous: number | null,
): ComparisonMetric {
  const safeCurrent = roundMoney(current);

  // A zero or unavailable previous value is not a meaningful
  // percentage-comparison baseline.
  if (previous === null || !Number.isFinite(previous) || previous <= 0) {
    return {
      current: safeCurrent,
      previous: previous === null ? null : roundMoney(previous),
      change: null,
      changePercent: null,
      comparisonAvailable: false,
    };
  }

  const change = safeCurrent - previous;

  return {
    current: safeCurrent,
    previous: roundMoney(previous),
    change: roundMoney(change),
    changePercent: roundPercent((change / previous) * 100),
    comparisonAvailable: true,
  };
}

function calendarDayCount(window: DateWindow): number {
  const start = new Date(`${window.startDate}T00:00:00.000Z`);
  const end = new Date(`${window.endDate}T00:00:00.000Z`);

  return Math.max(
    0,
    Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1,
  );
}

function shiftDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Monday is the first day of each calendar week. */
function weekStartDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  const day = date.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  date.setUTCDate(date.getUTCDate() - daysSinceMonday);

  return date.toISOString().slice(0, 10);
}

function aggregateBusinessRevenue(rows: SalesByItemRow[]): number {
  return rows.reduce((total, row) => total + num(row.totalRevenue), 0);
}

function aggregateProductTotals(
  rows: SalesByItemRow[],
  menu: MenuProduct[],
): Map<string, { units: number; revenue: number; netProfit: number }> {
  const matchProduct = productMatcher(menu);
  const totals = new Map<
    string,
    { units: number; revenue: number; netProfit: number }
  >();

  for (const row of rows) {
    const product = matchProduct(row.itemName ?? "");
    if (!product) continue;

    const units = num(row.count);
    if (units <= 0) continue;

    const existing = totals.get(product.id) ?? {
      units: 0,
      revenue: 0,
      netProfit: 0,
    };

    existing.units += units;
    existing.revenue += num(row.totalRevenue);
    existing.netProfit += num(row.netProfit);

    totals.set(product.id, existing);
  }

  return totals;
}

// function aggregateDailyTrend(
//   productId: string,
//   dailySales: DailyProductSales[],
//   menu: MenuProduct[],
// ): TopItemDailyTrend[] {
//   const matchProduct = productMatcher(menu);

//   return dailySales.map(({ date, rows }) => {
//     let unitsSold = 0;
//     let revenue = 0;

//     for (const row of rows) {
//       const product = matchProduct(row.itemName ?? "");

//       if (product?.id !== productId) continue;

//       unitsSold += num(row.count);
//       revenue += num(row.totalRevenue);
//     }

//     return {
//       date,
//       unitsSold: roundMoney(unitsSold),
//       revenue: roundMoney(revenue),
//     };
//   });
// }

function aggregateDailyTrend(
  productId: string,
  dailySales: TopItemDailySales[],
): TopItemDailyTrend[] {
  return dailySales
    .filter((day) => day.productId === productId)
    .map(({ date, unitsSold, revenue }) => ({
      date,
      unitsSold: roundMoney(unitsSold),
      revenue: roundMoney(revenue),
    }));
}

function aggregateWeeklyTrend(
  daily: TopItemDailyTrend[],
  period: DateWindow,
): TopItemWeeklyTrend[] {
  const weeks = new Map<
    string,
    { weekStart: string; weekEnd: string; unitsSold: number; revenue: number }
  >();

  for (const day of daily) {
    const monday = weekStartDate(day.date);

    const existing = weeks.get(monday) ?? {
      weekStart: monday,
      weekEnd: shiftDate(monday, 6),
      unitsSold: 0,
      revenue: 0,
    };

    existing.unitsSold += day.unitsSold;
    existing.revenue += day.revenue;

    weeks.set(monday, existing);
  }

  return [...weeks.values()]
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .map((week) => ({
      ...week,
      // Clip the first and last calendar weeks to the selected period.
      weekStart:
        week.weekStart < period.startDate ? period.startDate : week.weekStart,
      weekEnd: week.weekEnd > period.endDate ? period.endDate : week.weekEnd,
      unitsSold: roundMoney(week.unitsSold),
      revenue: roundMoney(week.revenue),
    }));
}

function getBestSellingDay(
  daily: TopItemDailyTrend[],
): TopItemAnalytics["bestSellingDay"] {
  const best = daily.reduce<TopItemDailyTrend | null>((current, day) => {
    if (day.unitsSold <= 0) return current;

    if (!current || day.unitsSold > current.unitsSold) {
      return day;
    }

    return current;
  }, null);

  return best
    ? {
        date: best.date,
        unitsSold: best.unitsSold,
        revenue: best.revenue,
      }
    : null;
}

function getPerformanceHighlight(
  rank: number,
  unitsChange: ComparisonMetric,
  profitMarginPct: number,
  unitRank: number,
  totalItems: number,
): PerformanceHighlight {
  if (
    unitsChange.comparisonAvailable &&
    unitsChange.changePercent !== null &&
    unitsChange.changePercent <= -20
  ) {
    return {
      code: "declining_sales",
      label: "Declining Sales",
      tone: "danger",
    };
  }

  if (profitMarginPct >= 30) {
    return {
      code: "high_profit_margin",
      label: "High Profit Margin",
      tone: "success",
    };
  }

  if (profitMarginPct < 15) {
    return {
      code: "low_profit_margin",
      label: "Low Profit Margin",
      tone: "warning",
    };
  }

  if (totalItems > 0 && unitRank / totalItems <= 0.25) {
    return {
      code: "high_demand",
      label: "High Demand",
      tone: "info",
    };
  }

  if (rank <= 3) {
    return {
      code: "strong_performer",
      label: "Strong Performer",
      tone: "success",
    };
  }

  return {
    code: "consistent_performance",
    label: "Consistent Performance",
    tone: "neutral",
  };
}

const STRATEGY_TYPES: TopItemStrategyType[] = [
  "promotion",
  "pricing",
  "combo",
  "visibility_upsell",
];

/**
 * Aggregate sales rows by their matching menu product.
 *
 * Multiple rows can represent the same product because of variants,
 * different prices, payment methods, or customisations.
 */
export function rankTopItems(
  rows: SalesByItemRow[],
  menu: MenuProduct[],
): RankedTopItem[] {
  if (rows.length === 0 || menu.length === 0) return [];

  const matchProduct = productMatcher(menu);
  const totals = new Map<string, ProductTotals>();

  for (const row of rows) {
    const product = matchProduct(row.itemName ?? "");

    if (!product) continue;

    const units = num(row.count);
    const revenue = num(row.totalRevenue);
    const netProfit = num(row.netProfit);
    const itemDiscount = num(row.itemDiscount);

    if (units <= 0) continue;

    const existing = totals.get(product.id);

    if (existing) {
      existing.units += units;
      existing.revenue += revenue;
      existing.netProfit += netProfit;
      existing.itemDiscount += itemDiscount;
    } else {
      totals.set(product.id, {
        product,
        units,
        revenue,
        netProfit,
        itemDiscount,
      });
    }
  }

  const products = [...totals.values()];

  if (products.length === 0) return [];

  const maxUnits = Math.max(...products.map((p) => p.units));
  const maxRevenue = Math.max(...products.map((p) => p.revenue));
  const maxProfit = Math.max(...products.map((p) => p.netProfit));

  const scoreOf = (product: ProductTotals) => {
    const unitsScore = maxUnits > 0 ? product.units / maxUnits : 0;

    const revenueScore = maxRevenue > 0 ? product.revenue / maxRevenue : 0;

    const profitScore = maxProfit > 0 ? product.netProfit / maxProfit : 0;

    return (
      unitsScore * TOP_ITEMS_WEIGHTS.units +
      profitScore * TOP_ITEMS_WEIGHTS.netProfit +
      revenueScore * TOP_ITEMS_WEIGHTS.revenue
    );
  };

  return products
    .map((product) => ({
      product,
      score: scoreOf(product),
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.product.netProfit - a.product.netProfit ||
        b.product.units - a.product.units ||
        b.product.revenue - a.product.revenue ||
        a.product.product.name.localeCompare(b.product.product.name),
    )
    .map(({ product, score }, index) => ({
      id: product.product.id,
      rank: index + 1,
      name: product.product.name,
      category: product.product.categoryName,
      units: product.units,
      revenue: Math.round(product.revenue * 100) / 100,
      netProfit: Math.round(product.netProfit * 100) / 100,
      itemDiscount: Math.round(product.itemDiscount * 100) / 100,
      score: Number((score * 100).toFixed(1)),
    }));
}

export function buildTopItemsAnalytics({
  rankedItems,
  currentRows,
  previousRows,
  dailySales,
  menu,
  period,
  previousPeriod,
  currency,
  idPrefix,
}: {
  rankedItems: RankedTopItem[];
  currentRows: SalesByItemRow[];
  previousRows: SalesByItemRow[];
  dailySales: TopItemDailySales[];
  menu: MenuProduct[];
  period: DateWindow;
  previousPeriod: DateWindow;
  currency: string;
  idPrefix: string;
}): TopItemsAnalytics {
  const currentTotals = aggregateProductTotals(currentRows, menu);
  const previousTotals = aggregateProductTotals(previousRows, menu);

  const currentBusinessRevenue = aggregateBusinessRevenue(currentRows);
  const previousBusinessRevenue = aggregateBusinessRevenue(previousRows);

  const currentBusinessMetric = comparisonMetric(
    currentBusinessRevenue,
    previousBusinessRevenue,
  );

  // Rank products by units sold separately for the demand highlight.
  const unitRanks = new Map(
    [...rankedItems]
      .sort((a, b) => b.units - a.units)
      .map((item, index) => [item.id, index + 1]),
  );

  const items: TopItemAnalytics[] = rankedItems
    .slice(0, TOP_ITEMS_MAX_ITEMS)
    .map((item) => {
      const current = currentTotals.get(item.id) ?? {
        units: 0,
        revenue: 0,
        netProfit: 0,
      };

      const previous = previousTotals.get(item.id) ?? {
        units: 0,
        revenue: 0,
        netProfit: 0,
      };

      const averageSellingPrice =
        current.units > 0 ? current.revenue / current.units : 0;

      const previousAverageSellingPrice =
        previous.units > 0 ? previous.revenue / previous.units : 0;

      const revenueSharePct =
        currentBusinessRevenue > 0
          ? (current.revenue / currentBusinessRevenue) * 100
          : 0;

      const previousRevenueSharePct =
        previousBusinessRevenue > 0
          ? (previous.revenue / previousBusinessRevenue) * 100
          : 0;

      const profitMarginPct =
        current.revenue > 0 ? (current.netProfit / current.revenue) * 100 : 0;

      const previousProfitMarginPct =
        previous.revenue > 0
          ? (previous.netProfit / previous.revenue) * 100
          : 0;

      // const daily = aggregateDailyTrend(item.id, dailySales, menu);
      const daily = aggregateDailyTrend(item.id, dailySales);
      const weekly = aggregateWeeklyTrend(daily, period);

      const unitsMetric = comparisonMetric(current.units, previous.units);
      const revenueMetric = comparisonMetric(current.revenue, previous.revenue);
      const profitMetric = comparisonMetric(
        current.netProfit,
        previous.netProfit,
      );

      return {
        // Keep this ID consistent across batches so the analytics
        // snapshot can be associated with the saved recommendation.
        itemId: `${idPrefix}-${item.id}`,
        productId: item.id,

        metrics: {
          unitsSold: unitsMetric,
          revenue: revenueMetric,
          netProfit: profitMetric,
          averageSellingPrice: comparisonMetric(
            averageSellingPrice,
            previous.units > 0 ? previousAverageSellingPrice : null,
          ),
          revenueSharePct: comparisonMetric(
            revenueSharePct,
            previousBusinessRevenue > 0 ? previousRevenueSharePct : null,
          ),
          profitMarginPct: comparisonMetric(
            profitMarginPct,
            previous.revenue > 0 ? previousProfitMarginPct : null,
          ),
        },

        trend: {
          daily,
          weekly,
        },

        bestSellingDay: getBestSellingDay(daily),

        averageDailyUnitsSold: roundMoney(
          current.units / Math.max(1, calendarDayCount(period)),
        ),

        performanceHighlight: getPerformanceHighlight(
          item.rank,
          unitsMetric,
          profitMarginPct,
          unitRanks.get(item.id) ?? rankedItems.length,
          rankedItems.length,
        ),
      };
    });

  return {
    schemaVersion: "v1",
    calculatedAt: new Date().toISOString(),
    currency,
    periodDayCount: calendarDayCount(period),

    businessRevenue: currentBusinessMetric,
    previousBusinessRevenue: roundMoney(previousBusinessRevenue),

    previousPeriod: {
      start: previousPeriod.startDate,
      end: previousPeriod.endDate,
    },

    items,
  };
}

/** Select a three-product batch from the complete ranked list. */
export function getTopItemsBatch(
  rankedItems: RankedTopItem[],
  batch: number,
): RankedTopItem[] {
  if (!Number.isInteger(batch) || batch < 0 || batch >= TOP_ITEMS_MAX_BATCHES) {
    return [];
  }

  const start = batch * TOP_ITEMS_BATCH_SIZE;

  return rankedItems.slice(start, start + TOP_ITEMS_BATCH_SIZE);
}

/**
 * AI instructions.
 *
 * The system has already ranked the products. The model must only
 * generate sales-growth strategies for the supplied products.
 */
export const TOP_ITEMS_PROMPT = `
You are a practical sales growth advisor for a small shop,
cafe, or restaurant in Nepal.

The system has already identified the top-performing products
using actual sales, units sold, and net profit data.

Your task is NOT to rank products or decide which products
perform best.

For EVERY product supplied, generate exactly four distinct,
practical strategies that could help the business sell more
of that product while maintaining or improving profitability.

Consider these four strategy categories. Generate exactly
one strategy from each category for every product.

1. promotion:
   Offers, campaigns, limited-time deals, or loyalty incentives.

2. pricing:
   Practical pricing experiments that could improve revenue
   or profit without unnecessarily reducing margins.

3. combo:
   Pairing the product with a complementary product from
   the supplied menu.

4. visibility_upsell:
   Improving product visibility, staff recommendations,
   add-ons, upgrades, or ways to encourage customers to
   purchase the product.

You may use visibility instead of a strategy type above
when it provides a more useful and realistic opportunity.

IMPORTANT RULES:

- Return one recommendation entry for every supplied product.
- Use the exact productId provided by the system.
- Never rank, remove, or replace products.
- Never invent or modify product names, sales figures,
  units, revenue, profit, discounts, or ranking.
- Only recommend menu combinations using products from
  the supplied menu list.
- Never invent menu products, ingredients, or prices.
- If no suitable menu combination exists, use another
  strategy instead of inventing one.
- Avoid unnecessary discounts, especially when they
  could damage profitability.
- Do not suggest that a product is underperforming.
- Avoid generic or repetitive advice.
- Keep each strategy actionable and specific to the product.
- Consider the business context and the product's actual
  performance when generating suggestions.

Return only the structured response matching the schema.
`;

/** Structured response expected from the AI provider. */
export const TOP_ITEMS_SCHEMA = {
  type: "object",
  properties: {
    products: {
      type: "array",
      items: {
        type: "object",
        properties: {
          productId: {
            type: "string",
          },
          strategies: {
            type: "array",
            minItems: 4,
            maxItems: 4,
            items: {
              type: "object",
              properties: {
                type: {
                  type: "string",
                  enum: STRATEGY_TYPES,
                },
                title: {
                  type: "string",
                },
                description: {
                  type: "string",
                },
              },
              required: ["type", "title", "description"],
              additionalProperties: false,
            },
          },
        },
        required: ["productId", "strategies"],
        additionalProperties: false,
      },
    },
  },
  required: ["products"],
  additionalProperties: false,
} as const;

/**
 * Build the user briefing from trusted system-generated facts.
 *
 * Menu information is supplied so the AI can suggest genuine
 * product combinations rather than inventing menu items.
 */
export function topItemsBriefing(
  candidates: RankedTopItem[],
  currency: string,
  menu: MenuProduct[],
): string {
  const productDetails = candidates
    .map(
      (product) => `
Product ID: ${product.id}
Product: ${product.name}
Category: ${product.category ?? "Uncategorized"}
Overall ranking: #${product.rank}
Performance score: ${product.score}/100
Units sold: ${product.units}
Revenue: ${currency}${product.revenue.toLocaleString("en-US")}
Net profit: ${currency}${product.netProfit.toLocaleString("en-US")}
Discount given: ${currency}${product.itemDiscount.toLocaleString("en-US")}
`,
    )
    .join("\n");

  const menuDetails = menu
    .map(
      (product) =>
        `- ${product.name}${product.categoryName ? ` (${product.categoryName})` : ""}`,
    )
    .join("\n");

  return `
The system has selected the following products from the
complete period ranking.

Generate strategies ONLY for these products.

SELECTED PRODUCTS:

${productDetails}

AVAILABLE MENU PRODUCTS:

${menuDetails || "No additional menu information available."}

The ranking is already final. Do not calculate or change it.

For each selected product, return exactly four useful
and distinct sales-growth strategies.

Use the supplied product IDs exactly as provided.
`;
}

/**
 * Parse the AI response and attach trusted product information.
 *
 * The AI supplies strategies only. All product details,
 * metrics, scores, and ranks come from the system.
 */
export function parseTopItems(
  answer: unknown,
  candidates: RankedTopItem[],
  idPrefix: string,
): TopItemRecommendation[] {
  let parsed = answer;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }

  const response = parsed as { products?: unknown } | null | undefined;

  if (!response || !Array.isArray(response.products)) {
    return [];
  }

  const candidateMap = new Map(
    candidates.map((candidate) => [candidate.id, candidate]),
  );

  const seen = new Set<string>();
  const recommendations: TopItemRecommendation[] = [];

  for (const rawProduct of response.products) {
    if (!rawProduct || typeof rawProduct !== "object") continue;

    const productResponse = rawProduct as {
      productId?: unknown;
      strategies?: unknown;
    };

    const productId = productResponse.productId;

    if (typeof productId !== "string" || seen.has(productId)) {
      continue;
    }

    const candidate = candidateMap.get(productId);

    if (!candidate || !Array.isArray(productResponse.strategies)) {
      continue;
    }

    const strategies = productResponse.strategies
      .filter(
        (strategy): strategy is Record<string, unknown> =>
          !!strategy && typeof strategy === "object",
      )
      .filter(
        (strategy) =>
          typeof strategy.type === "string" &&
          STRATEGY_TYPES.includes(strategy.type as TopItemStrategyType) &&
          typeof strategy.title === "string" &&
          strategy.title.trim().length > 0 &&
          typeof strategy.description === "string" &&
          strategy.description.trim().length > 0,
      )
      .slice(0, 4)
      .map((strategy) => ({
        type: strategy.type as TopItemStrategyType,
        title: (strategy.title as string).trim(),
        description: (strategy.description as string).trim(),
      }));

    // Do not save incomplete recommendations.
    if (strategies.length !== 4) continue;

    seen.add(productId);

    recommendations.push({
      ...candidate,
      id: `${idPrefix}-${candidate.id}`,
      strategies,
    });
  }

  // Preserve the system's ranking order, regardless of AI response order.
  return candidates
    .map((candidate) =>
      recommendations.find((item) => item.id === `${idPrefix}-${candidate.id}`),
    )
    .filter((item): item is TopItemRecommendation => Boolean(item));
}
