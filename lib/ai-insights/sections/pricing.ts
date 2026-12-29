/**
 * Pricing Opportunities on the AI Insights page.
 *
 * The POS keeps no price history, but its sales report splits an item into one
 * row per price it sold at. Asked for one week at a time, it becomes a
 * timeline: which menu price each item sold at, week by week, how many, and
 * with how much discount.
 *
 * The app works out every figure and the verdict; the model explains it and
 * proposes executable pricing actions, which are validated against cost here.
 *
 * Pure functions only, so all of it can be tested without a session.
 */

import {
  formatMoney,
  menuMarginPct,
  normalizeName,
  num,
  round1,
  shiftIsoDate,
  textOr,
  emojiOr,
  type AiSectionResult,
  type DateWindow,
  type MenuProduct,
  type SalesByItemRow,
} from "./shared";

/** Part of the cache key: bump when the prompt or the facts change. */
export const PRICING_VERSION = "v8";

/** In step with the prompt: more than three is a list, not advice. */
const MAX_ADVICE = 3;
const MAX_ACTIONS = 2;

/** Thirteen weeks: about three months of weekly timeline. */
export const PRICING_WEEKS = 13;

/** Weeks of history on each side of a change before it is judged. */
const MIN_WEEKS_EACH_SIDE = 2;
/** Units sold before a change, for the comparison to mean anything. */
const MIN_UNITS_BEFORE = 5;
/** A discount matters once this share of an item's units carried one. */
const DISCOUNT_SHARE_PCT = 30;
const MIN_DISCOUNT_UNITS = 5;
/** Below this margin an item is flagged even when it sells at a profit. */
const LOW_MARGIN_PCT = 15;
const MAX_CANDIDATES = 6;

// ── Action types ──────────────────────────────────────────────────────────

export type PricingActionType = "pricing" | "discount";

export interface PricingAction {
  actionId: "primary" | "secondary";
  type: PricingActionType;
  status?: "pending" | "completed";

  /** Used only by pricing actions. */
  suggestedPrice: number | null;

  /** Not supported by Pricing Opportunities. */
  offer: null;

  /**
   * Always null.
   *
   * A discount action opens the existing discount-management workflow.
   * The owner chooses an actually assigned discount to remove.
   * The AI must never create a discount amount or choose a discount ID.
   */
  discount: null;
}

// ── Weekly windows ────────────────────────────────────────────────────────

/**
 * The weekly windows, oldest first, each ending the day before the next
 * begins. The newest ends yesterday: today is still being sold and would read
 * as a slow week.
 */
export function pricingWeeks(today: string): DateWindow[] {
  const weeks: DateWindow[] = [];

  for (let i = PRICING_WEEKS - 1; i >= 0; i--) {
    const endDate = shiftIsoDate(today, -1 - 7 * i);

    weeks.push({
      startDate: shiftIsoDate(endDate, -6),
      endDate,
    });
  }

  return weeks;
}

// ── Reading the weekly report ─────────────────────────────────────────────

interface Sold {
  units: number;
  /** What customers paid, before tax. */
  sales: number;
  /** Units that carried a discount. */
  discountedUnits: number;
  discount: number;
  /** Units at each menu price. */
  byList: Map<number, number>;
  /** Units at each cost price. */
  byCost: Map<number, number>;
  /**
   * Sales minus cost, using the cost recorded on each sale.
   * Costs can change along with prices, so one cost for every week would
   * misstate one side of a change.
   */
  profit: number;
  /** A sale in this week had no cost price, so profit is incomplete. */
  costMissing: boolean;
}

interface ItemHistory {
  name: string;
  /** One entry per week, oldest first; units 0 when it did not sell. */
  weeks: Sold[];
  /** The cost most of its units were sold at. */
  cost: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

const emptySold = (): Sold => ({
  units: 0,
  sales: 0,
  discountedUnits: 0,
  discount: 0,
  byList: new Map(),
  byCost: new Map(),
  profit: 0,
  costMissing: false,
});

/** The key with the most units, e.g. the menu price most units sold at. */
function mostUnits(map: Map<number, number>): number | null {
  let best: number | null = null;
  let bestUnits = -1;

  for (const [key, units] of map) {
    if (units > bestUnits) {
      best = key;
      bestUnits = units;
    }
  }

  return best;
}

/**
 * "Coke (small · cherry) [small · cherry]" as "Coke (small · cherry)".
 *
 * The POS writes a variant's options twice, once in each kind of bracket;
 * the second copy adds nothing to a card title.
 */
export function tidyName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  const match = /^(.*?)\s*\((.+)\)\s*\[(.+)\]$/.exec(name);

  return match && normalizeName(match[2]) === normalizeName(match[3])
    ? `${match[1]} (${match[2]})`
    : name;
}

export function buildHistories(weeklyRows: SalesByItemRow[][]): ItemHistory[] {
  const items = new Map<string, ItemHistory>();

  // First pass: every item's menu prices, to recognise tax-inclusive rows,
  // and its usual cost, to recognise a mistyped one.
  const listsByItem = new Map<string, Map<number, number>>();
  const costsByItem = new Map<string, Map<number, number>>();

  for (const rows of weeklyRows) {
    for (const row of rows) {
      const units = num(row.count);

      if (units <= 0 || !row.itemName) continue;

      const key = normalizeName(row.itemName);
      const list = round2(num(row.price) + num(row.itemDiscount) / units);
      const lists = listsByItem.get(key) ?? new Map<number, number>();

      lists.set(list, (lists.get(list) ?? 0) + units);
      listsByItem.set(key, lists);

      const cost = num(row.costPrice);
      const costs = costsByItem.get(key) ?? new Map<number, number>();

      costs.set(cost, (costs.get(cost) ?? 0) + units);
      costsByItem.set(key, costs);
    }
  }

  const usualCost = (key: string) =>
    mostUnits(costsByItem.get(key) ?? new Map()) ?? 0;

  weeklyRows.forEach((rows, week) => {
    for (const row of rows) {
      const units = num(row.count);

      if (units <= 0 || !row.itemName) continue;

      const key = normalizeName(row.itemName);
      const discount = num(row.itemDiscount);
      let list = round2(num(row.price) + discount / units);

      // A tax-inclusive sale: what the customer paid per unit, tax and all,
      // is another of this item's menu prices. Count it at that price.
      const paid = round2(num(row.totalRevenue) / units);
      const known = listsByItem.get(key);

      if (discount === 0 && known && paid !== list) {
        for (const [other, otherUnits] of known) {
          if (
            other !== list &&
            Math.abs(other - paid) < 0.5 &&
            otherUnits > units
          ) {
            list = other;
            break;
          }
        }
      }

      const history = items.get(key) ?? {
        name: tidyName(row.itemName),
        weeks: weeklyRows.map(() => emptySold()),
        cost: 0,
      };

      const sold = history.weeks[week];
      const sales = num(row.totalRevenue) - num(row.totalTax);

      sold.units += units;
      sold.sales += sales;

      // The cost on the sale, unless it is far off the usual one.
      const usual = usualCost(key);
      const recorded = num(row.costPrice);

      const unitCost =
        recorded > 0 && (usual <= 0 || recorded <= usual * 3)
          ? recorded
          : usual;

      if (unitCost > 0) sold.profit += sales - unitCost * units;
      else sold.costMissing = true;

      sold.discount += discount;

      if (discount > 0) sold.discountedUnits += units;

      sold.byList.set(list, (sold.byList.get(list) ?? 0) + units);

      const cost = num(row.costPrice);

      sold.byCost.set(cost, (sold.byCost.get(cost) ?? 0) + units);
      items.set(key, history);
    }
  });

  for (const history of items.values()) {
    const costs = new Map<number, number>();

    for (const w of history.weeks) {
      for (const [cost, units] of w.byCost) {
        costs.set(cost, (costs.get(cost) ?? 0) + units);
      }
    }

    history.cost = mostUnits(costs) ?? 0;
  }

  return [...items.values()];
}

// ── Facts ─────────────────────────────────────────────────────────────────

export type PricingKind =
  | "price-change"
  | "just-changed"
  | "discount"
  | "below-cost"
  | "low-margin";

interface Base {
  ref: string;
  name: string;
  kind: PricingKind;
  cost: number;
  price: number;
  productId?: string | null;
  variantId?: string | null;
  optionValues?: string[];
}

export interface PriceChangeFacts extends Base {
  kind: "price-change";
  oldPrice: number;
  changedWeekOf: string;
  weeksBefore: number;
  weeksAfter: number;
  unitsPerWeekBefore: number;
  unitsPerWeekAfter: number;
  profitPerWeekBefore: number | null;
  profitPerWeekAfter: number | null;
  unitsChangePct: number | null;
  profitChangePct: number | null;
}

export interface JustChangedFacts extends Base {
  kind: "just-changed";
  oldPrice: number;
  unitsSince: number;
}

export interface DiscountFacts extends Base {
  kind: "discount";
  discountedSharePct: number;
  avgDiscount: number;
  profitPerUnitFull: number | null;
  profitPerUnitDiscounted: number | null;
  unitsPerWeekDiscounted: number | null;
  unitsPerWeekFull: number | null;
  unitsPerWeek: number;
}

export interface MarginFacts extends Base {
  kind: "below-cost" | "low-margin";
  marginPct: number;
  profitPerUnit: number;
  unitsPerWeek: number;
}

export type PricingCandidate =
  | PriceChangeFacts
  | JustChangedFacts
  | DiscountFacts
  | MarginFacts;

export interface PricingFacts {
  weeks: DateWindow[];
  itemsSold: number;
  candidates: PricingCandidate[];
}

function stableRef(name: string): string {
  let h = 0;

  for (const ch of normalizeName(name)) {
    h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  }

  return `i${h.toString(36).slice(0, 6)}`;
}

const perWeek = (units: number, weeks: number) =>
  weeks > 0 ? round1(units / weeks) : 0;

function pct(after: number, before: number): number | null {
  return before > 0 ? round1(((after - before) / before) * 100) : null;
}

/**
 * The latest price change still in force, with the weeks on each side.
 *
 * Weeks with no sales carry no price, so the change is found between the
 * weeks that sold, then measured over the calendar weeks between them.
 */
function findPriceChange(
  history: ItemHistory,
  weeks: DateWindow[],
): (Omit<PriceChangeFacts, keyof Base> & { price: number }) | null {
  const listed = history.weeks.map((w) => mostUnits(w.byList));

  const selling = listed
    .map((list, week) => ({ list, week }))
    .filter((w): w is { list: number; week: number } => w.list !== null);

  if (selling.length < 2) return null;

  const latest = selling[selling.length - 1].list;

  // Walk back through the weeks still at today's price.
  let i = selling.length - 1;

  while (i > 0 && selling[i - 1].list === latest) i--;

  if (i === 0) return null;

  const changeWeek = selling[i].week;
  const oldPrice = selling[i - 1].list;

  let j = i - 1;

  while (j > 0 && selling[j - 1].list === oldPrice) j--;

  const beforeStart = selling[j].week;

  const before = history.weeks.slice(beforeStart, changeWeek);
  const after = history.weeks.slice(changeWeek);

  const sum = (ws: Sold[], f: (w: Sold) => number) =>
    ws.reduce((s, w) => s + f(w), 0);

  const unitsBefore = sum(before, (w) => w.units);
  const unitsAfter = sum(after, (w) => w.units);

  const profit = (ws: Sold[]) =>
    ws.some((w) => w.costMissing) ? null : sum(ws, (w) => w.profit);

  const pb = profit(before);
  const pa = profit(after);

  const upwBefore = perWeek(unitsBefore, before.length);
  const upwAfter = perWeek(unitsAfter, after.length);

  const ppwBefore = pb === null ? null : Math.round(pb / before.length);
  const ppwAfter = pa === null ? null : Math.round(pa / after.length);

  return {
    price: latest,
    oldPrice,
    changedWeekOf: weeks[changeWeek].startDate,
    weeksBefore: before.length,
    weeksAfter: after.length,
    unitsPerWeekBefore: upwBefore,
    unitsPerWeekAfter: upwAfter,
    profitPerWeekBefore: ppwBefore,
    profitPerWeekAfter: ppwAfter,
    unitsChangePct: pct(upwAfter, upwBefore),
    profitChangePct:
      ppwBefore !== null && ppwAfter !== null && ppwBefore > 0
        ? pct(ppwAfter, ppwBefore)
        : null,
  };
}

function findMenuMatch(name: string, menu: MenuProduct[]) {
  const normalizedName = normalizeName(tidyName(name));
  const availableProducts = menu.filter((product) => product.isAvailable);

  // Exact parent-product match.
  const exactProduct = availableProducts.find(
    (product) => normalizeName(product.name) === normalizedName,
  );

  if (exactProduct) {
    return { product: exactProduct, variant: null };
  }

  // Extract the parent name and variant label.
  const match = /^(.*?)\s*[\[(](.+)[\])]$/.exec(normalizedName);

  if (!match) {
    return { product: null, variant: null };
  }

  const [, parentName, variantLabel] = match;

  const product = availableProducts.find(
    (item) => normalizeName(item.name) === normalizeName(parentName),
  );

  if (!product) {
    return { product: null, variant: null };
  }

  const normalizeOptions = (values: string[]) =>
    normalizeName(
      values
        .map((value) => value.trim())
        .filter(Boolean)
        .join(" "),
    );

  const variant = product.variants?.find((item) => {
    const optionValues = normalizeOptions(item.optionValues);
    const commaSeparated = normalizeName(item.optionValues.join(","));
    const dotSeparated = normalizeName(item.optionValues.join(" · "));

    return (
      optionValues === normalizeName(variantLabel) ||
      commaSeparated === normalizeName(variantLabel) ||
      dotSeparated === normalizeName(variantLabel)
    );
  });

  return { product, variant: variant ?? null };
}

export function buildPricingFacts(
  weeklyRows: SalesByItemRow[][],
  menu: MenuProduct[],
  weeks: DateWindow[],
): PricingFacts {
  const histories = buildHistories(weeklyRows);

  const changes: PricingCandidate[] = [];
  const watching: PricingCandidate[] = [];
  const discounts: PricingCandidate[] = [];
  const margins: PricingCandidate[] = [];

  const recent = Math.min(4, weeks.length);

  for (const h of histories) {
    const { product, variant } = findMenuMatch(h.name, menu);

    const totalUnits = h.weeks.reduce((s, w) => s + w.units, 0);
    const lastWeeks = h.weeks.slice(-recent);
    const recentUnits = lastWeeks.reduce((s, w) => s + w.units, 0);

    const lastList =
      [...h.weeks]
        .reverse()
        .map((w) => mostUnits(w.byList))
        .find((l) => l !== null) ?? 0;

    const base = {
      ref: stableRef(h.name),
      name: h.name,
      cost:
        variant && variant.costPrice > 0
          ? variant.costPrice
          : product?.costPrice && product.costPrice > 0
            ? product.costPrice
            : h.cost,
      price: variant && variant.price > 0 ? variant.price : lastList,
      productId: product?.id ?? null,
      variantId: variant?.id ?? null,
      optionValues: variant?.optionValues,
    };

    // ── A price change already in force ──
    const change = findPriceChange(h, weeks);

    if (change) {
      const beforeUnits = change.unitsPerWeekBefore * change.weeksBefore;

      if (
        change.weeksBefore >= MIN_WEEKS_EACH_SIDE &&
        change.weeksAfter >= MIN_WEEKS_EACH_SIDE &&
        beforeUnits >= MIN_UNITS_BEFORE
      ) {
        changes.push({ ...base, kind: "price-change", ...change });
      } else {
        watching.push({
          ...base,
          kind: "just-changed",
          price: change.price,
          oldPrice: change.oldPrice,
          unitsSince: Math.round(change.unitsPerWeekAfter * change.weeksAfter),
        });
      }
    }

    // ── A menu price changed since the last sale ──
    // Only for a product sold under its own name: a variant's price is not
    // the product's.
    if (
      !change &&
      product &&
      !variant &&
      base.price > 0 &&
      lastList > 0 &&
      Math.abs(base.price - lastList) >= 0.5
    ) {
      watching.push({
        ...base,
        kind: "just-changed",
        price: product.price,
        oldPrice: lastList,
        unitsSince: 0,
      });
    }

    // ── Discounts ──
    const discountedUnits = h.weeks.reduce((s, w) => s + w.discountedUnits, 0);

    if (
      totalUnits > 0 &&
      discountedUnits >= MIN_DISCOUNT_UNITS &&
      (discountedUnits / totalUnits) * 100 >= DISCOUNT_SHARE_PCT
    ) {
      const discount = h.weeks.reduce((s, w) => s + w.discount, 0);
      const avgDiscount = discount / discountedUnits;

      const withDiscount = h.weeks.filter(
        (w) => w.units > 0 && w.discountedUnits / w.units >= 0.5,
      );

      const without = h.weeks.filter(
        (w) => w.units > 0 && w.discountedUnits === 0,
      );

      discounts.push({
        ...base,
        kind: "discount",
        discountedSharePct: Math.round((discountedUnits / totalUnits) * 100),
        avgDiscount: Math.round(avgDiscount),
        profitPerUnitFull:
          base.cost > 0 ? Math.round(lastList - base.cost) : null,
        profitPerUnitDiscounted:
          base.cost > 0 ? Math.round(lastList - avgDiscount - base.cost) : null,
        unitsPerWeekDiscounted:
          withDiscount.length >= MIN_WEEKS_EACH_SIDE
            ? perWeek(
                withDiscount.reduce((s, w) => s + w.units, 0),
                withDiscount.length,
              )
            : null,
        unitsPerWeekFull:
          without.length >= MIN_WEEKS_EACH_SIDE
            ? perWeek(
                without.reduce((s, w) => s + w.units, 0),
                without.length,
              )
            : null,
        unitsPerWeek: perWeek(totalUnits, weeks.length),
      });
    }

    // ── Margin, at the price it sells at today ──
    const price =
      variant && variant.price > 0
        ? variant.price
        : product?.price && product.price > 0
          ? product.price
          : lastList;

    const cost = base.cost > 0 ? base.cost : h.cost;

    if (recentUnits > 0 && price > 0 && cost > 0) {
      const margin =
        product && !variant
          ? menuMarginPct({ ...product, price, costPrice: cost })
          : round1(((price - cost) / price) * 100);

      if (margin !== null && margin < LOW_MARGIN_PCT) {
        margins.push({
          ...base,
          kind: margin < 0 ? "below-cost" : "low-margin",
          price,
          cost,
          marginPct: margin,
          profitPerUnit: Math.round(price - cost),
          unitsPerWeek: perWeek(recentUnits, recent),
        });
      }
    }
  }

  // Worst first within each kind.
  const lostProfit = (c: PricingCandidate) =>
    c.kind === "price-change"
      ? -Math.abs((c.profitPerWeekAfter ?? 0) - (c.profitPerWeekBefore ?? 0))
      : 0;

  changes.sort((a, b) => lostProfit(a) - lostProfit(b));

  discounts.sort(
    (a, b) =>
      (b as DiscountFacts).discountedSharePct -
      (a as DiscountFacts).discountedSharePct,
  );

  margins.sort(
    (a, b) => (a as MarginFacts).marginPct - (b as MarginFacts).marginPct,
  );

  // One card per product, in order of what the owner most needs to hear.
  const productOf = (name: string) =>
    normalizeName(name.split(/[[(]/)[0] ?? name);

  const seen = new Set<string>();
  const candidates: PricingCandidate[] = [];

  for (const c of [
    ...changes,
    ...margins.filter((m) => m.kind === "below-cost"),
    ...discounts,
    ...margins.filter((m) => m.kind === "low-margin"),
    ...watching,
  ]) {
    if (candidates.length >= MAX_CANDIDATES) break;

    const product = productOf(c.name);

    if (seen.has(product)) continue;

    seen.add(product);
    candidates.push(c);
  }

  return {
    weeks,
    itemsSold: histories.length,
    candidates,
  };
}

// ── Briefing ──────────────────────────────────────────────────────────────

function describe(c: PricingCandidate, money: (v: number) => string): string {
  const costText = c.cost > 0 ? `cost ${money(c.cost)}` : "no cost price set";

  switch (c.kind) {
    case "price-change":
      return [
        `price changed ${money(c.oldPrice)} → ${money(c.price)} in the week of ${c.changedWeekOf}`,
        `sold ${c.unitsPerWeekBefore} a week over ${c.weeksBefore} weeks before, ${c.unitsPerWeekAfter} a week over ${c.weeksAfter} weeks after${c.unitsChangePct !== null ? ` (${c.unitsChangePct > 0 ? "+" : ""}${c.unitsChangePct}%)` : ""}`,
        c.profitPerWeekBefore !== null && c.profitPerWeekAfter !== null
          ? `profit ${money(c.profitPerWeekBefore)} a week before, ${money(c.profitPerWeekAfter)} after${c.profitChangePct !== null ? ` (${c.profitChangePct > 0 ? "+" : ""}${c.profitChangePct}%)` : ""}`
          : "profit unknown (no cost price)",
        costText,
      ].join(" · ");

    case "just-changed":
      return `menu price changed ${money(c.oldPrice)} → ${money(c.price)} recently; ${c.unitsSince} sold at the new price so far, too early to judge · ${costText}`;

    case "discount":
      return [
        `${c.discountedSharePct}% of units sold with a discount, averaging ${money(c.avgDiscount)} off a ${money(c.price)} menu price`,
        c.profitPerUnitFull !== null && c.profitPerUnitDiscounted !== null
          ? `profit per unit ${money(c.profitPerUnitFull)} at full price, ${money(c.profitPerUnitDiscounted)} discounted`
          : "profit unknown (no cost price)",
        c.unitsPerWeekDiscounted !== null && c.unitsPerWeekFull !== null
          ? `${c.unitsPerWeekDiscounted} a week in discounted weeks vs ${c.unitsPerWeekFull} in full-price weeks`
          : `${c.unitsPerWeek} sold a week; not enough full-price weeks to compare`,
        costText,
      ].join(" · ");

    case "below-cost":
    case "low-margin":
      return `price ${money(c.price)}, ${costText}, margin ${c.marginPct}% (${money(c.profitPerUnit)} a unit), ${c.unitsPerWeek} sold a week lately`;
  }
}

const KIND_WORDS: Record<PricingKind, string> = {
  "price-change": "price change to judge",
  "just-changed": "price change too new to judge",
  discount: "discount to review",
  "below-cost": "sells below cost",
  "low-margin": "very thin margin",
};

export function pricingBriefing(
  facts: PricingFacts,
  currencySymbol: string,
): string {
  const money = (value: number) => formatMoney(currencySymbol, value);
  const first = facts.weeks[0];
  const last = facts.weeks[facts.weeks.length - 1];

  return [
    `Weekly sales from ${first.startDate} to ${last.endDate} (${facts.weeks.length} weeks). Prices are menu prices before tax, in ${currencySymbol}; profit is what customers paid minus cost.`,
    `${facts.itemsSold} items sold in that time.`,
    "",
    "Items to write about (ref · item · why · facts):",
    ...facts.candidates.map(
      (c) =>
        `- ${c.ref} · ${c.name} · ${KIND_WORDS[c.kind]} · ${describe(c, money)}`,
    ),
  ].join("\n");
}

// ── Instructions and answer format ────────────────────────────────────────

export const PRICING_PROMPT = `You advise the owner of a small shop, café or restaurant in Nepal that uses the Rebuzz POS on prices and discounts. The app has worked out, from weekly sales, what happened after each price change, how each discount is used, and which items sell below cost or at a very thin margin.

Return at most 3 items, the ones where acting matters most first. Leave out an item when you have nothing useful to say about it.

For each item:
- ref: the item's ref exactly as given. Only refs from the list.
- icon: one emoji that fits the item.
- description: one short sentence explaining the problem or what the facts reveal, under 140 characters.
- solution: ONE clear, practical main recommendation, under 140 characters.
- tips: two or three small supporting tips, each under 100 characters.
- actions: an array containing one or two executable actions. Each action must use the structure below.

ACTION STRUCTURE:

Each action must contain:
- actionId: "primary" for the first action and "secondary" for the second action.
- type: "pricing" or "discount".
- suggestedPrice: a numeric price for a pricing action; otherwise null.
- offer: always null. Pricing Opportunities does not create offers.
- discount: always null. Discount actions do not contain discount amounts or IDs.

1. "pricing"
- This is a permanent menu price change.
- suggestedPrice must be a whole-number price.
- The suggested price must be different from the current price and greater than the item's cost price.
- offer and discount must both be null.

2. "discount"
- This action opens the existing discount management workflow.
- It allows the owner to review currently assigned product discounts and choose an existing discount to remove.
- Do not recommend or calculate a new discount amount.
- Do not provide a discount object, discount amount, or discount ID.
- discount must be null.
- suggestedPrice and offer must also be null.
- Only recommend this action for candidates with kind "discount".
- Do not recommend this action for variants.
- The owner must choose which currently assigned discount to remove. Historical sales discount amounts do not identify the currently assigned discount.

ACTION RULES:

- Return at least one executable action for every item.
- Return no more than two executable actions per item.
- If two actions are returned, the first must have actionId "primary" and the second "secondary".
- If only one action is returned, its actionId must be "primary".
- Do not repeat an action type within the same item.
- A pricing action and a discount action may be combined only when both independently support the recommendation.
- Removing an assigned discount does not create a new discount or reduce the menu price.
- Do not combine actions if doing so would undermine the main recommendation.
- The solution must describe the primary action.
- Tips are supporting improvements, NOT alternative executable actions.
- Do not put a discount or price change inside tips.
- Do not return an action for a price change that is too new to judge.

PRICING RULES:

- A price change: judge it by profit a week first, units second. If profit rose, recommend keeping the price. If profit fell, suggest going back or trying a price in between.
- Too new to judge: explain that it needs about two weeks of sales before a decision can be made. Leave this item out because there is no safe executable action yet.
- A discount: if discounted weeks do not sell clearly more, suggest reviewing or removing an existing assigned discount.
- Below cost or a thin margin: suggest a price that covers cost with a sensible margin, rounded to a price people are used to paying.
- Never suggest a price at or below cost.
- Make the solution consistent with the primary action.
- Never invent sales forecasts, percentages or figures that are not in the facts.

VARIANT RULES:

- Use only the price and cost supplied for the exact variant.
- Never use or infer the parent product's price or cost.
- Never recommend changing the parent product's price.
- A pricing action must target only the supplied variant.
- Do not recommend a discount action for a variant.
- If a suitable variant-level pricing action is not supported by the facts, leave the item out.

OTHER RULES:

- Use only the facts given.
- Plain words for a busy owner. No markdown. The only emoji goes in icon.
- Give exactly one main solution, not a list of alternative strategies.
- Every tip must support the main solution.
- Do not introduce another major strategy or unrelated action.`;

// ── Response schema ────────────────────────────────────────────────────────

export const PRICING_SCHEMA = {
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
                  enum: ["pricing", "discount"],
                },
                suggestedPrice: {
                  type: ["number", "null"],
                },
                offer: {
                  type: "null",
                },
                discount: {
                  type: "null",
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
        },
        required: ["ref", "icon", "description", "solution", "tips", "actions"],
      },
    },
  },
  required: ["items"],
} as const;

// ── Answer ────────────────────────────────────────────────────────────────

export interface PricingInsight {
  id: string;
  icon: string;
  name: string;
  kind: PricingKind;
  description: string;
  solution: string;
  tips: string[];
  actions: PricingAction[];
  breakEvenUnitsPct: number | null;
  facts: PricingCandidate;

  status?: "active" | "dismissed" | "applied";
}

/**
 * Units change that keeps profit the same when moving from `from` to `to`.
 *
 * Profit a unit is price minus cost, so the same profit needs
 * `(from − cost) ÷ (to − cost)` times the units.
 */
export function breakEvenUnitsPct(
  from: number,
  to: number,
  cost: number,
): number | null {
  if (cost <= 0 || from <= cost || to <= cost || from === to) {
    return null;
  }

  return round1(((from - cost) / (to - cost) - 1) * 100);
}

// ── Validation ────────────────────────────────────────────────────────────

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isFinitePositive(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

function parseSuggestedPrice(
  value: unknown,
  candidate: PricingCandidate,
): number | null {
  if (
    !isFinitePositive(value) ||
    !Number.isInteger(value) ||
    value <= candidate.cost ||
    value === candidate.price
  ) {
    return null;
  }

  return value;
}

function parseAction(
  value: unknown,
  expectedActionId: "primary" | "secondary",
  candidate: PricingCandidate,
): PricingAction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;

  if (raw.actionId !== expectedActionId) return null;

  if (raw.type !== "pricing" && raw.type !== "discount") {
    return null;
  }

  if (raw.type === "pricing") {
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
      type: "pricing",
      suggestedPrice,
      offer: null,
      discount: null,
    };
  }

  // A discount action is an instruction to open the existing
  // discount-management workflow. It does not set a discount amount.
  //
  // The owner chooses an actually assigned discount in the UI.
  // The model must not supply a discount object or ID.
  if (
    candidate.kind !== "discount" ||
    candidate.variantId ||
    raw.suggestedPrice !== null ||
    raw.offer !== null ||
    raw.discount !== null
  ) {
    return null;
  }

  return {
    actionId: expectedActionId,
    type: "discount",
    suggestedPrice: null,
    offer: null,
    discount: null,
  };
}

/**
 * Join the model's answer onto the app's trusted facts.
 *
 * The model only supplies a ref and recommendation. Product and variant IDs
 * remain sourced from the app's candidate facts.
 *
 * Invalid actions cause the whole suggestion to be dropped rather than
 * displaying a suggestion whose executable action cannot be trusted.
 */
export function parsePricing(
  value: unknown,
  facts: PricingFacts,
  idPrefix: string,
): PricingInsight[] {
  const list = (value as { items?: unknown } | null)?.items;

  if (!Array.isArray(list)) return [];

  const byRef = new Map(
    facts.candidates.map((candidate) => [candidate.ref, candidate]),
  );

  const seen = new Set<string>();
  const out: PricingInsight[] = [];

  for (const entry of list) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }

    const e = entry as Record<string, unknown>;
    const ref = typeof e.ref === "string" ? e.ref.trim() : "";
    const candidate = byRef.get(ref);

    if (!candidate || seen.has(ref)) continue;

    const description = textOr(e.description, 220);
    const solution = textOr(e.solution, 220);

    const tips = (Array.isArray(e.tips) ? e.tips : [])
      .map((tip) => textOr(tip, 180))
      .filter((tip): tip is string => Boolean(tip))
      .slice(0, MAX_ADVICE);

    if (!description || !solution || tips.length < 2) continue;

    const rawActions = Array.isArray(e.actions) ? e.actions : [];

    if (rawActions.length < 1 || rawActions.length > MAX_ACTIONS) {
      continue;
    }

    const actions: PricingAction[] = [];
    const seenActionTypes = new Set<PricingActionType>();

    let invalidActions = false;

    for (let index = 0; index < rawActions.length; index += 1) {
      const expectedActionId = index === 0 ? "primary" : "secondary";

      const parsedAction = parseAction(
        rawActions[index],
        expectedActionId,
        candidate,
      );

      if (!parsedAction || seenActionTypes.has(parsedAction.type)) {
        invalidActions = true;
        break;
      }

      seenActionTypes.add(parsedAction.type);
      actions.push(parsedAction);
    }

    if (invalidActions || actions.length === 0) continue;

    // A price change that is too new to judge has no executable action.
    if (candidate.kind === "just-changed") continue;

    // Discount recommendations are only valid for discount candidates.
    if (
      actions.some((action) => action.type === "discount") &&
      candidate.kind !== "discount"
    ) {
      continue;
    }

    // Variants cannot receive direct discount recommendations.
    if (
      candidate.variantId &&
      actions.some((action) => action.type === "discount")
    ) {
      continue;
    }

    // A combined pricing + discount recommendation is valid when the
    // permanent price change passes its normal price-versus-cost validation.
    //
    // Removing an assigned discount does not create a new discount or lower
    // the selling price, so there is no discount amount to validate here.
    const pricingAction = actions.find((action) => action.type === "pricing");

    const breakEven =
      pricingAction?.suggestedPrice !== null &&
      pricingAction?.suggestedPrice !== undefined
        ? breakEvenUnitsPct(
            candidate.price,
            pricingAction.suggestedPrice,
            candidate.cost,
          )
        : null;

    seen.add(ref);

    out.push({
      id: `${idPrefix}-${ref}`,
      icon: emojiOr(e.icon, "🏷️"),
      name: candidate.name,
      kind: candidate.kind,
      description,
      solution,
      tips,
      actions,
      breakEvenUnitsPct: breakEven,
      facts: candidate,
    });

    if (out.length >= MAX_ADVICE) break;
  }

  return out;
}

export type PricingResult = AiSectionResult<PricingInsight>;
