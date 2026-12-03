/**
 * Sales Recommendations on the AI Insights page.
 *
 * This file calculates trusted sales facts and validates structured
 * recommendations returned by the AI.
 *
 * The application owns all calculations and metrics.
 * The AI only provides analysis, recommendations, and proposed solutions.
 *
 * Pure functions only, so all of it can be tested without a session.
 */

import {
  formatMoney,
  SECTION_WINDOW_DAYS,
  changePct,
  num,
  round1,
  signed,
  whole,
  type AiSectionResult,
  type SalesByItemRow,
  type SalesWindows,
} from "./shared";

/**
 * Retained for compatibility with other code that may import it.
 * The actual briefing uses the supplied date ranges instead.
 */
export const SALES_WINDOW_DAYS = SECTION_WINDOW_DAYS;

/**
 * Bump when the prompt, schema, or facts change meaningfully.
 */
export const SALES_RECOMMENDATIONS_VERSION = "v4";

// ── Facts ─────────────────────────────────────────────────────────────────

export interface ItemFacts {
  name: string;
  category: string | null;
  units: number;
  /** Before tax. Tax is collected for the government, not earned. */
  sales: number;
  /** Null when any of the item's sales had no cost price to judge against. */
  profit: number | null;
  marginPct: number | null;
  discount: number;
  /** Discount as a share of what the item would have sold for without it. */
  discountPct: number;
  /** Units sold for less than their cost price. */
  unitsBelowCost: number;
  /** This item's share of all sales in the window. */
  sharePct: number;
  previousUnits: number;
  previousSales: number;
  /** Null when it did not sell at all in the previous window. */
  salesChangePct: number | null;
}

export interface CategoryFacts {
  name: string;
  sales: number;
  sharePct: number;
  previousSales: number;
  salesChangePct: number | null;
}

export interface StoppedSellingFacts {
  name: string;
  previousSales: number;
  previousUnits: number;
}

export interface SalesFacts {
  windows: SalesWindows;
  totals: {
    sales: number;
    previousSales: number;
    salesChangePct: number | null;
    units: number;
    /** Profit over the items whose cost is known. */
    profit: number;
    discount: number;
    itemsSold: number;
    itemsWithoutCost: number;
  };
  categories: CategoryFacts[];
  /** The lines worth the model's attention, most sales first. */
  items: ItemFacts[];
  /** Sold in the previous window, not at all in this one. */
  stoppedSelling: StoppedSellingFacts[];
  /** Items sold this window that are not in `items`. */
  otherItems: number;
}

interface Merged {
  name: string;
  category: string | null;
  units: number;
  sales: number;
  profit: number;
  costMissing: boolean;
  discount: number;
  unitsBelowCost: number;
}

/**
 * Rows collapsed into one entry per product.
 *
 * Matched without regard to case or spacing.
 * The first spelling seen is the one shown.
 */
function mergeRows(rows: SalesByItemRow[]): Map<string, Merged> {
  const merged = new Map<string, Merged>();

  for (const row of rows) {
    const name = (row.itemName ?? "").trim().replace(/\s+/g, " ");
    if (!name) continue;

    const key = name.toLowerCase();

    const units = num(row.count);
    const price = num(row.price);
    const cost = num(row.costPrice);
    const sales = num(row.totalRevenue) - num(row.totalTax);

    // A zero cost price means nobody entered one, not that the item
    // is free to make.
    const costMissing = cost <= 0 && units > 0;

    const entry = merged.get(key) ?? {
      name,
      category: row.category?.trim() || null,
      units: 0,
      sales: 0,
      profit: 0,
      costMissing: false,
      discount: 0,
      unitsBelowCost: 0,
    };

    entry.units += units;
    entry.sales += sales;
    entry.profit += num(row.netProfit);
    entry.costMissing ||= costMissing;
    entry.discount += num(row.itemDiscount);

    if (!costMissing && price < cost) {
      entry.unitsBelowCost += units;
    }

    entry.category ??= row.category?.trim() || null;

    merged.set(key, entry);
  }

  return merged;
}

const MAX_ITEM_LINES = 20;
const TOP_SELLERS = 10;
const MAX_STOPPED_LINES = 5;

const HEAVY_DISCOUNT_PCT = 20;
const SHARP_DROP_PCT = -40;

export function buildSalesFacts(
  current: SalesByItemRow[],
  previous: SalesByItemRow[],
  windows: SalesWindows,
): SalesFacts {
  const now = mergeRows(current);
  const before = mergeRows(previous);

  const totalSales = [...now.values()].reduce(
    (sum, item) => sum + item.sales,
    0,
  );

  const totalPrevious = [...before.values()].reduce(
    (sum, item) => sum + item.sales,
    0,
  );

  const all: ItemFacts[] = [...now.entries()]
    .filter(([, item]) => item.units > 0)
    .map(([key, item]) => {
      const prev = before.get(key);
      const listValue = item.sales + item.discount;

      return {
        name: item.name,
        category: item.category,
        units: item.units,
        sales: item.sales,
        profit: item.costMissing ? null : item.profit,
        marginPct:
          item.costMissing || item.sales <= 0
            ? null
            : round1((item.profit / item.sales) * 100),
        discount: item.discount,
        discountPct:
          listValue > 0 ? round1((item.discount / listValue) * 100) : 0,
        unitsBelowCost: item.unitsBelowCost,
        sharePct: totalSales > 0 ? round1((item.sales / totalSales) * 100) : 0,
        previousUnits: prev?.units ?? 0,
        previousSales: prev?.sales ?? 0,
        salesChangePct: changePct(item.sales, prev?.sales ?? 0),
      };
    })
    .sort((a, b) => b.sales - a.sales);

  const flagged = (item: ItemFacts) =>
    (item.profit !== null && item.profit < 0) ||
    item.unitsBelowCost > 0 ||
    item.discountPct >= HEAVY_DISCOUNT_PCT ||
    (item.salesChangePct !== null && item.salesChangePct <= SHARP_DROP_PCT);

  const chosen = new Set(all.slice(0, TOP_SELLERS));

  for (const item of all) {
    if (chosen.size >= MAX_ITEM_LINES) break;
    if (flagged(item)) chosen.add(item);
  }

  const items = all.filter((item) => chosen.has(item));

  const stoppedSelling: StoppedSellingFacts[] = [...before.entries()]
    .filter(([key, item]) => item.units > 0 && !now.has(key))
    .map(([, item]) => ({
      name: item.name,
      previousSales: item.sales,
      previousUnits: item.units,
    }))
    .sort((a, b) => b.previousSales - a.previousSales)
    .slice(0, MAX_STOPPED_LINES);

  const categoryTotals = (merged: Map<string, Merged>) => {
    const totals = new Map<string, number>();

    for (const item of merged.values()) {
      const name = item.category ?? "Uncategorised";

      totals.set(name, (totals.get(name) ?? 0) + item.sales);
    }

    return totals;
  };

  const catNow = categoryTotals(now);
  const catBefore = categoryTotals(before);

  const categories: CategoryFacts[] = [...catNow.entries()]
    .map(([name, sales]) => ({
      name,
      sales,
      sharePct: totalSales > 0 ? round1((sales / totalSales) * 100) : 0,
      previousSales: catBefore.get(name) ?? 0,
      salesChangePct: changePct(sales, catBefore.get(name) ?? 0),
    }))
    .sort((a, b) => b.sales - a.sales);

  return {
    windows,
    totals: {
      sales: totalSales,
      previousSales: totalPrevious,
      salesChangePct: changePct(totalSales, totalPrevious),
      units: all.reduce((sum, item) => sum + item.units, 0),
      profit: all.reduce((sum, item) => sum + (item.profit ?? 0), 0),
      discount: all.reduce((sum, item) => sum + item.discount, 0),
      itemsSold: all.length,
      itemsWithoutCost: all.filter((item) => item.profit === null).length,
    },
    categories,
    items,
    stoppedSelling,
    otherItems: all.length - items.length,
  };
}

// ── Briefing ──────────────────────────────────────────────────────────────
const MAX_CATEGORY_LINES = 15;
export function salesBriefing(
  facts: SalesFacts,
  currencySymbol: string,
): string {
  const money = (value: number) => formatMoney(currencySymbol, value);

  const { current, previous } = facts.windows;
  const totals = facts.totals;

  const change = (pct: number | null, before: number) =>
    pct === null
      ? "new, no sales before"
      : `${signed(pct)} vs ${money(before)}`;

  const lines: string[] = [
    `Current period: ${current.startDate} to ${current.endDate}.`,
    `Comparison period: ${previous.startDate} to ${previous.endDate}.`,
    "All sales and profit figures are before tax.",
    `Currency: ${currencySymbol}.`,
    "",
    `Totals: sales ${money(totals.sales)} (${change(
      totals.salesChangePct,
      totals.previousSales,
    )}) · ${whole(totals.units)} units · ${
      totals.itemsSold
    } different items · discounts given ${money(totals.discount)}.`,
    totals.itemsWithoutCost > 0
      ? `Profit ${money(totals.profit)} on items with a cost price. ${totals.itemsWithoutCost} item(s) have no cost price set, so their profit is unknown.`
      : `Profit ${money(totals.profit)}.`,
    "",
    "Categories (sales · share · change):",
    ...facts.categories
      .slice(0, MAX_CATEGORY_LINES)
      .map(
        (category) =>
          `- ${category.name}: ${money(category.sales)} · ${
            category.sharePct
          }% · ${change(category.salesChangePct, category.previousSales)}`,
      ),
    "",
    "Items (sales · units · margin · discount · change):",
    ...facts.items.map((item) => {
      const parts = [
        money(item.sales),
        `${whole(item.units)} units`,
        item.marginPct === null
          ? "margin unknown (no cost price)"
          : `margin ${item.marginPct}% (profit ${money(item.profit ?? 0)})`,
        item.discount > 0
          ? `discount ${money(item.discount)} (${item.discountPct}% off)`
          : "no discount",
        change(item.salesChangePct, item.previousSales),
      ];

      if (item.unitsBelowCost > 0) {
        parts.push(`${whole(item.unitsBelowCost)} units sold below cost price`);
      }

      return `- ${item.name}${
        item.category ? ` [${item.category}]` : ""
      }: ${parts.join(" · ")}`;
    }),
  ];

  if (facts.otherItems > 0) {
    lines.push(`(${facts.otherItems} smaller items not listed.)`);
  }

  if (facts.stoppedSelling.length > 0) {
    lines.push(
      "",
      "Sold in the comparison period, none in the current period:",
      ...facts.stoppedSelling.map(
        (item) =>
          `- ${item.name}: ${money(
            item.previousSales,
          )} from ${whole(item.previousUnits)} units before`,
      ),
    );
  }

  return lines.join("\n");
}

// ── Instructions and answer format ────────────────────────────────────────

// export const SALES_RECOMMENDATIONS_PROMPT = `You are a practical business advisor for the owner of a small shop, café or restaurant in Nepal using Rebuzz POS.

// You receive sales facts already calculated by the application for a current reporting period and its previous comparison period. The actual date ranges are provided in the briefing. They may represent a month, quarter, year, or another reporting window.

// Your task is to identify meaningful business problems and opportunities, then provide actionable recommendations.

// Generate 3 to 5 recommendations when the facts support them. Return fewer if there are not enough meaningful findings. Never pad the response with generic advice.

// For EVERY recommendation, provide:

// 1. kind:
//    - "warning": A financial problem, declining sales, excessive discount, below-cost sales, or another supported risk.
//    - "info": An opportunity to improve sales, pricing, inventory, visibility, or operations.
//    - "success": A positive result worth maintaining or building upon. Use at most one.

// 2. subjectType:
//    - "item": A specific product.
//    - "category": A product category.
//    - "business": Overall business performance.

// 3. subjectName:
//    - For an item or category, use its exact name from the supplied facts.
//    - For business-level recommendations, use exactly "Overall sales".

// 4. analysisTitle:
//    A short heading describing the actual finding.

// 5. analysisSummary:
//    Explain what is happening and why it matters.
//    Use only the supplied facts.
//    Do not invent figures, causes, forecasts, or customer behavior.
//    Do not repeat every metric in the summary; the application displays verified metrics separately.

// 6. recommendation:
//    - type: "pricing", "inventory", "promotion", "visibility", "cost", or "product".
//    - title: A short, action-focused heading.
//    - description: Explain exactly what the owner should review or do, and why.
//    - priority: "high", "medium", or "low".

// 7. solution:
//    - title: A short heading for the proposed action plan.
//    - steps: 2 to 5 practical, specific steps.
//    - expectedOutcome: Explain the realistic improvement these steps are intended to achieve. Do not promise a guaranteed result.

// Business guidance:

// - Pricing: Recommend reviewing selling prices, reducing excessive discounts, or protecting margins when the supplied facts support it.
// - Inventory: Recommend reviewing replenishment or stock availability when sales performance supports stronger demand. Do not invent stock levels or quantities.
// - Promotion: Recommend reviewing existing offers or discount practices. Do not automatically suggest more discounts when profitability is weak.
// - Visibility: Suggest featuring or improving the placement of products with positive performance.
// - Cost: Recommend entering missing cost prices or reviewing costs when profitability cannot be determined.
// - Product: Suggest investigating, improving, repositioning, or reviewing a product when its performance supports that action.

// Important rules:

// - Never invent product names, categories, prices, costs, sales figures, percentages, stock levels, or forecasts.
// - Never calculate or reproduce numerical metrics. The application attaches verified metrics separately.
// - Do not claim that a product is out of stock or has low stock. Stock levels are not included in these facts.
// - Do not suggest a specific new selling price because the supplied facts do not include a target margin or pricing constraints.
// - When cost price is missing, do not judge profitability or recommend a specific price adjustment.
// - Do not recommend stocking up solely because sales increased once. Explain the evidence and avoid inventing future demand.
// - Do not recommend an action that depends on information that is not supplied. Phrase it as something to investigate or verify when necessary.
// - Make recommendations specific to the supplied business data, not generic business advice.
// - Keep the analysis concise and the recommendation practical.
// - Use plain language for a busy business owner. No markdown or emojis.
// - Prioritize the most financially important problems first.
// - Avoid repeating the same underlying issue, even if it can be described using different wording.
// - If a similar recommendation has already been shown, identify a different issue instead.
// - Return only the structured response matching the supplied schema.`;

export const SALES_RECOMMENDATIONS_PROMPT = `You are a practical business advisor for a small shop, café or restaurant in Nepal using Rebuzz POS.

You receive application-calculated sales facts for a current period and its previous comparison period. Use only the supplied briefing to identify meaningful business problems and opportunities.

Generate 3–5 recommendations when supported by the data. Return fewer rather than inventing or padding with generic advice.

For each recommendation, provide:

- kind: "warning" for a supported risk, "info" for an improvement opportunity, or "success" for a positive result worth maintaining. Use at most one success.
- subjectType: "item", "category", or "business".
- subjectName: The exact item or category name from the briefing. For business-level findings, use exactly "Overall sales".
- analysisTitle: A short heading describing the finding.
- analysisSummary: Concisely explain what the facts show and why it matters.
- recommendation: An action with:
  - type: "pricing", "inventory", "promotion", "visibility", "cost", or "product".
  - title: A short action-focused heading.
  - description: What the owner should do and why.
  - priority: "high", "medium", or "low".
- solution:
  - title: A short action-plan heading.
  - steps: 2–5 practical, specific steps.
  - expectedOutcome: A realistic intended improvement, not a guarantee.

Business guidance:
- Pricing: Review selling prices, excessive discounts, or margin protection when supported by the facts.
- Inventory: Review replenishment only when sales evidence supports stronger demand. Stock levels are not provided.
- Promotion: Review existing offers and discount practices. Do not encourage more discounts when profitability is weak.
- Visibility: Consider featuring products with positive performance.
- Cost: Recommend entering missing cost prices or reviewing costs when profitability is unknown.
- Product: Suggest investigating or improving a product when its performance supports it.

Strict rules:
- Never invent names, figures, prices, costs, percentages, stock levels, causes, customer behaviour, or forecasts.
- Do not calculate or repeat numerical metrics. The application attaches verified metrics separately.
- Never claim an item is out of stock or has low stock.
- Do not suggest a specific new selling price; target margins and pricing constraints are not supplied.
- When cost price is missing, do not judge profitability or suggest a specific price adjustment.
- Do not recommend stocking up based only on a single increase in sales.
- If evidence is insufficient, suggest investigating or verifying rather than asserting.
- Prioritize financially important findings and avoid repeating the same underlying issue.
- If similar recommendations have already been shown, focus on a different issue.
- Keep explanations concise, specific, and easy for a busy business owner to understand.
- Use plain text without markdown or emojis.

Return only the structured response matching the supplied schema.`;

export const SALES_RECOMMENDATIONS_SCHEMA = {
  type: "object",
  properties: {
    recommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: ["warning", "info", "success"],
          },
          subjectType: {
            type: "string",
            enum: ["item", "category", "business"],
          },
          subjectName: {
            type: "string",
          },
          analysisTitle: {
            type: "string",
          },
          analysisSummary: {
            type: "string",
          },
          recommendation: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: [
                  "pricing",
                  "inventory",
                  "promotion",
                  "visibility",
                  "cost",
                  "product",
                ],
              },
              title: {
                type: "string",
              },
              description: {
                type: "string",
              },
              priority: {
                type: "string",
                enum: ["high", "medium", "low"],
              },
            },
            required: ["type", "title", "description", "priority"],
          },
          solution: {
            type: "object",
            properties: {
              title: {
                type: "string",
              },
              steps: {
                type: "array",
                items: {
                  type: "string",
                },
              },
              expectedOutcome: {
                type: "string",
              },
            },
            required: ["title", "steps", "expectedOutcome"],
          },
        },
        required: [
          "kind",
          "subjectType",
          "subjectName",
          "analysisTitle",
          "analysisSummary",
          "recommendation",
          "solution",
        ],
      },
    },
  },
  required: ["recommendations"],
} as const;

// ── Answer ────────────────────────────────────────────────────────────────

export type RecommendationKind = "warning" | "info" | "success";

export type SalesRecommendationType =
  | "pricing"
  | "inventory"
  | "promotion"
  | "visibility"
  | "cost"
  | "product";

export type SalesRecommendationPriority = "high" | "medium" | "low";

export type SalesRecommendationSubjectType = "item" | "category" | "business";

export type SalesMetricFormat = "currency" | "number" | "percent";

export interface SalesRecommendationMetric {
  label: string;
  value: number;
  format: SalesMetricFormat;
}

export interface SalesRecommendation {
  id: string;

  kind: RecommendationKind;

  subject: {
    type: SalesRecommendationSubjectType;
    name: string;
  };

  analysis: {
    title: string;
    summary: string;
    metrics: SalesRecommendationMetric[];
  };

  recommendation: {
    type: SalesRecommendationType;
    title: string;
    description: string;
    priority: SalesRecommendationPriority;
  };

  solution?: {
    title: string;
    steps: string[];
    expectedOutcome: string;
  } | null;

  /**
   * These values are attached by the backend from persisted owner decisions.
   * They must never be read from the AI response.
   */
  status?: "suggested" | "approved" | "disapproved";
  reviewedAt?: string | null;
}

const KINDS: readonly RecommendationKind[] = ["warning", "info", "success"];

const SUBJECT_TYPES: readonly SalesRecommendationSubjectType[] = [
  "item",
  "category",
  "business",
];

const RECOMMENDATION_TYPES: readonly SalesRecommendationType[] = [
  "pricing",
  "inventory",
  "promotion",
  "visibility",
  "cost",
  "product",
];

const PRIORITIES: readonly SalesRecommendationPriority[] = [
  "high",
  "medium",
  "low",
];

const MAX_RECOMMENDATIONS = 5;

const MAX_TITLE_CHARS = 100;
const MAX_SUMMARY_CHARS = 350;
const MAX_DESCRIPTION_CHARS = 400;
const MAX_SOLUTION_TITLE_CHARS = 100;
const MAX_STEP_CHARS = 250;
const MAX_EXPECTED_OUTCOME_CHARS = 250;
const MAX_SOLUTION_STEPS = 5;

const cleanText = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== "string") return null;

  const text = value.trim();

  return text ? text.slice(0, maxLength) : null;
};

const normalizedKey = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

function findItemFacts(facts: SalesFacts, name: string): ItemFacts | undefined {
  const key = normalizedKey(name);

  return facts.items.find((item) => normalizedKey(item.name) === key);
}

function findStoppedSellingFacts(
  facts: SalesFacts,
  name: string,
): StoppedSellingFacts | undefined {
  const key = normalizedKey(name);

  return facts.stoppedSelling.find((item) => normalizedKey(item.name) === key);
}

function findCategoryFacts(
  facts: SalesFacts,
  name: string,
): CategoryFacts | undefined {
  const key = normalizedKey(name);

  return facts.categories.find(
    (category) => normalizedKey(category.name) === key,
  );
}

/**
 * Attach metrics exclusively from facts calculated by the application.
 */
function getVerifiedMetrics(
  facts: SalesFacts,
  subjectType: SalesRecommendationSubjectType,
  subjectName: string,
): SalesRecommendationMetric[] | null {
  const metrics: SalesRecommendationMetric[] = [];

  const add = (
    label: string,
    value: number | null,
    format: SalesMetricFormat,
  ) => {
    if (value === null || !Number.isFinite(value)) return;

    metrics.push({
      label,
      value,
      format,
    });
  };

  if (subjectType === "item") {
    const item = findItemFacts(facts, subjectName);

    if (item) {
      add("Units sold", item.units, "number");
      add("Sales", item.sales, "currency");
      add("Net profit", item.profit, "currency");
      add("Profit margin", item.marginPct, "percent");
      add("Discount", item.discount, "currency");
      add("Discount rate", item.discountPct, "percent");
      add("Units sold below cost", item.unitsBelowCost, "number");
      add("Sales share", item.sharePct, "percent");
      add("Previous sales", item.previousSales, "currency");
      add("Sales change", item.salesChangePct, "percent");

      return metrics;
    }

    const stoppedItem = findStoppedSellingFacts(facts, subjectName);

    if (!stoppedItem) return null;

    add("Current units sold", 0, "number");
    add("Current sales", 0, "currency");
    add("Previous units sold", stoppedItem.previousUnits, "number");
    add("Previous sales", stoppedItem.previousSales, "currency");

    return metrics;
  }

  if (subjectType === "category") {
    const category = findCategoryFacts(facts, subjectName);

    if (!category) return null;

    add("Sales", category.sales, "currency");
    add("Sales share", category.sharePct, "percent");
    add("Previous sales", category.previousSales, "currency");
    add("Sales change", category.salesChangePct, "percent");

    return metrics;
  }

  if (normalizedKey(subjectName) !== normalizedKey("Overall sales")) {
    return null;
  }

  const totals = facts.totals;

  add("Total sales", totals.sales, "currency");
  add("Previous sales", totals.previousSales, "currency");
  add("Sales change", totals.salesChangePct, "percent");
  add("Units sold", totals.units, "number");
  add("Known profit", totals.profit, "currency");
  add("Discounts given", totals.discount, "currency");
  add("Different items sold", totals.itemsSold, "number");
  add("Items without cost price", totals.itemsWithoutCost, "number");

  return metrics;
}

/**
 * Stable identity for a recommendation.
 *
 * We deliberately do not include the full description because the AI may
 * paraphrase the same advice between Generate More requests.
 *
 * The analysis title is used as the issue identifier, together with the
 * subject and recommendation type.
 */
export function recommendationKey(
  subjectType: SalesRecommendationSubjectType,
  subjectName: string,
  recommendationType: SalesRecommendationType,
  analysisTitle: string,
): string {
  return normalizedKey(
    `${subjectType} ${subjectName} ${recommendationType} ${analysisTitle}`,
  );
}

/**
 * Convert the structured model response into trusted application data.
 *
 * The AI supplies explanations and proposed actions.
 * The application validates the subject and attaches its own metrics.
 *
 * `shown` must contain stable recommendation keys generated by
 * recommendationKey(), not display descriptions or arbitrary text.
 */
export function parseSalesRecommendations(
  value: unknown,
  idPrefix: string,
  facts: SalesFacts,
  shown: string[] = [],
): SalesRecommendation[] {
  const list = (value as { recommendations?: unknown } | null)?.recommendations;

  if (!Array.isArray(list)) return [];

  const seen = new Set(shown.map((value) => normalizedKey(value)));

  const out: SalesRecommendation[] = [];

  for (const rawEntry of list) {
    if (!rawEntry || typeof rawEntry !== "object") {
      continue;
    }

    const entry = rawEntry as Record<string, unknown>;

    const kind = entry.kind;
    const subjectType = entry.subjectType;
    const subjectName = cleanText(entry.subjectName, 150);

    if (!KINDS.includes(kind as RecommendationKind)) {
      continue;
    }

    if (
      !SUBJECT_TYPES.includes(subjectType as SalesRecommendationSubjectType)
    ) {
      continue;
    }

    if (!subjectName) continue;

    const analysisTitle = cleanText(entry.analysisTitle, MAX_TITLE_CHARS);
    const analysisSummary = cleanText(entry.analysisSummary, MAX_SUMMARY_CHARS);

    const recommendation = entry.recommendation;

    if (!recommendation || typeof recommendation !== "object") {
      continue;
    }

    const recommendationData = recommendation as Record<string, unknown>;

    const recommendationType = recommendationData.type;

    const recommendationTitle = cleanText(
      recommendationData.title,
      MAX_TITLE_CHARS,
    );

    const recommendationDescription = cleanText(
      recommendationData.description,
      MAX_DESCRIPTION_CHARS,
    );

    const priority = recommendationData.priority;

    if (
      !RECOMMENDATION_TYPES.includes(
        recommendationType as SalesRecommendationType,
      )
    ) {
      continue;
    }

    if (!PRIORITIES.includes(priority as SalesRecommendationPriority)) {
      continue;
    }

    const solution = entry.solution;

    if (!solution || typeof solution !== "object") {
      continue;
    }

    const solutionData = solution as Record<string, unknown>;

    const solutionTitle = cleanText(
      solutionData.title,
      MAX_SOLUTION_TITLE_CHARS,
    );

    const expectedOutcome = cleanText(
      solutionData.expectedOutcome,
      MAX_EXPECTED_OUTCOME_CHARS,
    );

    const rawSteps = solutionData.steps;

    if (!Array.isArray(rawSteps)) {
      continue;
    }

    const steps = rawSteps
      .filter((step): step is string => typeof step === "string")
      .map((step) => step.trim())
      .filter(Boolean)
      .slice(0, MAX_SOLUTION_STEPS)
      .map((step) => step.slice(0, MAX_STEP_CHARS));

    if (
      !analysisTitle ||
      !analysisSummary ||
      !recommendationTitle ||
      !recommendationDescription ||
      !solutionTitle ||
      !expectedOutcome ||
      steps.length < 2
    ) {
      continue;
    }

    const validSubjectType = subjectType as SalesRecommendationSubjectType;

    const validRecommendationType =
      recommendationType as SalesRecommendationType;

    const metrics = getVerifiedMetrics(facts, validSubjectType, subjectName);

    // Reject unknown or mismatched products and categories.
    if (!metrics) continue;

    const duplicateKey = recommendationKey(
      validSubjectType,
      subjectName,
      validRecommendationType,
      analysisTitle,
    );

    if (seen.has(duplicateKey)) {
      continue;
    }

    seen.add(duplicateKey);

    out.push({
      id: `${idPrefix}-${out.length}`,

      kind: kind as RecommendationKind,

      subject: {
        type: validSubjectType,
        name: validSubjectType === "business" ? "Overall sales" : subjectName,
      },

      analysis: {
        title: analysisTitle,
        summary: analysisSummary,
        metrics,
      },

      recommendation: {
        type: validRecommendationType,
        title: recommendationTitle,
        description: recommendationDescription,
        priority: priority as SalesRecommendationPriority,
      },

      // The AI response is stored internally, but the backend must redact
      // this field from client responses until the owner approves the item.
      solution: {
        title: solutionTitle,
        steps,
        expectedOutcome,
      },
    });

    if (out.length >= MAX_RECOMMENDATIONS) {
      break;
    }
  }
  console.log(
    "[Sales Recommendations] System instruction length:",
    SALES_RECOMMENDATIONS_PROMPT.length,
  );

  return out;
}

// ── What the page receives ────────────────────────────────────────────────

export type SalesRecommendationsResult = AiSectionResult<SalesRecommendation>;
