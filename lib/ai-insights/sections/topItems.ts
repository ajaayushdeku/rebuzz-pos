import {
  num,
  productMatcher,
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

export const TOP_ITEMS_VERSION = "v1";

export type TopItemStrategyType =
  | "promotion"
  | "pricing"
  | "combo"
  | "upsell"
  | "visibility";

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

interface ProductTotals {
  product: MenuProduct;
  units: number;
  revenue: number;
  netProfit: number;
  itemDiscount: number;
}

const STRATEGY_TYPES: TopItemStrategyType[] = [
  "promotion",
  "pricing",
  "combo",
  "upsell",
  "visibility",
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

Consider these strategy types:

1. promotion:
   Offers, campaigns, limited-time deals, or loyalty incentives.

2. pricing:
   Practical pricing experiments that could improve revenue
   or profit without unnecessarily reducing margins.

3. combo:
   Pairing the product with a complementary product from
   the supplied menu.

4. upsell:
   Ways staff can encourage customers to add, upgrade,
   or purchase the product.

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
