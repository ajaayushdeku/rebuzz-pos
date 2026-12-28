import {
  formatMoney,
  SECTION_WINDOW_DAYS,
  changePct,
  emojiOr,
  perWeek,
  productMatcher,
  salesByProduct,
  textOr,
  whole,
  type AiSectionResult,
  type MenuProduct,
  type SalesByItemRow,
  type SalesWindows,
} from "./shared";

/** Part of the cache key: bump when the prompt or the facts change. */
export const SLOW_ITEMS_VERSION = "v7";

// ── Facts ─────────────────────────────────────────────────────────────────

export type SlowKind = "drop" | "no-sales" | "low";

export type SlowDiscountType = "percentage" | "flat";

export interface SlowDiscountRecommendation {
  type: SlowDiscountType;
  value: number;
}

export type SlowActionType = "pricing" | "offer" | "discount";
export type SlowExecutableActionType = SlowActionType;

export type SlowOfferType =
  | "percentage"
  | "flat_amount"
  | "bundle"
  | "buy_one_get_one"
  | "free_item";

export interface SlowItemAction {
  actionId: "primary" | "secondary";
  type: SlowExecutableActionType;
  status?: "pending" | "completed";

  /** Used only by pricing actions. */
  suggestedPrice: number | null;

  /** Used only by offer actions. */
  offer: {
    type: SlowOfferType;
    value: number | null;
    productIds: string[];
    buyQuantity: number | null;
    getQuantity: number | null;
  } | null;

  /** Used only by direct discount actions. */
  discount: SlowDiscountRecommendation | null;
}

export interface SlowCandidate {
  /** Stable reference used by the model. */
  ref: string;

  productId: string;

  /** Present only for variant-level candidates. */
  variantId?: string;
  variantName?: string;

  name: string;
  category: string | null;
  kind: SlowKind;
  price: number;
  costPrice: number;
  marginPct: number | null;
  units: number;
  previousUnits: number;
  sales: number;
  previousSales: number;
  unitsChangePct: number | null;
  perWeek: number;
  stock: number | null;
  stockValue: number | null;
  description: string;
}

export interface SlowItemsFacts {
  windows: SalesWindows;
  menuSize: number;
  totalUnits: number;

  /** Regular products only; these can safely be used as offer pairings. */
  bestSellers: {
    productId: string;
    name: string;
    units: number;
    perWeek: number;
    price: number;
  }[];

  candidates: SlowCandidate[];
}

interface SalesTotals {
  units: number;
  sales: number;
}

const EMPTY_TOTALS = (): SalesTotals => ({
  units: 0,
  sales: 0,
});

const MIN_PREVIOUS_UNITS = 5;
const DROP_PCT = -30;
const LOW_SHARE_PCT = 3;
const LOW_PER_WEEK = 3;

const MAX_CANDIDATES = 6;
const MAX_PER_KIND = 3;
const BEST_SELLERS = 5;

// ── Variant matching ─────────────────────────────────────────────────────

/**
 * Normalize names so these can match:
 *
 * Coke [small/vanilla]
 * Coke (small · vanilla) [small · vanilla]
 * Coke — Small / Vanilla
 *
 * All become:
 * coke small vanilla
 */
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

interface VariantSalesTarget {
  product: MenuProduct;
  variant: NonNullable<MenuProduct["variants"]>[number];
  normalizedProductName: string;
  normalizedVariantName: string;
}

/**
 * Match a salesByItem row to exactly one menu variant.
 *
 * Product names are matched first, then the remaining suffix is checked
 * against the variant's optionValues.
 *
 * Ambiguous or unmatched records are ignored rather than assigned to
 * the wrong variant.
 */
function findVariantForSalesRow(
  itemName: string,
  targets: VariantSalesTarget[],
): VariantSalesTarget | null {
  const normalizedItem = normalizeItemName(itemName);

  if (!normalizedItem) return null;

  const possible = targets.filter((target) => {
    const productPrefix = `${target.normalizedProductName} `;

    if (!normalizedItem.startsWith(productPrefix)) return false;

    const suffix = normalizedItem.slice(productPrefix.length).trim();

    return (
      suffix === target.normalizedVariantName ||
      suffix ===
        `${target.normalizedVariantName} ${target.normalizedVariantName}`
    );
  });

  if (possible.length === 0) return null;

  // Prefer the longest product name to avoid matching a shorter product
  // when another product has a longer overlapping name.
  possible.sort(
    (a, b) => b.normalizedProductName.length - a.normalizedProductName.length,
  );

  const longestProductName = possible[0].normalizedProductName;

  const productMatches = possible.filter(
    (target) => target.normalizedProductName === longestProductName,
  );

  // A duplicate option combination is ambiguous.
  if (productMatches.length !== 1) return null;

  return productMatches[0];
}

/**
 * Aggregate payment-method and price rows into one record per variant.
 *
 * Sales are net of tax, matching salesByProduct's existing calculation.
 */
function salesByVariant(
  rows: SalesByItemRow[],
  targets: VariantSalesTarget[],
): Map<string, SalesTotals> {
  const result = new Map<string, SalesTotals>();

  for (const row of rows) {
    const itemName = typeof row.itemName === "string" ? row.itemName : "";

    if (!itemName) continue;

    const target = findVariantForSalesRow(itemName, targets);

    if (!target) continue;

    const key = `${target.product.id}:${target.variant.id}`;
    const totals = result.get(key) ?? EMPTY_TOTALS();

    totals.units += Math.max(0, Number(row.count) || 0);
    totals.sales +=
      (Number(row.totalRevenue) || 0) - (Number(row.totalTax) || 0);

    result.set(key, totals);
  }

  return result;
}

// ── Candidate selection ──────────────────────────────────────────────────

function stableRefs(keys: string[]): string[] {
  const short = keys.map((key) => `s${key.slice(-6)}`);

  return short.map((ref, index) =>
    short.indexOf(ref) === short.lastIndexOf(ref) ? ref : `s${keys[index]}`,
  );
}

function marginFromPrices(price: number, costPrice: number): number | null {
  if (
    !Number.isFinite(price) ||
    !Number.isFinite(costPrice) ||
    price <= 0 ||
    costPrice <= 0
  ) {
    return null;
  }

  return Math.round(((price - costPrice) / price) * 100);
}

function buildCandidate(args: {
  product: MenuProduct;
  kind: SlowKind;
  current: SalesTotals;
  previous: SalesTotals;
  totalUnits: number;
  variantId?: string;
  variantName?: string;
  price: number;
  costPrice: number;
  stock?: number | null;
}): SlowCandidate {
  const {
    product,
    kind,
    current,
    previous,
    variantId,
    variantName,
    price,
    costPrice,
    stock = null,
  } = args;

  const stockValue =
    !variantId && stock !== null && stock > 0 && costPrice > 0
      ? stock * costPrice
      : null;

  return {
    ref: "",
    productId: product.id,
    ...(variantId ? { variantId, variantName } : {}),
    name: product.name,
    category: product.categoryName,
    kind,
    price,
    costPrice,
    marginPct: marginFromPrices(price, costPrice),
    units: current.units,
    previousUnits: previous.units,
    sales: current.sales,
    previousSales: previous.sales,
    unitsChangePct: changePct(current.units, previous.units),
    perWeek: perWeek(current.units),
    stock: variantId ? null : stock,
    stockValue,
    description: product.description,
  };
}

function getSlowKind(
  currentUnits: number,
  previousUnits: number,
  totalUnits: number,
): SlowKind | null {
  const unitsChange = changePct(currentUnits, previousUnits);
  const sharePct = totalUnits > 0 ? (currentUnits / totalUnits) * 100 : 0;

  if (currentUnits === 0) return "no-sales";

  if (
    previousUnits >= MIN_PREVIOUS_UNITS &&
    unitsChange !== null &&
    unitsChange <= DROP_PCT
  ) {
    return "drop";
  }

  if (sharePct < LOW_SHARE_PCT && perWeek(currentUnits) < LOW_PER_WEEK) {
    return "low";
  }

  return null;
}

export function buildSlowItemsFacts(
  menu: MenuProduct[],
  current: SalesByItemRow[],
  previous: SalesByItemRow[],
  windows: SalesWindows,
): SlowItemsFacts {
  const match = productMatcher(menu);

  // Keep the existing aggregation for total sales and normal products.
  const now = salesByProduct(current, match);
  const before = salesByProduct(previous, match);

  const totalUnits = [...now.values()].reduce(
    (sum, totals) => sum + totals.units,
    0,
  );

  const availableProducts = menu.filter((product) => product.isAvailable);

  const normalProducts = availableProducts.filter(
    (product) => !product.variants?.length && product.price > 0,
  );

  const variantProducts = availableProducts.filter(
    (product) => product.variants?.length,
  );

  const variantTargets: VariantSalesTarget[] = variantProducts.flatMap(
    (product) =>
      (product.variants ?? [])
        .filter((variant) => variant.price > 0)
        .map((variant) => ({
          product,
          variant,
          normalizedProductName: normalizeItemName(product.name),
          normalizedVariantName: normalizeItemName(
            variant.optionValues.join(" "),
          ),
        }))
        .filter((target) => target.normalizedVariantName.length > 0),
  );

  const currentVariants = salesByVariant(current, variantTargets);
  const previousVariants = salesByVariant(previous, variantTargets);

  const drops: SlowCandidate[] = [];
  const noSales: SlowCandidate[] = [];
  const lows: SlowCandidate[] = [];

  const addCandidate = (candidate: SlowCandidate) => {
    if (candidate.kind === "drop") drops.push(candidate);
    else if (candidate.kind === "no-sales") noSales.push(candidate);
    else lows.push(candidate);
  };

  // ── Normal products ────────────────────────────────────────────────

  for (const product of normalProducts) {
    const cur = now.get(product.id) ?? EMPTY_TOTALS();
    const prev = before.get(product.id) ?? EMPTY_TOTALS();

    const kind = getSlowKind(cur.units, prev.units, totalUnits);

    if (!kind) continue;

    addCandidate(
      buildCandidate({
        product,
        kind,
        current: cur,
        previous: prev,
        totalUnits,
        price: product.price,
        costPrice: product.costPrice,
        stock: product.stock,
      }),
    );
  }

  // ── Variant products ───────────────────────────────────────────────

  for (const target of variantTargets) {
    const { product, variant } = target;
    const key = `${product.id}:${variant.id}`;

    const cur = currentVariants.get(key) ?? EMPTY_TOTALS();
    const prev = previousVariants.get(key) ?? EMPTY_TOTALS();

    const kind = getSlowKind(cur.units, prev.units, totalUnits);

    if (!kind) continue;

    addCandidate(
      buildCandidate({
        product,
        kind,
        current: cur,
        previous: prev,
        totalUnits,
        variantId: variant.id,
        variantName: variantLabel(variant.optionValues),
        price: variant.price,
        costPrice: variant.costPrice,
      }),
    );
  }

  // ── Sort candidates ─────────────────────────────────────────────────

  drops.sort((a, b) => b.previousSales - b.sales - (a.previousSales - a.sales));

  noSales.sort(
    (a, b) =>
      b.previousSales - a.previousSales ||
      (b.stockValue ?? 0) - (a.stockValue ?? 0),
  );

  lows.sort((a, b) => a.units - b.units);

  const picked = [
    ...drops.slice(0, MAX_PER_KIND),
    ...noSales.slice(0, MAX_PER_KIND),
  ];

  for (const rest of [
    lows,
    drops.slice(MAX_PER_KIND),
    noSales.slice(MAX_PER_KIND),
  ]) {
    for (const candidate of rest) {
      if (picked.length >= MAX_CANDIDATES) break;
      picked.push(candidate);
    }
  }

  const chosen = picked.slice(0, MAX_CANDIDATES);

  const keys = chosen.map((candidate) =>
    candidate.variantId
      ? `${candidate.productId}:${candidate.variantId}`
      : candidate.productId,
  );

  const refs = stableRefs(keys);

  const candidates = chosen.map((candidate, index) => ({
    ...candidate,
    ref: refs[index],
  }));

  // ── Best sellers ────────────────────────────────────────────────────
  // Only regular products are included because the offer builder's
  // productIds target products, not individual variants.

  const bestSellers = normalProducts
    .map((product) => ({
      productId: product.id,
      name: product.name,
      units: now.get(product.id)?.units ?? 0,
      price: product.price,
    }))
    .filter(({ units }) => units > 0)
    .sort((a, b) => b.units - a.units)
    .slice(0, BEST_SELLERS)
    .map(({ productId, name, units, price }) => ({
      productId,
      name,
      units,
      perWeek: perWeek(units),
      price,
    }));

  return {
    windows,
    menuSize: normalProducts.length + variantTargets.length,
    totalUnits,
    bestSellers,
    candidates,
  };
}

// ── Briefing ──────────────────────────────────────────────────────────────

export function slowItemsBriefing(
  facts: SlowItemsFacts,
  currencySymbol: string,
): string {
  const money = (value: number) => formatMoney(currencySymbol, value);
  const { current, previous } = facts.windows;

  const finding = (candidate: SlowCandidate) => {
    if (candidate.kind === "no-sales") {
      return candidate.previousUnits > 0
        ? `no sales in the last ${SECTION_WINDOW_DAYS} days (${whole(candidate.previousUnits)} sold in the ${SECTION_WINDOW_DAYS} before)`
        : `no sales in the last ${SECTION_WINDOW_DAYS * 2} days`;
    }

    if (candidate.kind === "drop") {
      return `sales fell from ${perWeek(candidate.previousUnits)} a week to ${candidate.perWeek} a week (${whole(candidate.previousUnits)} sold in the ${SECTION_WINDOW_DAYS} days before, ${whole(candidate.units)} in the last ${SECTION_WINDOW_DAYS}), down ${dropPct(candidate)}%`;
    }

    return `low seller: ${whole(candidate.units)} sold, ${candidate.perWeek} a week`;
  };

  const lines = [
    `Window: last ${SECTION_WINDOW_DAYS} days, ${current.startDate} to ${current.endDate}. Compared with ${previous.startDate} to ${previous.endDate}.`,
    `Prices are menu prices before tax, in ${currencySymbol}.`,
    `Menu: ${facts.menuSize} sellable items, including individual variants. ${whole(facts.totalUnits)} units sold in the window.`,
    "",
    "Best sellers (possible offer pairings; product IDs are trusted):",
    ...(facts.bestSellers.length > 0
      ? facts.bestSellers.map(
          (seller) =>
            `- ${seller.name} (productId ${seller.productId}): ${whole(seller.units)} sold, ${seller.perWeek} a week, price ${money(seller.price)}`,
        )
      : ["- none"]),
    "",
    "Slow items (ref · item · what the app found · price and margin · stock · menu description):",
    ...facts.candidates.map((candidate) => {
      const displayName = candidate.variantId
        ? `${candidate.name} — ${candidate.variantName}`
        : candidate.name;

      const parts = [
        `${candidate.ref} · ${displayName}${candidate.category ? ` [${candidate.category}]` : ""}`,
        finding(candidate),
        candidate.marginPct === null
          ? `price ${money(candidate.price)}, margin unknown (no cost price)`
          : `price ${money(candidate.price)}, cost ${money(candidate.costPrice)}, margin ${candidate.marginPct}%`,
      ];

      if (candidate.stock !== null) {
        parts.push(
          candidate.stockValue !== null
            ? `${whole(candidate.stock)} in stock (${money(candidate.stockValue)} at cost)`
            : `${whole(candidate.stock)} in stock`,
        );
      }

      if (candidate.variantId) {
        parts.push(
          `variantId ${candidate.variantId}; analyze and act on this variant only`,
        );
      }

      if (candidate.description) {
        parts.push(`"${candidate.description.slice(0, 80)}"`);
      }

      return `- ${parts.join(" · ")}`;
    }),
  ];

  return lines.join("\n");
}

// ── Instructions and answer format ────────────────────────────────────────

export const SLOW_ITEMS_PROMPT = `You advise the owner of a small shop, café or restaurant in Nepal that uses the Rebuzz POS. The app has already found the menu items that are selling slowly, with the facts for each. Write practical, realistic advice for the ones worth acting on.

Return at most 4 items, the ones where acting matters most first. Leave out an item when you have nothing useful to say about it.

For each item:
- ref: the item's ref exactly as given. Only refs from the list.
- icon: one emoji that fits the item.
- description: one short sentence explaining the problem, under 140 characters.
- solution: ONE clear, practical main recommendation, under 140 characters.
- tips: two or three small supporting tips, each under 100 characters.
- actions: an array containing one or two executable actions. Each action must have the structure described below.
- visibilitySuggestion: an optional short informational suggestion about improving visibility. It is not an executable action.

ACTION STRUCTURE:

Each action must contain:
- actionId: "primary" for the first action and "secondary" for the second action.
- type: "pricing", "offer", or "discount".
- suggestedPrice: a numeric price for a pricing action; otherwise null.
- offer: an offer object for an offer action; otherwise null.
- discount: a direct discount object for a discount action; otherwise null.

Action types:

1. "pricing"
- This is a permanent menu price change.
- suggestedPrice must be a number.
- The suggested price must be greater than the item's cost price.
- Do not use this action for temporary promotions or discounts.
- offer and discount must both be null.

2. "discount"
- This creates and applies a direct discount to the slow-selling product.
- The discount object must contain:
  - type: "percentage" or "flat".
  - value: a numeric discount amount.
- For percentage, value is the percentage off (e.g. 15 means 15%).
- For flat, value is the fixed currency amount off in Rs.
- Do not include currency symbols.
- suggestedPrice and offer must both be null.
- The resulting selling price must not fall below the item's cost price.
- Do not recommend a direct discount when margin or cost is unknown.

3. "offer"
- This creates an offer through the app's offer builder.
- The offer object must contain:
  - type: "percentage", "flat_amount", "buy_one_get_one", "free_item", or "bundle".
  - value: numeric value for percentage or flat_amount; otherwise null.
  - productIds: an array of product IDs copied exactly from the listed best sellers. Never invent IDs.
  - buyQuantity: a positive integer for buy_one_get_one; otherwise null.
  - getQuantity: a positive integer for buy_one_get_one; otherwise null.
- For percentage, value is the percentage off (greater than 0 and no more than 100).
- For flat_amount, value is the fixed amount off in Rs, greater than 0 and less than the item's price.
- For buy_one_get_one, use positive integer buyQuantity and getQuantity values.
- For free_item, select exactly one suitable product from the listed best sellers in productIds.
- For bundle, select two or three suitable products from the listed best sellers in productIds.
- For percentage and flat_amount offers, productIds must be an empty array.
- For non-BOGO offers, buyQuantity and getQuantity must be null.
- suggestedPrice and discount must both be null.

ACTION RULES:

- Return at least one executable action for every item.
- Return no more than two executable actions per item.
- If two actions are returned, the first must have actionId "primary" and the second "secondary".
- If only one action is returned, its actionId must be "primary".
- Do not repeat an action type within the same item.
- Choose actions that work together. For example, a temporary discount and a separate permanent price change are usually conflicting; do not recommend both for the same item.
- The solution must describe the primary action.
- Tips are supporting improvements, NOT alternative executable actions.
- visibilitySuggestion is informational only. It does not count as an executable action.
- Do not put a discount, offer, or price change inside tips or visibilitySuggestion.

VARIANT PRODUCT RULES:

Some candidates represent individual variants of a parent product. These candidates include a variantId and variant name.

Treat each variant as an independent item:
- Use only the price, cost, sales, and margin supplied for that variant.
- Never use or infer the parent product's price or cost.
- Never recommend changing the parent product's price.
- A pricing action must target only the supplied variant.
- For a variant pricing action, ALWAYS return suggestedPrice as a number.
- The suggested price must be higher than the supplied variant cost price.
- Never invent or modify a variantId.
- Do not recommend direct discounts or offer-builder actions for variants because those actions cannot safely target one individual variant.
- If a suitable variant-level pricing action is not supported by the facts, leave the item out.

NORMAL PRODUCT RULES:

- Normal products may use pricing, offer, or discount actions when supported by the facts.
- The offer builder supports percentage off, flat Rs amount off, buy-one-get-one, free item, and bundle offers.
- Only pair an item with a best seller listed in the facts, using its productId exactly.
- Never recommend a combo price, set menu, loyalty multiplier or meal deal outside the supported offer types.

DISCOUNT AND PRICING RULES:

- A direct discount must be reasonable and supported by the item's sales and margin facts.
- Percentage discounts must be greater than 0 and no more than 100.
- Flat discounts must be greater than 0 and less than the item's selling price.
- Never recommend a discount that reduces the selling price below cost.
- Do not recommend a direct discount when cost or margin is unknown.
- Do not recommend a permanent price increase or reduction without a clear reason supported by the supplied facts.

Important distinction between solution and tips:
- The solution is the ONE main recommendation. It must match the primary action.
- Tips are minor supporting improvements, NOT alternative solutions.
- Good tips include displaying an offer, mentioning it to customers, checking presentation, keeping the item fresh, or asking customers for feedback.
- Do not put another discount, offer, price change, recipe change, or major promotion in tips.
- Do not repeat the solution in different words in tips.
- Keep tips specific to the item and chosen solution.

Other rules:
- Use only the facts given. Never invent numbers, items, sales forecasts or ingredients.
- When you say sales fell, give both sides in the same unit, then the percent.
- When a lot of stock is sitting unsold, say how much money is tied up, but only when stock value is supplied.
- When margin is unknown, do not judge the margin.
- Plain words for a busy owner. No markdown. The only emoji goes in icon.
- Never recommend removing an item from the menu.
- Prefer a suitable offer or direct discount for normal slow-selling items when supported by the facts.
- Use a free item only when pairing with a listed best seller is practical.
- If the facts do not support a specific main action, leave the item out.`;

export const SLOW_ITEMS_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          ref: { type: "string" },
          icon: { type: "string" },
          description: { type: "string" },
          solution: { type: "string" },
          tips: {
            type: "array",
            items: { type: "string" },
            minItems: 2,
            maxItems: 3,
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
                  enum: ["pricing", "offer", "discount"],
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
                        "buy_one_get_one",
                        "free_item",
                        "bundle",
                      ],
                    },
                    value: {
                      type: ["number", "null"],
                    },
                    productIds: {
                      type: "array",
                      items: { type: "string" },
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
                },
                discount: {
                  type: ["object", "null"],
                  properties: {
                    type: {
                      type: "string",
                      enum: ["percentage", "flat"],
                    },
                    value: { type: "number" },
                  },
                  required: ["type", "value"],
                },
              },
              required: [
                "actionId",
                "type",
                "suggestedPrice",
                "offer",
                "discount",
              ],
            },
          },
          visibilitySuggestion: {
            type: ["string", "null"],
          },
        },
        required: [
          "ref",
          "icon",
          "description",
          "solution",
          "tips",
          "actions",
          "visibilitySuggestion",
        ],
      },
    },
  },
  required: ["items"],
} as const;

// ── Answer ────────────────────────────────────────────────────────────────

export interface SlowItemInsight {
  id: string;
  productId: string;
  variantId?: string;
  variantName?: string;

  icon: string;
  name: string;
  kind: SlowKind;
  signal: string;
  context: string;
  description: string;
  solution: string;
  tips: string[];
  actions: SlowItemAction[];
  visibilitySuggestion: string | null;

  status?: "active" | "dismissed" | "applied";
}

const MAX_ITEMS = 4;
const MAX_TIPS = 3;
const MAX_ACTIONS = 2;
const MAX_OFFER_PRODUCTS = 3;

function weekly(value: number): string {
  return value < 1 ? "under 1/week" : `${value}/week`;
}

function dropPct(candidate: SlowCandidate): number {
  return Math.round(Math.abs(candidate.unitsChangePct ?? 0));
}

function weeklyChange(before: number, now: number): string {
  const side = (value: number) => (value < 1 ? "<1" : `${value}`);
  return `${side(before)} → ${side(now)}/week`;
}

function signalFor(candidate: SlowCandidate): {
  signal: string;
  context: string;
} {
  if (candidate.kind === "drop") {
    return {
      signal: `-${dropPct(candidate)}%`,
      context: weeklyChange(
        perWeek(candidate.previousUnits),
        candidate.perWeek,
      ),
    };
  }

  if (candidate.kind === "no-sales") {
    return {
      signal: "No sales",
      context:
        candidate.previousUnits > 0
          ? `${whole(candidate.previousUnits)} sold the month before`
          : `None in ${SECTION_WINDOW_DAYS * 2} days`,
    };
  }

  return {
    signal: "Low seller",
    context: weekly(candidate.perWeek),
  };
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function parseSuggestedPrice(
  value: unknown,
  candidate: SlowCandidate,
): number | null {
  if (
    !isFinitePositive(value) ||
    value <= candidate.costPrice ||
    value === candidate.price
  ) {
    return null;
  }

  return value;
}

function parseDirectDiscount(
  value: unknown,
  candidate: SlowCandidate,
): SlowDiscountRecommendation | null {
  if (candidate.variantId || candidate.costPrice <= 0) return null;

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const type = raw.type;
  const amount = raw.value;

  if ((type !== "percentage" && type !== "flat") || !isFinitePositive(amount)) {
    return null;
  }

  if (type === "percentage") {
    if (amount > 100) return null;

    const resultingPrice = candidate.price * (1 - amount / 100);

    if (resultingPrice < candidate.costPrice) return null;
  }

  if (type === "flat") {
    if (amount >= candidate.price) return null;

    const resultingPrice = candidate.price - amount;

    if (resultingPrice < candidate.costPrice) return null;
  }

  return {
    type,
    value: amount,
  };
}

function parseOffer(
  value: unknown,
  candidate: SlowCandidate,
  allowedProductIds: Set<string>,
): SlowItemAction["offer"] | null {
  if (
    candidate.variantId ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const type = raw.type;

  const allowedTypes: SlowOfferType[] = [
    "percentage",
    "flat_amount",
    "buy_one_get_one",
    "free_item",
    "bundle",
  ];

  if (
    typeof type !== "string" ||
    !allowedTypes.includes(type as SlowOfferType)
  ) {
    return null;
  }

  const offerType = type as SlowOfferType;
  const valueAmount = raw.value;
  const rawProductIds = raw.productIds;
  const buyQuantity = raw.buyQuantity;
  const getQuantity = raw.getQuantity;

  if (!Array.isArray(rawProductIds)) return null;

  if (
    rawProductIds.some(
      (productId) =>
        typeof productId !== "string" ||
        !allowedProductIds.has(productId) ||
        productId === candidate.productId,
    )
  ) {
    return null;
  }

  const productIds = [...new Set(rawProductIds as string[])];

  if (productIds.length !== rawProductIds.length) return null;
  if (productIds.length > MAX_OFFER_PRODUCTS) return null;

  if (offerType === "percentage") {
    if (
      !isFinitePositive(valueAmount) ||
      valueAmount > 100 ||
      productIds.length !== 0 ||
      buyQuantity !== null ||
      getQuantity !== null
    ) {
      return null;
    }
  } else if (offerType === "flat_amount") {
    if (
      !isFinitePositive(valueAmount) ||
      valueAmount >= candidate.price ||
      candidate.costPrice <= 0 ||
      candidate.price - valueAmount < candidate.costPrice ||
      productIds.length !== 0 ||
      buyQuantity !== null ||
      getQuantity !== null
    ) {
      return null;
    }
  } else if (offerType === "buy_one_get_one") {
    if (
      valueAmount !== null ||
      productIds.length !== 1 ||
      !Number.isInteger(buyQuantity) ||
      !Number.isInteger(getQuantity) ||
      (buyQuantity as number) <= 0 ||
      (getQuantity as number) <= 0
    ) {
      return null;
    }
  } else if (offerType === "free_item") {
    if (
      valueAmount !== null ||
      productIds.length !== 1 ||
      buyQuantity !== null ||
      getQuantity !== null
    ) {
      return null;
    }
  } else if (offerType === "bundle") {
    if (
      valueAmount !== null ||
      productIds.length < 2 ||
      productIds.length > MAX_OFFER_PRODUCTS ||
      buyQuantity !== null ||
      getQuantity !== null
    ) {
      return null;
    }
  }

  return {
    type: offerType,
    value:
      offerType === "percentage" || offerType === "flat_amount"
        ? (valueAmount as number)
        : null,
    productIds,
    buyQuantity:
      offerType === "buy_one_get_one" ? (buyQuantity as number) : null,
    getQuantity:
      offerType === "buy_one_get_one" ? (getQuantity as number) : null,
  };
}

function parseAction(
  value: unknown,
  expectedActionId: "primary" | "secondary",
  candidate: SlowCandidate,
  allowedProductIds: Set<string>,
): SlowItemAction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;

  if (raw.actionId !== expectedActionId) return null;

  const type = raw.type;

  if (type !== "pricing" && type !== "offer" && type !== "discount") {
    return null;
  }

  if (type === "pricing") {
    const suggestedPrice = parseSuggestedPrice(raw.suggestedPrice, candidate);

    if (
      suggestedPrice === null ||
      raw.offer !== null ||
      raw.discount !== null
    ) {
      return null;
    }

    return {
      actionId: expectedActionId,
      type,
      suggestedPrice,
      offer: null,
      discount: null,
    };
  }

  if (type === "discount") {
    const discount = parseDirectDiscount(raw.discount, candidate);

    if (!discount || raw.suggestedPrice !== null || raw.offer !== null) {
      return null;
    }

    return {
      actionId: expectedActionId,
      type,
      suggestedPrice: null,
      offer: null,
      discount,
    };
  }

  const offer = parseOffer(raw.offer, candidate, allowedProductIds);

  if (!offer || raw.suggestedPrice !== null || raw.discount !== null) {
    return null;
  }

  return {
    actionId: expectedActionId,
    type,
    suggestedPrice: null,
    offer,
    discount: null,
  };
}

/**
 * Join the model's answer back onto the app's facts.
 *
 * The model only supplies a ref and recommendation. Product and variant IDs
 * always come from the trusted candidate data. Offer pairing IDs are accepted
 * only when they match the trusted best-seller IDs supplied to this parser.
 *
 * Pass facts.bestSellers.map((item) => item.productId) as the fourth argument
 * so valid offer pairings can be accepted.
 */
export function parseSlowItems(
  value: unknown,
  candidates: SlowCandidate[],
  idPrefix: string,
  bestSellerProductIds: string[] = [],
): SlowItemInsight[] {
  const list = (value as { items?: unknown } | null)?.items;

  if (!Array.isArray(list)) return [];

  const byRef = new Map(
    candidates.map((candidate) => [candidate.ref, candidate]),
  );

  const allowedProductIds = new Set(bestSellerProductIds);

  const seen = new Set<string>();
  const out: SlowItemInsight[] = [];

  for (const entry of list) {
    const e = (entry ?? {}) as Record<string, unknown>;
    const ref = typeof e.ref === "string" ? e.ref.trim() : "";
    const candidate = byRef.get(ref);

    if (!candidate || seen.has(ref)) continue;

    const description = textOr(e.description, 220);
    const solution = textOr(e.solution, 220);

    const rawTips = Array.isArray(e.tips) ? e.tips : [];

    const tips = rawTips
      .map((tip) => textOr(tip, 180))
      .filter((tip): tip is string => Boolean(tip))
      .slice(0, MAX_TIPS);

    if (!description || !solution || tips.length === 0) continue;

    const rawActions = Array.isArray(e.actions) ? e.actions : [];

    if (rawActions.length < 1 || rawActions.length > MAX_ACTIONS) {
      continue;
    }

    const actions: SlowItemAction[] = [];
    const seenActionTypes = new Set<SlowActionType>();

    let invalidActions = false;

    for (let index = 0; index < rawActions.length; index += 1) {
      const expectedActionId = index === 0 ? "primary" : "secondary";

      const parsedAction = parseAction(
        rawActions[index],
        expectedActionId,
        candidate,
        allowedProductIds,
      );

      if (!parsedAction || seenActionTypes.has(parsedAction.type)) {
        invalidActions = true;
        break;
      }

      seenActionTypes.add(parsedAction.type);
      actions.push(parsedAction);
    }

    if (invalidActions || actions.length === 0) continue;

    const visibilitySuggestion = textOr(e.visibilitySuggestion, 160) ?? null;

    seen.add(ref);

    out.push({
      id: `${idPrefix}-${ref}`,
      productId: candidate.productId,
      ...(candidate.variantId
        ? {
            variantId: candidate.variantId,
            variantName: candidate.variantName,
          }
        : {}),
      icon: emojiOr(e.icon, "🍽️"),
      name: candidate.name,
      kind: candidate.kind,
      ...signalFor(candidate),
      description,
      solution,
      tips,
      actions,
      visibilitySuggestion,
    });

    if (out.length >= MAX_ITEMS) break;
  }

  return out;
}

export type SlowItemsResult = AiSectionResult<SlowItemInsight>;
