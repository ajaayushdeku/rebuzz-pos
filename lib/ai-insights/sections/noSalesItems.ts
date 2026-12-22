import type { MenuProduct, SalesByItemRow } from "./shared";

// -----------------------------------------------------------------------------
// Configuration
// -----------------------------------------------------------------------------

export const NO_SALES_ITEMS_VERSION = "v6";
export const NO_SALES_ITEMS_MAX_ITEMS = 4;
export const NO_SALES_ITEMS_MIN_ELIGIBLE_DAYS = 7;
export const NO_SALES_BUNDLE_CANDIDATES_LIMIT = 5;

const DEFAULT_NO_SALES_ICON = "📦";

export type CreationDateSource = "createdAt" | "unknown";

export type NoSalesActionType = "pricing" | "offer" | "visibility";

export type NoSalesOfferType =
  | "percentage"
  | "flat_amount"
  | "bundle"
  | "buy_one_get_one";

export interface NoSalesAction {
  type: NoSalesActionType;
  suggestedPrice: number | null;
  offer: {
    type: NoSalesOfferType;
    value: number | null;
    productIds: string[];
    buyQuantity: number | null;
    getQuantity: number | null;
  } | null;
}

export interface NoSalesPeriod {
  startDate: string;
  endDate: string;
}

export interface NoSalesItemCandidate {
  id: string;
  productId: string;
  productName: string;
  categoryName: string | null;

  variantId: string | null;
  variantName: string | null;
  optionValues: string[];

  price: number;
  costPrice: number;

  createdAt: string | null;
  creationDateSource: CreationDateSource;
  hasUnknownCreationDate: boolean;

  eligibleFrom: string | null;
  eligibleSellingDays: number | null;

  unitsSold: number;
  salesRevenue: number;
}

export interface NoSalesBundleCandidate {
  productId: string;
  productName: string;
  categoryName: string | null;
  price: number;
  costPrice: number;
  unitsSold: number;
  salesRevenue: number;
}

export interface NoSalesItemsResult {
  period: NoSalesPeriod;
  totalCandidates: number;
  unknownCreationDates: number;
  items: NoSalesItemCandidate[];
  bundleCandidates: NoSalesBundleCandidate[];
}

export interface NoSalesItemInsight {
  id: string;
  productId: string;
  productName: string;
  categoryName: string | null;

  variantId: string | null;
  variantName: string | null;
  optionValues: string[];

  price: number;
  costPrice: number;

  createdAt: string | null;
  eligibleFrom: string | null;
  eligibleSellingDays: number | null;
  hasUnknownCreationDate: boolean;

  icon: string;
  problem: string;
  suggestion: string;
  actionType: NoSalesActionType;
  action: NoSalesAction;
  visibilitySuggestion: string;
}

interface NoSalesAIActionResponse {
  type?: NoSalesActionType;
  suggestedPrice?: number | null;
  offer?: {
    type?: NoSalesOfferType;
    value?: number | null;
    productIds?: string[];
    buyQuantity?: number | null;
    getQuantity?: number | null;
  } | null;
}

interface NoSalesItemsAIResponse {
  items?: {
    candidateRef?: string;
    icon?: string;
    problem?: string;
    suggestion?: string;
    actionType?: NoSalesActionType;
    action?: NoSalesAIActionResponse;
    visibilitySuggestion?: string;
  }[];
}

// -----------------------------------------------------------------------------
// Date helpers
// -----------------------------------------------------------------------------

function toUtcDate(value: string | null | undefined): Date | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysInclusive(start: Date, end: Date): number {
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  return Math.floor((end.getTime() - start.getTime()) / millisecondsPerDay) + 1;
}

function getPeriodDates(period: NoSalesPeriod) {
  const start = toUtcDate(period.startDate);
  const end = toUtcDate(period.endDate);

  if (!start || !end || start > end) {
    throw new Error("Invalid No Sales Items period.");
  }

  return { start, end };
}

// -----------------------------------------------------------------------------
// Normalization and sales matching
// -----------------------------------------------------------------------------

function normalizeItemName(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function variantLabel(optionValues: string[]): string {
  return optionValues.filter(Boolean).join(" · ");
}

function getSalesRowUnits(row: SalesByItemRow): number {
  const units = Number(row.count);

  return Number.isFinite(units) && units > 0 ? units : 0;
}

function getSalesRowRevenue(row: SalesByItemRow): number {
  const revenue = Number(row.totalRevenue) || 0;
  const tax = Number(row.totalTax) || 0;

  return Math.max(0, revenue - tax);
}

interface VariantTarget {
  candidateId: string;
  normalizedProductName: string;
  normalizedVariantName: string;
}

function findVariantForSalesRow(
  itemName: string,
  targets: VariantTarget[],
): VariantTarget | null {
  const normalizedItem = normalizeItemName(itemName);

  const possible = targets.filter((target) => {
    const prefix = `${target.normalizedProductName} `;

    if (!normalizedItem.startsWith(prefix)) return false;

    const suffix = normalizedItem.slice(prefix.length).trim();

    return (
      suffix === target.normalizedVariantName ||
      suffix.endsWith(` ${target.normalizedVariantName}`)
    );
  });

  if (possible.length === 0) return null;

  possible.sort(
    (a, b) => b.normalizedProductName.length - a.normalizedProductName.length,
  );

  const longestProductName = possible[0].normalizedProductName;

  const productMatches = possible.filter(
    (target) => target.normalizedProductName === longestProductName,
  );

  if (productMatches.length !== 1) return null;

  return productMatches[0];
}

// -----------------------------------------------------------------------------
// Candidate creation
// -----------------------------------------------------------------------------

function createCandidate(
  product: MenuProduct,
  variant: NonNullable<MenuProduct["variants"]>[number] | null,
  periodStart: Date,
  periodEnd: Date,
): NoSalesItemCandidate | null {
  const createdAt = variant ? variant.createdAt : product.createdAt;
  const creationDate = toUtcDate(createdAt);

  if (creationDate && creationDate > periodEnd) {
    return null;
  }

  if (!creationDate) {
    return {
      id: variant ? `${product.id}:${variant.id}` : product.id,
      productId: product.id,
      productName: product.name,
      categoryName: product.categoryName,

      variantId: variant?.id ?? null,
      variantName: variant ? variantLabel(variant.optionValues) : null,
      optionValues: variant?.optionValues ?? [],

      price: variant ? variant.price : product.price,
      costPrice: variant ? variant.costPrice : product.costPrice,

      createdAt: null,
      creationDateSource: "unknown",
      hasUnknownCreationDate: true,

      eligibleFrom: null,
      eligibleSellingDays: null,

      unitsSold: 0,
      salesRevenue: 0,
    };
  }

  const eligibleFrom = creationDate < periodStart ? periodStart : creationDate;

  return {
    id: variant ? `${product.id}:${variant.id}` : product.id,
    productId: product.id,
    productName: product.name,
    categoryName: product.categoryName,

    variantId: variant?.id ?? null,
    variantName: variant ? variantLabel(variant.optionValues) : null,
    optionValues: variant?.optionValues ?? [],

    price: variant ? variant.price : product.price,
    costPrice: variant ? variant.costPrice : product.costPrice,

    createdAt: toIsoDate(creationDate),
    creationDateSource: "createdAt",
    hasUnknownCreationDate: false,

    eligibleFrom: toIsoDate(eligibleFrom),
    eligibleSellingDays: daysInclusive(eligibleFrom, periodEnd),

    unitsSold: 0,
    salesRevenue: 0,
  };
}

// -----------------------------------------------------------------------------
// Main candidate builder
// -----------------------------------------------------------------------------

export function buildNoSalesItems(
  menu: MenuProduct[],
  salesRows: SalesByItemRow[],
  period: NoSalesPeriod,
): NoSalesItemsResult {
  const { start: periodStart, end: periodEnd } = getPeriodDates(period);

  const candidates: NoSalesItemCandidate[] = [];

  for (const product of menu) {
    const variants = product.variants ?? [];

    if (variants.length > 0) {
      for (const variant of variants) {
        const candidate = createCandidate(
          product,
          variant,
          periodStart,
          periodEnd,
        );

        if (candidate) candidates.push(candidate);
      }

      continue;
    }

    const candidate = createCandidate(product, null, periodStart, periodEnd);

    if (candidate) candidates.push(candidate);
  }

  const variantTargets: VariantTarget[] = candidates
    .filter((candidate) => candidate.variantId)
    .map((candidate) => ({
      candidateId: candidate.id,
      normalizedProductName: normalizeItemName(candidate.productName),
      normalizedVariantName: normalizeItemName(candidate.variantName ?? ""),
    }))
    .filter(
      (target) =>
        target.normalizedProductName.length > 0 &&
        target.normalizedVariantName.length > 0,
    );

  const candidateById = new Map(
    candidates.map((candidate) => [candidate.id, candidate]),
  );

  const regularProducts = candidates.filter(
    (candidate) => !candidate.variantId,
  );

  for (const row of salesRows) {
    const itemName = String(row.itemName ?? "").trim();

    if (!itemName) continue;

    const normalizedName = normalizeItemName(itemName);

    const regularMatches = regularProducts.filter(
      (candidate) =>
        normalizeItemName(candidate.productName) === normalizedName,
    );

    if (regularMatches.length === 1) {
      const candidate = regularMatches[0];

      candidate.unitsSold += getSalesRowUnits(row);
      candidate.salesRevenue += getSalesRowRevenue(row);

      continue;
    }

    if (regularMatches.length > 1) continue;

    const variantMatch = findVariantForSalesRow(itemName, variantTargets);

    if (!variantMatch) continue;

    const candidate = candidateById.get(variantMatch.candidateId);

    if (!candidate) continue;

    candidate.unitsSold += getSalesRowUnits(row);
    candidate.salesRevenue += getSalesRowRevenue(row);
  }

  const zeroSalesItems = candidates.filter(
    (candidate) => candidate.unitsSold <= 0,
  );

  const bundleCandidates: NoSalesBundleCandidate[] = candidates
    .filter(
      (candidate) =>
        !candidate.variantId && candidate.unitsSold > 0 && candidate.price > 0,
    )
    .sort((a, b) => {
      if (b.unitsSold !== a.unitsSold) {
        return b.unitsSold - a.unitsSold;
      }

      return b.salesRevenue - a.salesRevenue;
    })
    .slice(0, NO_SALES_BUNDLE_CANDIDATES_LIMIT)
    .map((candidate) => ({
      productId: candidate.productId,
      productName: candidate.productName,
      categoryName: candidate.categoryName,
      price: candidate.price,
      costPrice: candidate.costPrice,
      unitsSold: candidate.unitsSold,
      salesRevenue: candidate.salesRevenue,
    }));

  const selectedItems = [...zeroSalesItems]
    .sort((a, b) => {
      if (a.hasUnknownCreationDate !== b.hasUnknownCreationDate) {
        return a.hasUnknownCreationDate ? 1 : -1;
      }

      return (b.eligibleSellingDays ?? 0) - (a.eligibleSellingDays ?? 0);
    })
    .slice(0, NO_SALES_ITEMS_MAX_ITEMS);

  return {
    period: {
      startDate: period.startDate,
      endDate: period.endDate,
    },
    totalCandidates: zeroSalesItems.length,
    unknownCreationDates: zeroSalesItems.filter(
      (candidate) => candidate.hasUnknownCreationDate,
    ).length,
    items: selectedItems,
    bundleCandidates,
  };
}

// -----------------------------------------------------------------------------
// AI prompt
// -----------------------------------------------------------------------------

export const NO_SALES_ITEMS_PROMPT = `
You are a retail and restaurant business analyst. Analyze the supplied zero-sales products and variants and recommend the most appropriate practical action for each candidate.

GENERAL RULES:
- Analyze each candidate independently.
- Use only supplied candidates and their exact candidateRef.
- Never invent product details, dates, prices, costs, sales data, IDs, or business capabilities.
- Treat zero sales as a signal to investigate, not proof of poor pricing or demand.
- Consider eligibleSellingDays when evaluating how much selling opportunity the item had.
- If creationDateUnknown is true, do not assume when the item became available.
- Be conservative when selling history is limited or creation dates are unknown.

ACTION SELECTION:
Choose exactly one primary action independently for each candidate:
- pricing: Adjust the selling price.
- offer: Recommend one offer subtype: percentage, flat_amount, bundle, or buy_one_get_one.
- visibility: Improve placement, discoverability, or presentation.

DECISION GUIDANCE:
- You are free to choose pricing, offer, or visibility based on the candidate's actual data.
- There is no mandatory priority or hierarchy between pricing and offers.
- Do not automatically choose visibility just because eligibleSellingDays is below ${NO_SALES_ITEMS_MIN_ELIGIBLE_DAYS} or creationDateUnknown is true.
- However, when selling opportunity is limited or unknown, avoid making unsupported pricing or offer assumptions. Prefer visibility when there is insufficient evidence for a commercial change.
- Choose visibility as the fallback when neither pricing nor an offer is sufficiently justified.
- Never force a commercial action merely to avoid choosing visibility.

PRICING:
- Use the supplied price and cost.
- suggestedPrice must be numeric, different from the current price, and never below costPrice.
- Only recommend a price change when there is a reasonable commercial justification.
- Never invent market prices or customer price sensitivity.

OFFERS:
- Select exactly one subtype.
- percentage: value > 0 and <= 100.
- flat_amount: value > 0 and less than the current selling price.
- bundle: productIds must contain only valid IDs from bundleCandidates. Exclude the target product. Do not recommend bundles when the list is empty.
- buy_one_get_one: use positive whole-number buyQuantity and getQuantity. Standard BOGO is 1 and 1.
- Never invent product pairings or IDs.
- Avoid offers that obviously make the target product unprofitable.
- Do not assume unsupported offer capabilities.

ACTION OBJECT:
- pricing: { type: "pricing", suggestedPrice: number, offer: null }
- offer: { type: "offer", suggestedPrice: null, offer: {...} }
- visibility: { type: "visibility", suggestedPrice: null, offer: null }
- action.type must match actionType.
- Include no explanatory prose inside action.

EACH RECOMMENDATION MUST INCLUDE:
- problem: A possible issue, not a confirmed fact.
- suggestion: One specific improvement matching the primary action.
- actionType and matching structured action.
- visibilitySuggestion: An additional practical visibility improvement, even when the primary action is pricing or offer.
- When the primary action is visibility, visibilitySuggestion must be a different visibility improvement from suggestion.

OUTPUT:
- Return at most ${NO_SALES_ITEMS_MAX_ITEMS} recommendations.
- Return no duplicate candidates.
- Use only supplied data and return valid JSON matching the response schema.

CARD VISUAL:
- For every recommended item, return an "icon" field containing exactly one relevant emoji that visually represents the product or its category.
- Choose an emoji that closely matches the actual product (e.g. ☕ for coffee, 🍕 for pizza, 👕 for clothing, 🧴 for personal care).
- Prefer product-specific emojis over generic symbols.
- If no suitable product-specific emoji exists, choose a relevant category emoji.
- Return one emoji only. Do not return multiple emojis, text, icon names, or decorative combinations.
`;

// -----------------------------------------------------------------------------
// AI response schema
// -----------------------------------------------------------------------------

export const NO_SALES_ITEMS_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          candidateRef: {
            type: "string",
          },
          icon: {
            type: "string",
            description:
              "Exactly one relevant emoji representing the product or its category.",
          },
          problem: {
            type: "string",
          },
          suggestion: {
            type: "string",
          },
          actionType: {
            type: "string",
            enum: ["pricing", "offer", "visibility"],
          },
          action: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: ["pricing", "offer", "visibility"],
              },
              suggestedPrice: {
                type: ["number", "null"],
              },
              offer: {
                type: ["object", "null"],
                properties: {
                  type: {
                    type: "string",
                    enum: [
                      "percentage",
                      "flat_amount",
                      "bundle",
                      "buy_one_get_one",
                    ],
                  },
                  value: {
                    type: ["number", "null"],
                  },
                  productIds: {
                    type: "array",
                    items: {
                      type: "string",
                    },
                  },
                  buyQuantity: {
                    type: ["integer", "null"],
                  },
                  getQuantity: {
                    type: ["integer", "null"],
                  },
                },
                required: [
                  "type",
                  "value",
                  "productIds",
                  "buyQuantity",
                  "getQuantity",
                ],
                additionalProperties: false,
              },
            },
            required: ["type", "suggestedPrice", "offer"],
            additionalProperties: false,
          },
          visibilitySuggestion: {
            type: "string",
          },
        },
        required: [
          "candidateRef",
          "icon",
          "problem",
          "suggestion",
          "actionType",
          "action",
          "visibilitySuggestion",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

// -----------------------------------------------------------------------------
// AI briefing
// -----------------------------------------------------------------------------

export function noSalesItemsBriefing(
  facts: NoSalesItemsResult,
  currency: string,
): string {
  const briefing = {
    period: `${facts.period.startDate} to ${facts.period.endDate}`,
    currency,
    totalZeroSalesCandidates: facts.totalCandidates,
    candidatesIncluded: facts.items.length,

    minimumEligibleSellingDays: NO_SALES_ITEMS_MIN_ELIGIBLE_DAYS,

    candidates: facts.items.map((item) => ({
      ref: item.id,
      productId: item.productId,
      product: item.productName,
      category: item.categoryName,
      variantId: item.variantId,
      variant: item.variantName,
      options: item.optionValues,
      price: item.price,
      cost: item.costPrice,
      createdAt: item.createdAt,
      eligibleFrom: item.eligibleFrom,
      eligibleSellingDays: item.eligibleSellingDays,
      creationDateUnknown: item.hasUnknownCreationDate,
    })),

    bundleCandidates: facts.bundleCandidates.map((item) => ({
      productId: item.productId,
      product: item.productName,
      category: item.categoryName,
      price: item.price,
      cost: item.costPrice,
      unitsSold: item.unitsSold,
      salesRevenue: item.salesRevenue,
    })),
  };

  return JSON.stringify(briefing);
}

// -----------------------------------------------------------------------------
// AI response parser
// -----------------------------------------------------------------------------

function safeText(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";

  return value.trim().slice(0, maxLength);
}

/**
 * Accepts a single emoji grapheme, including:
 * - Standard emoji: ☕, 🍕, 👕
 * - Emoji with skin-tone modifiers: 👋🏽
 * - Joined emoji: 👨‍👩‍👧‍👦
 * - Flags: 🇳🇵
 * - Keycap emoji: 1️⃣
 *
 * Rejects ordinary text, icon names, and multiple separate emojis.
 */
function isSingleEmoji(value: string): boolean {
  const emojiPattern =
    /^(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3)$/u;

  return emojiPattern.test(value);
}

function parseNoSalesIcon(value: unknown): string {
  const icon = safeText(value, 32);

  return icon && isSingleEmoji(icon) ? icon : DEFAULT_NO_SALES_ICON;
}

function isFinitePositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isNoSalesActionType(value: unknown): value is NoSalesActionType {
  return (
    typeof value === "string" &&
    ["pricing", "offer", "visibility"].includes(value)
  );
}

function isNoSalesOfferType(value: unknown): value is NoSalesOfferType {
  return (
    typeof value === "string" &&
    ["percentage", "flat_amount", "bundle", "buy_one_get_one"].includes(value)
  );
}

function parseNoSalesAction(
  rawAction: NoSalesAIActionResponse | undefined,
  actionType: NoSalesActionType,
  candidate: NoSalesItemCandidate,
  allowedBundleProductIds: Set<string>,
): NoSalesAction | null {
  if (!rawAction || typeof rawAction !== "object") return null;

  const action = rawAction;

  if (action.type !== actionType) return null;

  if (actionType === "visibility") {
    if (action.suggestedPrice != null || action.offer != null) {
      return null;
    }

    return {
      type: "visibility",
      suggestedPrice: null,
      offer: null,
    };
  }

  if (actionType === "pricing") {
    const suggestedPrice = action.suggestedPrice;

    if (
      !isFinitePositiveNumber(suggestedPrice) ||
      suggestedPrice === candidate.price ||
      suggestedPrice < candidate.costPrice ||
      action.offer != null
    ) {
      return null;
    }

    return {
      type: "pricing",
      suggestedPrice,
      offer: null,
    };
  }

  if (action.suggestedPrice != null || !action.offer) {
    return null;
  }

  const offer = action.offer;

  if (!isNoSalesOfferType(offer.type)) return null;

  const productIds = Array.isArray(offer.productIds)
    ? [
        ...new Set(
          offer.productIds.filter(
            (id): id is string =>
              typeof id === "string" && id.trim().length > 0,
          ),
        ),
      ]
    : [];

  if (offer.type === "percentage") {
    if (
      !isFinitePositiveNumber(offer.value) ||
      offer.value > 100 ||
      productIds.length > 0 ||
      offer.buyQuantity != null ||
      offer.getQuantity != null
    ) {
      return null;
    }

    if (candidate.price * (1 - offer.value / 100) < candidate.costPrice) {
      return null;
    }
  }

  if (offer.type === "flat_amount") {
    if (
      !isFinitePositiveNumber(offer.value) ||
      offer.value >= candidate.price ||
      candidate.price - offer.value < candidate.costPrice ||
      productIds.length > 0 ||
      offer.buyQuantity != null ||
      offer.getQuantity != null
    ) {
      return null;
    }
  }

  if (offer.type === "bundle") {
    if (
      offer.value != null ||
      productIds.length === 0 ||
      productIds.length > 3 ||
      productIds.some((id) => !allowedBundleProductIds.has(id)) ||
      productIds.includes(candidate.productId) ||
      offer.buyQuantity != null ||
      offer.getQuantity != null
    ) {
      return null;
    }
  }

  if (offer.type === "buy_one_get_one") {
    if (
      offer.value != null ||
      productIds.length > 0 ||
      !Number.isInteger(offer.buyQuantity) ||
      !Number.isInteger(offer.getQuantity) ||
      !isFinitePositiveNumber(offer.buyQuantity) ||
      !isFinitePositiveNumber(offer.getQuantity)
    ) {
      return null;
    }
  }

  return {
    type: "offer",
    suggestedPrice: null,
    offer: {
      type: offer.type,
      value: offer.value ?? null,
      productIds,
      buyQuantity: offer.buyQuantity ?? null,
      getQuantity: offer.getQuantity ?? null,
    },
  };
}

export function parseNoSalesItems(
  value: unknown,
  candidates: NoSalesItemCandidate[],
  idPrefix: string,
  allowedBundleProductIds: string[] = [],
): NoSalesItemInsight[] {
  const response = value as NoSalesItemsAIResponse | null;

  if (!response || !Array.isArray(response.items)) {
    return [];
  }

  const candidateMap = new Map(
    candidates.map((candidate) => [candidate.id, candidate]),
  );

  const allowedBundleIds = new Set(allowedBundleProductIds);

  const seen = new Set<string>();
  const insights: NoSalesItemInsight[] = [];

  for (const item of response.items) {
    if (insights.length >= NO_SALES_ITEMS_MAX_ITEMS) break;

    const candidateRef = safeText(item?.candidateRef, 200);

    if (!candidateRef || seen.has(candidateRef)) continue;

    const candidate = candidateMap.get(candidateRef);

    if (!candidate) continue;

    const icon = parseNoSalesIcon(item.icon);
    const problem = safeText(item.problem);
    const suggestion = safeText(item.suggestion);
    const visibilitySuggestion = safeText(item.visibilitySuggestion);

    if (
      !problem ||
      !suggestion ||
      !visibilitySuggestion ||
      !isNoSalesActionType(item.actionType)
    ) {
      continue;
    }

    // No forced action hierarchy:
    // The AI may choose any valid action for every candidate.
    // Selling opportunity is contextual guidance, not a parser restriction.

    const action = parseNoSalesAction(
      item.action,
      item.actionType,
      candidate,
      allowedBundleIds,
    );

    if (!action) continue;

    // When visibility is already the primary action, ensure the
    // additional visibility suggestion is not simply repeated.
    if (
      item.actionType === "visibility" &&
      normalizeItemName(suggestion) === normalizeItemName(visibilitySuggestion)
    ) {
      continue;
    }

    seen.add(candidateRef);

    insights.push({
      id: `${idPrefix}-${candidate.id}`,
      productId: candidate.productId,
      productName: candidate.productName,
      categoryName: candidate.categoryName,

      variantId: candidate.variantId,
      variantName: candidate.variantName,
      optionValues: candidate.optionValues,

      price: candidate.price,
      costPrice: candidate.costPrice,

      createdAt: candidate.createdAt,
      eligibleFrom: candidate.eligibleFrom,
      eligibleSellingDays: candidate.eligibleSellingDays,
      hasUnknownCreationDate: candidate.hasUnknownCreationDate,

      icon,
      problem,
      suggestion,
      actionType: item.actionType,
      action,
      visibilitySuggestion,
    });
  }

  return insights;
}
