import type { MenuProduct, SalesByItemRow } from "./shared";

// -----------------------------------------------------------------------------
// Configuration
// -----------------------------------------------------------------------------

export const NO_SALES_ITEMS_VERSION = "v7";
export const NO_SALES_ITEMS_MAX_ITEMS = 4;
export const NO_SALES_ITEMS_MIN_ELIGIBLE_DAYS = 7;
export const NO_SALES_BUNDLE_CANDIDATES_LIMIT = 5;

const DEFAULT_NO_SALES_ICON = "📦";

export type CreationDateSource = "createdAt" | "unknown";

export type NoSalesActionType = "pricing" | "discount" | "offer" | "visibility";

export type NoSalesExecutableActionType = "pricing" | "discount" | "offer";

export type NoSalesDiscountType = "percentage" | "flat_amount";

export type NoSalesOfferType =
  | "percentage"
  | "flat_amount"
  | "bundle"
  | "buy_one_get_one";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface NoSalesAction {
  actionId: "primary" | "secondary";
  type: NoSalesExecutableActionType;
  status?: "pending" | "completed";
  suggestedPrice: number | null;

  discount: {
    type: NoSalesDiscountType;
    value: number;
  } | null;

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
  status?: string;

  icon: string;
  problem: string;
  suggestion: string;
  actions: NoSalesAction[];
  visibilitySuggestion: string;
}

// -----------------------------------------------------------------------------
// AI response types
// -----------------------------------------------------------------------------

interface NoSalesAIActionResponse {
  actionId?: "primary" | "secondary";
  type?: NoSalesExecutableActionType;
  suggestedPrice?: number | null;

  discount?: {
    type?: NoSalesDiscountType;
    value?: number;
  } | null;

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
    actions?: NoSalesAIActionResponse[];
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
You are a retail and restaurant business analyst. Analyze the supplied zero-sales products and variants and recommend the most appropriate practical improvements for each candidate.

GENERAL RULES:
- Analyze each candidate independently.
- Use only supplied candidates and their exact candidateRef.
- Never invent product details, dates, prices, costs, sales data, IDs, or business capabilities.
- Treat zero sales as a signal to investigate, not proof of poor pricing or demand.
- Consider eligibleSellingDays when evaluating how much selling opportunity the item had.
- If creationDateUnknown is true, do not assume when the item became available.
- Be conservative when selling history is limited or creation dates are unknown.

ACTION SELECTION:
- Every recommended candidate MUST have at least one executable commercial action.
- A commercial action means either "discount" or "offer".
- Every candidate must have at least one discount or offer action.
- A discount action and an offer action are separate workflows.
- You may recommend one additional pricing action when independently justified.
- Return either one discount action, one offer action, or one commercial action plus one pricing action.
- Do not recommend both discount and offer for the same candidate.
- Never recommend two actions merely to reach a limit.
- Each action must have a unique actionId:
  - "primary" for the first action.
  - "secondary" for the second action.
- Available executable action types:
  - pricing: Adjust the selling price.
  - discount: Create and apply a product discount.
  - offer: Create a promotional offer.
- Visibility improvements are informational recommendations, not executable actions. Never include visibility in the actions array.

DECISION GUIDANCE:
- Always find a reasonable discount or promotional offer for each candidate.
- Do not use missing creationDate as a reason to avoid recommending a commercial action.
- Do not use a short eligibleSellingDays period as a reason to avoid recommending a commercial action.
- Prefer a conservative, low-risk recommendation when sales opportunity or product history is limited.
- Choose the commercial action that best fits the supplied product and bundle candidates.
- Consider percentage or flat_amount discounts when the selling price provides sufficient margin.
- Consider bundle offers when valid bundleCandidates are available.
- Consider buy_one_get_one only when its effective selling price can reasonably cover the product cost.
- Do not invent product pairings, prices, IDs, stock levels, or customer preferences.
- A pricing action is optional. Only recommend it when there is a reasonable commercial justification.
- When recommending both a commercial action and pricing action, ensure they complement each other.
- Avoid recommending a price increase alongside a discount or offer that would make the overall recommendation commercially unreasonable.

PRICING:
- Use the supplied price and cost.
- suggestedPrice must be numeric, different from the current price, and never below costPrice.
- Only recommend a price change when there is a reasonable commercial justification.
- Never invent market prices or customer price sensitivity.
- If pricing is not justified, do not include a pricing action.

DISCOUNTS:
- A discount action creates and applies a product discount.
- Supported discount types: percentage and flat_amount.
- Use the supplied product price and cost.
- Never recommend a discount that reduces the selling price below costPrice.
- percentage:
  - value > 0 and <= 100.
  - The discounted selling price must not fall below costPrice.
- flat_amount:
  - value > 0 and less than the current selling price.
  - The discounted selling price must not fall below costPrice.
- Do not recommend discounts for a product when the discount would be commercially unreasonable.
- Do not use discount actions for bundles or Buy 1 Get 1 promotions.

OFFERS:
- An offer action creates a promotional offer.
- Supported offer types: bundle and buy_one_get_one.
- bundle:
  - productIds must contain only valid IDs from bundleCandidates.
  - Exclude the target product.
  - Do not recommend bundles when the list is empty.
  - Use bundle offers when pairing the target with a complementary product is reasonable.
- buy_one_get_one:
  - Use positive whole-number buyQuantity and getQuantity.
  - Standard BOGO is 1 and 1.
  - Consider the effective revenue per unit and avoid offers that would make the item unprofitable.
- Never invent product pairings or IDs.
- Do not assume unsupported offer capabilities.
- Never recommend an offer that is obviously commercially unreasonable.

ACTION OBJECT:
Every executable action must contain:
- actionId: "primary" or "secondary".
- type: "pricing", "discount", or "offer".
- suggestedPrice: number for pricing, otherwise null.
- discount: structured discount object for discount, otherwise null.
- offer: structured offer object for offer, otherwise null.

PRICING ACTION:
{
  "actionId": "primary",
  "type": "pricing",
  "suggestedPrice": 100,
  "discount": null,
  "offer": null
}

DISCOUNT ACTION:
{
  "actionId": "primary",
  "type": "discount",
  "suggestedPrice": null,
  "discount": {
    "type": "percentage",
    "value": 10
  },
  "offer": null
}

OFFER ACTION:
{
  "actionId": "primary",
  "type": "offer",
  "suggestedPrice": null,
  "discount": null,
  "offer": {
    "type": "bundle",
    "value": null,
    "productIds": ["valid-product-id"],
    "buyQuantity": null,
    "getQuantity": null
  }
}

RECOMMENDATION CONTENT:
- problem: A possible issue, not a confirmed fact.
- suggestion: Explain the recommended improvement or improvements in practical language. It must accurately reflect the actions array.
- actions: One or two executable actions.
- visibilitySuggestion: One additional practical visibility improvement.
- Never describe a visibility suggestion as an action that the system will automatically perform.

OUTPUT:
- Return at most ${NO_SALES_ITEMS_MAX_ITEMS} recommendations.
- Return no duplicate candidates.
- Use only supplied data and return valid JSON matching the response schema.
- Do not return more than two executable actions for any candidate.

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
          actions: {
            type: "array",
            minItems: 1,
            maxItems: 2,
            items: {
              type: "object",
              properties: {
                actionId: {
                  type: "string",
                  enum: ["primary", "secondary"],
                },
                type: {
                  type: "string",
                  enum: ["pricing", "discount", "offer"],
                },
                suggestedPrice: {
                  type: ["number", "null"],
                },
                discount: {
                  type: ["object", "null"],
                  properties: {
                    type: {
                      type: "string",
                      enum: ["percentage", "flat_amount"],
                    },
                    value: {
                      type: "number",
                    },
                  },
                  required: ["type", "value"],
                  additionalProperties: false,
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
              required: [
                "actionId",
                "type",
                "suggestedPrice",
                "discount",
                "offer",
              ],
              additionalProperties: false,
            },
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
          "actions",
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
// AI response parser helpers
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

function isNoSalesExecutableActionType(
  value: unknown,
): value is NoSalesExecutableActionType {
  return value === "pricing" || value === "discount" || value === "offer";
}

function isNoSalesDiscountType(value: unknown): value is NoSalesDiscountType {
  return value === "percentage" || value === "flat_amount";
}

function isNoSalesOfferType(value: unknown): value is NoSalesOfferType {
  return (
    typeof value === "string" &&
    ["percentage", "flat_amount", "bundle", "buy_one_get_one"].includes(value)
  );
}

// -----------------------------------------------------------------------------
// Action parser
// -----------------------------------------------------------------------------

function parseNoSalesAction(
  rawAction: NoSalesAIActionResponse,
  candidate: NoSalesItemCandidate,
  allowedBundleProductIds: Set<string>,
): NoSalesAction | null {
  if (!rawAction || typeof rawAction !== "object") return null;

  const action = rawAction;

  if (
    !isNoSalesExecutableActionType(action.type) ||
    (action.actionId !== "primary" && action.actionId !== "secondary")
  ) {
    return null;
  }

  // ---------------------------------------------------------------------------
  // Pricing action
  // ---------------------------------------------------------------------------

  if (action.type === "pricing") {
    const suggestedPrice = action.suggestedPrice;

    if (
      !isFinitePositiveNumber(suggestedPrice) ||
      suggestedPrice === candidate.price ||
      suggestedPrice < candidate.costPrice ||
      action.discount != null ||
      action.offer != null
    ) {
      return null;
    }

    return {
      actionId: action.actionId,
      type: "pricing",
      suggestedPrice,
      discount: null,
      offer: null,
    };
  }

  // ---------------------------------------------------------------------------
  // Discount action
  // ---------------------------------------------------------------------------

  if (action.type === "discount") {
    const discount = action.discount;

    if (
      action.suggestedPrice != null ||
      !discount ||
      action.offer != null ||
      !isNoSalesDiscountType(discount.type) ||
      !isFinitePositiveNumber(discount.value)
    ) {
      return null;
    }

    if (discount.type === "percentage") {
      if (
        discount.value > 100 ||
        candidate.price * (1 - discount.value / 100) < candidate.costPrice
      ) {
        return null;
      }
    }

    if (discount.type === "flat_amount") {
      if (
        discount.value >= candidate.price ||
        candidate.price - discount.value < candidate.costPrice
      ) {
        return null;
      }
    }

    return {
      actionId: action.actionId,
      type: "discount",
      suggestedPrice: null,
      discount: {
        type: discount.type,
        value: discount.value,
      },
      offer: null,
    };
  }

  // ---------------------------------------------------------------------------
  // Offer action
  // ---------------------------------------------------------------------------

  if (
    action.suggestedPrice != null ||
    action.discount != null ||
    !action.offer
  ) {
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
      offer.getQuantity != null ||
      candidate.price * (1 - offer.value / 100) < candidate.costPrice
    ) {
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
    actionId: action.actionId,
    type: "offer",
    suggestedPrice: null,
    discount: null,
    offer: {
      type: offer.type,
      value: offer.value ?? null,
      productIds,
      buyQuantity: offer.buyQuantity ?? null,
      getQuantity: offer.getQuantity ?? null,
    },
  };
}

// -----------------------------------------------------------------------------
// Main AI response parser
// -----------------------------------------------------------------------------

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

    const problem = safeText(item.problem);
    const suggestion = safeText(item.suggestion);
    const visibilitySuggestion = safeText(item.visibilitySuggestion);

    if (
      !problem ||
      !suggestion ||
      !visibilitySuggestion ||
      !Array.isArray(item.actions) ||
      item.actions.length < 1 ||
      item.actions.length > 2
    ) {
      continue;
    }

    const actions: NoSalesAction[] = [];
    const usedActionTypes = new Set<NoSalesExecutableActionType>();

    let invalidActions = false;

    for (let index = 0; index < item.actions.length; index++) {
      const rawAction = item.actions[index];

      const expectedActionId = index === 0 ? "primary" : "secondary";

      if (rawAction?.actionId !== expectedActionId) {
        invalidActions = true;
        break;
      }

      const action = parseNoSalesAction(rawAction, candidate, allowedBundleIds);

      if (!action || usedActionTypes.has(action.type)) {
        invalidActions = true;
        break;
      }

      usedActionTypes.add(action.type);
      actions.push(action);
    }

    // Every accepted recommendation must contain a discount or offer action.
    const hasCommercialAction = actions.some(
      (action) => action.type === "discount" || action.type === "offer",
    );

    if (invalidActions || !hasCommercialAction) continue;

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

      icon: parseNoSalesIcon(item.icon),
      problem,
      suggestion,
      actions,
      visibilitySuggestion,
    });
  }

  return insights;
}
