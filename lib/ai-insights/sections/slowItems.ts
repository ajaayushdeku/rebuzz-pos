// /**
//  * Slow Item Insights on the AI Insights page.
//  *
//  * The app decides which items are slow and why, from the sales report and the
//  * menu; the model only writes what to do about them. Every figure on a card —
//  * the "-27%", the "8/week", the stock tied up — is worked out here, and the
//  * model's answer is joined back onto these facts by reference, so it cannot
//  * rename an item or quote a number that was not given.
//  *
//  * Pure functions only, so all of it can be tested without a session.
//  */

// import {
//   formatMoney,
//   SECTION_WINDOW_DAYS,
//   changePct,
//   emojiOr,
//   menuMarginPct,
//   perWeek,
//   productMatcher,
//   salesByProduct,
//   textOr,
//   whole,
//   type AiSectionResult,
//   type MenuProduct,
//   type SalesByItemRow,
//   type SalesWindows,
// } from "./shared";

// /** Part of the cache key: bump when the prompt or the facts change. */
// export const SLOW_ITEMS_VERSION = "v5";

// // ── Facts ─────────────────────────────────────────────────────────────────

// /** Why the app flagged an item. */
// export type SlowKind = "drop" | "no-sales" | "low";

// export interface SlowCandidate {
//   /** Short id the model answers with, taken from the product id. */
//   ref: string;
//   productId: string;
//   name: string;
//   category: string | null;
//   kind: SlowKind;
//   price: number;
//   costPrice: number;
//   marginPct: number | null;
//   units: number;
//   previousUnits: number;
//   sales: number;
//   previousSales: number;
//   /** Change in units sold. Null when nothing sold in the previous window. */
//   unitsChangePct: number | null;
//   perWeek: number;
//   stock: number | null;
//   /** Stock on hand at cost price, when both are known. */
//   stockValue: number | null;
//   description: string;
// }

// export interface SlowItemsFacts {
//   windows: SalesWindows;
//   menuSize: number;
//   totalUnits: number;
//   /** Items the slow ones could be paired with. */
//   bestSellers: {
//     name: string;
//     units: number;
//     perWeek: number;
//     price: number;
//   }[];
//   candidates: SlowCandidate[];
// }

// /** An item needs this many sales before, for a fall to mean anything. */
// const MIN_PREVIOUS_UNITS = 5;
// /** A fall in units at least this steep. */
// const DROP_PCT = -30;
// /** A low seller: under this share of all units sold… */
// const LOW_SHARE_PCT = 3;
// /** …and under this many a week. */
// const LOW_PER_WEEK = 3;

// const MAX_CANDIDATES = 6;
// const MAX_PER_KIND = 3;
// const BEST_SELLERS = 5;

// /**
//  * Refs the model answers with, taken from the product ids.
//  *
//  * Not "s1, s2…" by position. The answer is cached for the day while sales keep
//  * coming in, and positions shift as they do: the cached answer for "s1" would
//  * then be joined onto whichever item was first by the evening — advice about
//  * one item printed under another's name. A ref from the id always means the
//  * same product. The last six characters are enough to tell a menu apart, and
//  * the full id is used for any that collide.
//  */
// function stableRefs(productIds: string[]): string[] {
//   const short = productIds.map((id) => `p${id.slice(-6)}`);
//   return short.map((ref, i) =>
//     short.indexOf(ref) === short.lastIndexOf(ref) ? ref : `p${productIds[i]}`,
//   );
// }

// export function buildSlowItemsFacts(
//   menu: MenuProduct[],
//   current: SalesByItemRow[],
//   previous: SalesByItemRow[],
//   windows: SalesWindows,
// ): SlowItemsFacts {
//   const match = productMatcher(menu);
//   const now = salesByProduct(current, match);
//   const before = salesByProduct(previous, match);

//   const totalUnits = [...now.values()].reduce((sum, s) => sum + s.units, 0);

//   // Only what a customer can order today. An item switched off, or with no
//   // price, is not a slow seller — it is not for sale.
//   const onMenu = menu.filter((p) => p.isAvailable && p.price > 0);

//   const drops: SlowCandidate[] = [];
//   const noSales: SlowCandidate[] = [];
//   const lows: SlowCandidate[] = [];

//   for (const product of onMenu) {
//     const cur = now.get(product.id) ?? { units: 0, sales: 0 };
//     const prev = before.get(product.id) ?? { units: 0, sales: 0 };
//     const unitsChange = changePct(cur.units, prev.units);
//     const sharePct = totalUnits > 0 ? (cur.units / totalUnits) * 100 : 0;

//     const kind: SlowKind | null =
//       cur.units === 0
//         ? "no-sales"
//         : prev.units >= MIN_PREVIOUS_UNITS &&
//             unitsChange !== null &&
//             unitsChange <= DROP_PCT
//           ? "drop"
//           : sharePct < LOW_SHARE_PCT && perWeek(cur.units) < LOW_PER_WEEK
//             ? "low"
//             : null;

//     if (!kind) continue;

//     const candidate: SlowCandidate = {
//       ref: "",
//       productId: product.id,
//       name: product.name,
//       category: product.categoryName,
//       kind,
//       price: product.price,
//       costPrice: product.costPrice,
//       marginPct: menuMarginPct(product),
//       units: cur.units,
//       previousUnits: prev.units,
//       sales: cur.sales,
//       previousSales: prev.sales,
//       unitsChangePct: unitsChange,
//       perWeek: perWeek(cur.units),
//       stock: product.stock,
//       stockValue:
//         product.stock !== null && product.stock > 0 && product.costPrice > 0
//           ? product.stock * product.costPrice
//           : null,
//       description: product.description,
//     };

//     if (kind === "drop") drops.push(candidate);
//     else if (kind === "no-sales") noSales.push(candidate);
//     else lows.push(candidate);
//   }

//   // Worst first within each kind: the most sales lost, the most that used to
//   // sell or the most money sitting on the shelf, the fewest sold.
//   drops.sort((a, b) => b.previousSales - b.sales - (a.previousSales - a.sales));

//   noSales.sort(
//     (a, b) =>
//       b.previousSales - a.previousSales ||
//       (b.stockValue ?? 0) - (a.stockValue ?? 0),
//   );

//   lows.sort((a, b) => a.units - b.units);

//   // A mix rather than one kind filling the list: three falls, three items
//   // nobody ordered, then the quietest sellers, topped up from what is left.
//   const picked = [
//     ...drops.slice(0, MAX_PER_KIND),
//     ...noSales.slice(0, MAX_PER_KIND),
//   ];

//   for (const rest of [
//     lows,
//     drops.slice(MAX_PER_KIND),
//     noSales.slice(MAX_PER_KIND),
//   ]) {
//     for (const c of rest) {
//       if (picked.length >= MAX_CANDIDATES) break;
//       picked.push(c);
//     }
//   }

//   const chosen = picked.slice(0, MAX_CANDIDATES);
//   const refs = stableRefs(chosen.map((c) => c.productId));
//   const candidates = chosen.map((c, i) => ({ ...c, ref: refs[i] }));

//   const bestSellers = onMenu
//     .map((p) => ({ p, units: now.get(p.id)?.units ?? 0 }))
//     .filter(({ units }) => units > 0)
//     .sort((a, b) => b.units - a.units)
//     .slice(0, BEST_SELLERS)
//     .map(({ p, units }) => ({
//       name: p.name,
//       units,
//       perWeek: perWeek(units),
//       price: p.price,
//     }));

//   return {
//     windows,
//     menuSize: onMenu.length,
//     totalUnits,
//     bestSellers,
//     candidates,
//   };
// }

// // ── Briefing ──────────────────────────────────────────────────────────────

// export function slowItemsBriefing(
//   facts: SlowItemsFacts,
//   currencySymbol: string,
// ): string {
//   const money = (value: number) => formatMoney(currencySymbol, value);
//   const { current, previous } = facts.windows;

//   const finding = (c: SlowCandidate) => {
//     if (c.kind === "no-sales") {
//       return c.previousUnits > 0
//         ? `no sales in the last ${SECTION_WINDOW_DAYS} days (${whole(c.previousUnits)} sold in the ${SECTION_WINDOW_DAYS} before)`
//         : `no sales in the last ${SECTION_WINDOW_DAYS * 2} days`;
//     }

//     if (c.kind === "drop") {
//       return `sales fell from ${perWeek(c.previousUnits)} a week to ${c.perWeek} a week (${whole(c.previousUnits)} sold in the ${SECTION_WINDOW_DAYS} days before, ${whole(c.units)} in the last ${SECTION_WINDOW_DAYS}), down ${dropPct(c)}%`;
//     }

//     return `low seller: ${whole(c.units)} sold, ${c.perWeek} a week`;
//   };

//   const lines = [
//     `Window: last ${SECTION_WINDOW_DAYS} days, ${current.startDate} to ${current.endDate}. Compared with ${previous.startDate} to ${previous.endDate}.`,
//     `Prices are menu prices before tax, in ${currencySymbol}.`,
//     `Menu: ${facts.menuSize} items for sale. ${whole(facts.totalUnits)} units sold in the window.`,
//     "",
//     "Best sellers (possible pairings):",
//     ...(facts.bestSellers.length > 0
//       ? facts.bestSellers.map(
//           (b) =>
//             `- ${b.name}: ${whole(b.units)} sold, ${b.perWeek} a week, price ${money(b.price)}`,
//         )
//       : ["- none"]),
//     "",
//     "Slow items (ref · item · what the app found · price and margin · stock · menu description):",
//     ...facts.candidates.map((c) => {
//       const parts = [
//         `${c.ref} · ${c.name}${c.category ? ` [${c.category}]` : ""}`,
//         finding(c),
//         c.marginPct === null
//           ? `price ${money(c.price)}, margin unknown (no cost price)`
//           : `price ${money(c.price)}, cost ${money(c.costPrice)}, margin ${c.marginPct}%`,
//       ];

//       if (c.stock !== null) {
//         parts.push(
//           c.stockValue !== null
//             ? `${whole(c.stock)} in stock (${money(c.stockValue)} at cost)`
//             : `${whole(c.stock)} in stock`,
//         );
//       }

//       if (c.description) parts.push(`"${c.description.slice(0, 80)}"`);

//       return `- ${parts.join(" · ")}`;
//     }),
//   ];

//   return lines.join("\n");
// }

// // ── Instructions and answer format ────────────────────────────────────────

// export const SLOW_ITEMS_PROMPT = `You advise the owner of a small shop, café or restaurant in Nepal that uses the Rebuzz POS. The app has already found the menu items that are selling slowly, with the facts for each. Write practical, realistic advice for the ones worth acting on.

// Return at most 4 items, the ones where acting matters most first. Leave out an item when you have nothing useful to say about it.

// For each item:
// - ref: the item's ref exactly as given, e.g. p3caea5. Only refs from the list.
// - icon: one emoji that fits the item.
// - description: one short sentence explaining the problem, under 140 characters.
// - solution: ONE clear, practical main recommendation. This is the primary action the owner should take. Keep it under 140 characters.
// - tips: two or three small, supporting tips that help the owner carry out or improve the main solution. Each must be a short sentence under 100 characters.
// - move: where the owner goes to carry out the main solution — "discount" (percentage or flat Rs offer), "freebie" (free item or buy-one-get-one offer), "reprice" (permanent menu price change), or "rework" (change the recipe or presentation).
// - action: a short button label for setting up the main solution, under 30 characters.

// Important distinction between solution and tips:
// - The solution is the ONE main recommendation. It must match the selected move and be something the owner can act on.
// - Tips are minor supporting improvements, NOT alternative solutions.
// - Tips should help make the main solution more effective, easier to notice, or easier for customers to try.
// - Good tips include improving menu visibility, displaying the offer, mentioning it to customers, checking presentation, keeping the item fresh, or asking customers for feedback.
// - Do not put another discount, freebie, price change, recipe change, or major promotion in tips.
// - Do not repeat the solution in different words in tips.
// - Do not make tips sound like additional tasks that require significant time, money, or operational changes.
// - Keep tips specific to the item and the chosen solution. Avoid generic advice.

// Rules:
// - Use only the facts given. Never invent numbers, items, sales forecasts or ingredients the facts do not mention.
// - Only pair an item with a best seller listed in the facts, named exactly as written.
// - A "discount" or a "freebie" is carried out in the app's offer builder, which makes four kinds of offer and no others: a percentage off, a flat Rs amount off, buy-one-get-one, and a free item. The main solution must be one of those. Never suggest a combo price, set menu, bundle SKU, loyalty multiplier or meal deal.
// - "reprice" is a permanent change to the menu price. Use "discount" when the price reduction should run temporarily.
// - When you say sales fell, give both sides in the same unit, then the percent: "fell from 94 a week to 6 a week (down 94%)", using the figures given.
// - When a lot of stock is sitting unsold, say how much money is tied up.
// - When the margin is unknown, do not judge the margin.
// - Plain words for a busy owner. No markdown. The only emoji goes in icon.
// - Never recommend removing an item from the menu. Do not use "remove" as the move.
// - Prefer a discount for slow-selling items when a suitable offer makes sense. Use a freebie only when pairing it with a listed best seller is practical.
// - Do not recommend a permanent price increase or price reduction without a clear reason supported by the supplied facts.
// - If the facts do not support a specific main action, leave the item out rather than inventing an offer.
// - The action button label must describe the main solution, not one of the supporting tips.`;

// export const SLOW_ITEMS_SCHEMA = {
//   type: "object",
//   properties: {
//     items: {
//       type: "array",
//       items: {
//         type: "object",
//         properties: {
//           ref: { type: "string" },
//           icon: { type: "string" },
//           description: { type: "string" },
//           solution: { type: "string" },
//           tips: {
//             type: "array",
//             items: { type: "string" },
//             minItems: 2,
//             maxItems: 3,
//           },
//           move: {
//             type: "string",
//             enum: ["discount", "freebie", "reprice", "rework"],
//           },
//           action: { type: "string" },
//         },
//         required: [
//           "ref",
//           "icon",
//           "description",
//           "solution",
//           "tips",
//           "move",
//           "action",
//         ],
//       },
//     },
//   },
//   required: ["items"],
// } as const;

// // ── Answer ────────────────────────────────────────────────────────────────

// export type SlowItemMove =
//   | "discount"
//   | "freebie"
//   | "reprice"
//   | "rework"
//   | "remove";

// const MOVES: readonly SlowItemMove[] = [
//   "discount",
//   "freebie",
//   "reprice",
//   "rework",
//   "remove",
// ];

// /**
//  * Moves that answers stored before v4 still carry.
//  *
//  * Translated rather than rejected: `parseSlowItems` drops an entry whose move it
//  * does not recognise, so without this a card the owner had already read would
//  * blank out when the page was reopened. The intent maps cleanly — pairing with
//  * a best seller is a free-item offer, and pushing an item is a discount.
//  */
// const LEGACY_MOVES: Readonly<Record<string, SlowItemMove>> = {
//   bundle: "freebie",
//   promote: "discount",
// };

// export interface SlowItemInsight {
//   id: string;
//   productId: string;
//   icon: string;
//   name: string;
//   kind: SlowKind;
//   signal: string;
//   context: string;
//   description: string;
//   solution: string;
//   tips: string[];
//   action: string;
//   move: SlowItemMove;

//   status?: "active" | "dismissed" | "applied";
//   actionType?: "discount-applied" | "freebie-created";
// }

// const MAX_ITEMS = 4;

// function weekly(value: number): string {
//   return value < 1 ? "under 1/week" : `${value}/week`;
// }

// function dropPct(c: SlowCandidate): number {
//   return Math.round(Math.abs(c.unitsChangePct ?? 0));
// }

// function weeklyChange(before: number, now: number): string {
//   const side = (value: number) => (value < 1 ? "<1" : `${value}`);
//   return `${side(before)} → ${side(now)}/week`;
// }

// function signalFor(c: SlowCandidate): { signal: string; context: string } {
//   if (c.kind === "drop") {
//     return {
//       signal: `-${dropPct(c)}%`,
//       context: weeklyChange(perWeek(c.previousUnits), c.perWeek),
//     };
//   }

//   if (c.kind === "no-sales") {
//     return {
//       signal: "No sales",
//       context:
//         c.previousUnits > 0
//           ? `${whole(c.previousUnits)} sold the month before`
//           : `None in ${SECTION_WINDOW_DAYS * 2} days`,
//     };
//   }

//   return { signal: "Low seller", context: weekly(c.perWeek) };
// }

// /**
//  * The model's answer joined back onto the app's facts.
//  *
//  * Entries are matched by ref so the model cannot rename a product or attach
//  * advice to a different product. Duplicate or unknown refs are discarded.
//  */
// const MAX_TIPS = 3;

// export function parseSlowItems(
//   value: unknown,
//   candidates: SlowCandidate[],
//   idPrefix: string,
// ): SlowItemInsight[] {
//   const list = (value as { items?: unknown } | null)?.items;
//   if (!Array.isArray(list)) return [];

//   const byRef = new Map(candidates.map((c) => [c.ref, c]));
//   const seen = new Set<string>();
//   const out: SlowItemInsight[] = [];

//   for (const entry of list) {
//     const e = (entry ?? {}) as Record<string, unknown>;
//     const ref = typeof e.ref === "string" ? e.ref.trim() : "";
//     const candidate = byRef.get(ref);

//     if (!candidate || seen.has(ref)) continue;

//     const description = textOr(e.description, 220);
//     const solution = textOr(e.solution, 220);

//     // Accept both the current `tips` array and the older singular `tip` shape.
//     const rawTips = Array.isArray(e.tips) ? e.tips : [e.tip];

//     const tips = rawTips
//       .map((tip) => textOr(tip, 180))
//       .filter((tip): tip is string => Boolean(tip))
//       .slice(0, MAX_TIPS);

//     const action = textOr(e.action, 40);
//     const rawMove = typeof e.move === "string" ? e.move.trim() : "";

//     const move = MOVES.includes(rawMove as SlowItemMove)
//       ? (rawMove as SlowItemMove)
//       : (LEGACY_MOVES[rawMove] ?? null);

//     if (!description || !solution || tips.length === 0 || !action || !move) {
//       continue;
//     }

//     seen.add(ref);

//     out.push({
//       id: `${idPrefix}-${ref}`,
//       productId: candidate.productId,
//       icon: emojiOr(e.icon, "🍽️"),
//       name: candidate.name,
//       kind: candidate.kind,
//       ...signalFor(candidate),
//       description,
//       solution,
//       tips,
//       action,
//       move,
//     });

//     if (out.length >= MAX_ITEMS) break;
//   }

//   return out;
// }

// export type SlowItemsResult = AiSectionResult<SlowItemInsight>;

/**
 * Slow Item Insights on the AI Insights page.
 *
 * Normal products are analyzed at product level.
 * Products with variants are analyzed at individual variant level.
 *
 * Sales rows are matched to variants using itemName and the variant's
 * optionValues. The main POS backend and salesByItem API remain unchanged.
 *
 * The app calculates all figures. The model only recommends what to do.
 */

import {
  formatMoney,
  SECTION_WINDOW_DAYS,
  changePct,
  emojiOr,
  menuMarginPct,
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
export const SLOW_ITEMS_VERSION = "v6";

// ── Facts ─────────────────────────────────────────────────────────────────

export type SlowKind = "drop" | "no-sales" | "low";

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
  bestSellers: {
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
      suffix.endsWith(` ${target.normalizedVariantName}`)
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
  if (!Number.isFinite(price) || price <= 0) return null;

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
    totalUnits,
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

  const normalBestSellers = normalProducts.map((product) => ({
    name: product.name,
    units: now.get(product.id)?.units ?? 0,
    price: product.price,
  }));

  const variantBestSellers = variantTargets.map((target) => {
    const key = `${target.product.id}:${target.variant.id}`;

    return {
      name: `${target.product.name} — ${variantLabel(
        target.variant.optionValues,
      )}`,
      units: currentVariants.get(key)?.units ?? 0,
      price: target.variant.price,
    };
  });

  const bestSellers = [...normalBestSellers, ...variantBestSellers]
    .filter(({ units }) => units > 0)
    .sort((a, b) => b.units - a.units)
    .slice(0, BEST_SELLERS)
    .map(({ name, units, price }) => ({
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
    "Best sellers (possible pairings):",
    ...(facts.bestSellers.length > 0
      ? facts.bestSellers.map(
          (seller) =>
            `- ${seller.name}: ${whole(seller.units)} sold, ${seller.perWeek} a week, price ${money(seller.price)}`,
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
- move: "discount", "freebie", "reprice", or "rework".
- action: a short button label for the main solution, under 30 characters.
- suggestedPrice: a numeric selling price when recommending "reprice" for a variant. Do not include currency symbols.

VARIANT PRODUCT RULES:

Some candidates represent individual variants of a parent product.
These candidates include a variantId and variant name.

Treat each variant as an independent item:
- Use only the price, cost, sales, and margin supplied for that variant.
- Never use or infer the parent product's price or cost.
- Never recommend changing the parent product's price.
- When recommending repricing, target only the supplied variant.
- For a variant repricing recommendation, ALWAYS return suggestedPrice as a number.
- The suggested price must be higher than the supplied variant cost price.
- Never invent or modify a variantId.

ACTION RESTRICTIONS FOR VARIANT PRODUCTS:
- Never recommend "discount" for a variant. Discounts apply to all variants of the parent product.
- You may recommend "reprice" for an individual variant.
- You may recommend "freebie" when a practical offer makes sense.
- Do not suggest a parent-level price change.
- If a suitable variant-level action is not supported by the facts, leave the item out.

NORMAL PRODUCT RULES:
- Normal products may use discount, freebie, reprice, or rework when supported by the facts.
- A discount or freebie is carried out in the app's offer builder.
- The offer builder supports percentage off, flat Rs amount off, buy-one-get-one, and a free item.
- Never suggest a combo price, set menu, bundle SKU, loyalty multiplier or meal deal.

Important distinction between solution and tips:
- The solution is the ONE main recommendation. It must match the selected move.
- Tips are minor supporting improvements, NOT alternative solutions.
- Good tips include improving menu visibility, displaying the offer, mentioning it to customers, checking presentation, keeping the item fresh, or asking customers for feedback.
- Do not put another discount, freebie, price change, recipe change, or major promotion in tips.
- Do not repeat the solution in different words in tips.
- Keep tips specific to the item and chosen solution.

Other rules:
- Use only the facts given. Never invent numbers, items, sales forecasts or ingredients.
- Only pair an item with a best seller listed in the facts, named exactly as written.
- "reprice" is a permanent menu price change. Use "discount" when a price reduction should run temporarily.
- When you say sales fell, give both sides in the same unit, then the percent.
- When a lot of stock is sitting unsold, say how much money is tied up, but only when stock value is supplied.
- When margin is unknown, do not judge the margin.
- Plain words for a busy owner. No markdown. The only emoji goes in icon.
- Never recommend removing an item from the menu.
- Prefer a discount for normal slow-selling items when a suitable offer makes sense.
- Use a freebie only when pairing with a listed best seller is practical.
- Do not recommend a permanent price increase or reduction without a clear reason supported by the supplied facts.
- If the facts do not support a specific main action, leave the item out.
- The action button label must describe the main solution, not a supporting tip.`;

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
          move: {
            type: "string",
            enum: ["discount", "freebie", "reprice", "rework"],
          },
          action: { type: "string" },
          suggestedPrice: { type: "number" },
        },
        required: [
          "ref",
          "icon",
          "description",
          "solution",
          "tips",
          "move",
          "action",
        ],
      },
    },
  },
  required: ["items"],
} as const;

// ── Answer ────────────────────────────────────────────────────────────────

export type SlowItemMove =
  | "discount"
  | "freebie"
  | "reprice"
  | "rework"
  | "remove";

const MOVES: readonly SlowItemMove[] = [
  "discount",
  "freebie",
  "reprice",
  "rework",
  "remove",
];

const LEGACY_MOVES: Readonly<Record<string, SlowItemMove>> = {
  bundle: "freebie",
  promote: "discount",
};

export interface SlowItemInsight {
  id: string;
  productId: string;
  variantId?: string;
  variantName?: string;
  suggestedPrice?: number;

  icon: string;
  name: string;
  kind: SlowKind;
  signal: string;
  context: string;
  description: string;
  solution: string;
  tips: string[];
  action: string;
  move: SlowItemMove;

  status?: "active" | "dismissed" | "applied";
  actionType?: "discount-applied" | "freebie-created" | "price-updated";
}

const MAX_ITEMS = 4;
const MAX_TIPS = 3;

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

/**
 * Join the model's answer back onto the app's facts.
 *
 * The model only supplies a ref and recommendation. Product and variant IDs
 * always come from the trusted candidate data.
 */
export function parseSlowItems(
  value: unknown,
  candidates: SlowCandidate[],
  idPrefix: string,
): SlowItemInsight[] {
  const list = (value as { items?: unknown } | null)?.items;

  if (!Array.isArray(list)) return [];

  const byRef = new Map(
    candidates.map((candidate) => [candidate.ref, candidate]),
  );

  const seen = new Set<string>();
  const out: SlowItemInsight[] = [];

  for (const entry of list) {
    const e = (entry ?? {}) as Record<string, unknown>;
    const ref = typeof e.ref === "string" ? e.ref.trim() : "";
    const candidate = byRef.get(ref);

    if (!candidate || seen.has(ref)) continue;

    const description = textOr(e.description, 220);
    const solution = textOr(e.solution, 220);

    const rawTips = Array.isArray(e.tips) ? e.tips : [e.tip];

    const tips = rawTips
      .map((tip) => textOr(tip, 180))
      .filter((tip): tip is string => Boolean(tip))
      .slice(0, MAX_TIPS);

    const action = textOr(e.action, 40);
    const rawMove = typeof e.move === "string" ? e.move.trim() : "";

    const move = MOVES.includes(rawMove as SlowItemMove)
      ? (rawMove as SlowItemMove)
      : (LEGACY_MOVES[rawMove] ?? null);

    if (!description || !solution || tips.length === 0 || !action || !move) {
      continue;
    }

    // Variant products cannot receive parent-level discounts.
    if (candidate.variantId && move === "discount") {
      continue;
    }

    // A variant repricing recommendation must contain a valid suggested price.
    let suggestedPrice: number | undefined;

    if (candidate.variantId && move === "reprice") {
      const rawSuggestedPrice = e.suggestedPrice;

      if (
        typeof rawSuggestedPrice !== "number" ||
        !Number.isFinite(rawSuggestedPrice) ||
        rawSuggestedPrice <= 0 ||
        rawSuggestedPrice <= candidate.costPrice ||
        rawSuggestedPrice === candidate.price
      ) {
        continue;
      }

      suggestedPrice = rawSuggestedPrice;
    }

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
      ...(suggestedPrice !== undefined ? { suggestedPrice } : {}),
      icon: emojiOr(e.icon, "🍽️"),
      name: candidate.name,
      kind: candidate.kind,
      ...signalFor(candidate),
      description,
      solution,
      tips,
      action,
      move,
    });

    if (out.length >= MAX_ITEMS) break;
  }

  return out;
}

export type SlowItemsResult = AiSectionResult<SlowItemInsight>;
