/**
 * AI Menu Suggestions on the AI Insights page.
 *
 * What the POS can and cannot back up decides the shape of an idea:
 *
 * - It knows what sells, at what margin, and the whole menu with prices, costs
 *   and descriptions. So every idea must be built from items really on the
 *   menu, named exactly, and those names are checked here against the menu.
 * - It has no recipes (the composite-items feature is unused), so there is no
 *   ingredient list to show.
 * - A new item has no sales yet, so there is no honest "extra per week" to
 *   quote, and a model rating its own confidence measures nothing. Neither is
 *   asked for.
 *
 * The one number the model proposes is a price to try, and it is checked
 * against the real cost of the items a combo is made from.
 *
 * Pure functions only, so all of it can be tested without a session.
 */

import {
  formatMoney,
  SECTION_WINDOW_DAYS,
  emojiOr,
  menuMarginPct,
  normalizeName,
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
export const MENU_SUGGESTIONS_VERSION = "v2";

// ── Facts ─────────────────────────────────────────────────────────────────

export interface MenuLine {
  name: string;
  category: string | null;
  price: number;
  costPrice: number;
  marginPct: number | null;
  units: number;
  perWeek: number;
  description: string;
  variantNames: string[];
}

export interface MenuFacts {
  windows: SalesWindows;
  totalUnits: number;
  bestSellers: MenuLine[];
  /** The rest of the menu, best selling first. */
  menu: MenuLine[];
  /** Items on the menu not listed, when the menu is very long. */
  otherItems: number;
  categories: { name: string; units: number; sharePct: number }[];
}

/** Status of a menu suggestion */
export type MenuSuggestionStatus = "suggested" | "added" | "dismissed";

const BEST_SELLERS = 8;
/** Enough for the model to know the menu without the briefing ballooning. */
const MAX_MENU_LINES = 60;

export function buildMenuFacts(
  menu: MenuProduct[],
  current: SalesByItemRow[],
  windows: SalesWindows,
): MenuFacts {
  const now = salesByProduct(current, productMatcher(menu));
  const onMenu = menu.filter((p) => p.isAvailable && p.price > 0);

  const lines: MenuLine[] = onMenu
    .map((p) => {
      const units = now.get(p.id)?.units ?? 0;
      return {
        name: p.name,
        category: p.categoryName,
        price: p.price,
        costPrice: p.costPrice,
        marginPct: menuMarginPct(p),
        units,
        perWeek: perWeek(units),
        description: p.description,
        variantNames: p.variantNames,
      };
    })
    .sort((a, b) => b.units - a.units || a.name.localeCompare(b.name));

  const totalUnits = lines.reduce((sum, l) => sum + l.units, 0);
  const bestSellers = lines.filter((l) => l.units > 0).slice(0, BEST_SELLERS);
  const rest = lines.filter((l) => !bestSellers.includes(l));

  const byCategory = new Map<string, number>();
  for (const l of lines) {
    const name = l.category ?? "Uncategorised";
    byCategory.set(name, (byCategory.get(name) ?? 0) + l.units);
  }

  return {
    windows,
    totalUnits,
    bestSellers,
    menu: rest.slice(0, MAX_MENU_LINES),
    otherItems: Math.max(0, rest.length - MAX_MENU_LINES),
    categories: [...byCategory.entries()]
      .map(([name, units]) => ({
        name,
        units,
        sharePct:
          totalUnits > 0 ? Math.round((units / totalUnits) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.units - a.units),
  };
}

// ── Briefing ──────────────────────────────────────────────────────────────

export function menuBriefing(facts: MenuFacts, currencySymbol: string): string {
  const money = (value: number) => formatMoney(currencySymbol, value);
  const { current } = facts.windows;

  const describe = (l: MenuLine, withSales: boolean) => {
    const parts = [
      `${l.name}${l.category ? ` [${l.category}]` : ""}`,
      l.marginPct === null
        ? `price ${money(l.price)}, cost unknown`
        : `price ${money(l.price)}, cost ${money(l.costPrice)}, margin ${l.marginPct}%`,
    ];
    if (withSales) parts.push(`${whole(l.units)} sold, ${l.perWeek} a week`);
    if (l.variantNames.length > 0) {
      parts.push(`options: ${l.variantNames.slice(0, 6).join(", ")}`);
    }
    if (l.description) parts.push(`"${l.description.slice(0, 80)}"`);
    return `- ${parts.join(" · ")}`;
  };

  const lines = [
    `Window: last ${SECTION_WINDOW_DAYS} days, ${current.startDate} to ${current.endDate}.`,
    `Prices are menu prices before tax, in ${currencySymbol}. ${whole(facts.totalUnits)} units sold in the window.`,
    "",
    "Categories (units sold · share):",
    ...facts.categories.map(
      (c) => `- ${c.name}: ${whole(c.units)} · ${c.sharePct}%`,
    ),
    "",
    "Best sellers:",
    ...facts.bestSellers.map((l) => describe(l, true)),
    "",
    "Rest of the menu:",
    ...(facts.menu.length > 0
      ? facts.menu.map((l) => describe(l, l.units > 0))
      : ["- none"]),
  ];
  if (facts.otherItems > 0) {
    lines.push(`(${facts.otherItems} more menu items not listed.)`);
  }
  return lines.join("\n");
}

// ── Instructions and answer format ────────────────────────────────────────

export const MENU_SUGGESTIONS_PROMPT = `You help the owner of a small shop, café or restaurant in Nepal using Rebuzz POS identify worthwhile additions to their menu.

You receive:
- The current menu, including item names, categories, prices, costs and descriptions.
- Sales performance for the last 30 days.
- The menu's best sellers and other available items.

Generate 3 practical ideas that could help the business improve its menu or increase order value.

Each idea must be exactly one of these types:

1. "new-item"
A new dish or drink inspired by an existing popular menu item. It should be a realistic variation of something the business already offers.

2. "combo"
Two or more existing menu items offered together as one new product at a single suggested price. A combo must contain at least two distinct existing menu items.

3. "add-on"
A new, independently created add-on that customers could choose to purchase as an extra.
Add-ons are separate entities in the POS. They do not represent inventory items, do not share inventory stock, and do not need to reference or be attached to an existing product.
Suggest add-ons that make sense for the type of food or drinks on this menu and could give customers a useful optional extra. Do not assume that an ingredient or item is in stock.

For EVERY idea, return:

- icon: One relevant emoji.
- title: A concise, appealing name under 40 characters. Do not use a name that already exists on the menu.
- kind: "new-item", "combo" or "add-on".
- difficulty: "Easy", "Medium" or "Hard".
- problem: Explain the specific business opportunity or customer need. Use the available menu and sales facts where relevant. Do not invent customer feedback or purchasing behaviour.
- solution: Explain exactly what the business should introduce and why it is a sensible response to the problem. Keep it practical and understandable.
- builtFrom:
  - For "new-item": one or more existing menu item names, written exactly as they appear in the supplied menu.
  - For "combo": at least two distinct existing menu item names, written exactly as they appear in the supplied menu.
  - For "add-on": always return an empty array. Add-ons are independent and must not be represented as existing inventory or menu products.
- suggestedPrice: A positive whole-number selling price in the supplied currency.

Pricing rules:
- For a combo, suggestedPrice must be lower than the sum of the individual menu prices and higher than the combined costs when all source-item costs are known.
- For a new item or add-on, propose a realistic price based on the menu's price range and the type of suggestion.
- Never invent cost figures or claim a margin that cannot be established from the supplied facts.
- Do not return zero or negative prices.

Quality rules:
- Identify a meaningful opportunity rather than producing generic ideas.
- Do not suggest an item that already exists on the menu.
- Do not invent sales figures, customer feedback, costs, forecasts, revenue estimates or percentages.
- Do not claim that an item is popular unless the supplied sales data supports that statement.
- Do not invent recipes, ingredients, equipment or stock availability.
- Avoid repeating the same idea under different names.
- Prefer practical ideas that fit the business's existing menu and customer context.
- Aim for variety across the three idea types when the available facts support it. Never force an unsuitable idea just to include a particular type.

Use plain, concise language for a busy business owner. No markdown. Put the only emoji in the icon field.`;

export const MENU_SUGGESTIONS_SCHEMA = {
  type: "object",
  properties: {
    ideas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          icon: { type: "string" },
          title: { type: "string" },
          kind: {
            type: "string",
            enum: ["combo", "new-item", "add-on"],
          },
          difficulty: {
            type: "string",
            enum: ["Easy", "Medium", "Hard"],
          },
          problem: { type: "string" },
          solution: { type: "string" },
          builtFrom: {
            type: "array",
            items: { type: "string" },
          },
          suggestedPrice: { type: "number" },
        },
        required: [
          "icon",
          "title",
          "kind",
          "difficulty",
          "problem",
          "solution",
          "builtFrom",
          "suggestedPrice",
        ],
      },
    },
  },
  required: ["ideas"],
} as const;

// ── Answer ────────────────────────────────────────────────────────────────

export type Difficulty = "Easy" | "Medium" | "Hard";
export type MenuIdeaKind = "combo" | "new-item" | "add-on";

const DIFFICULTIES: readonly Difficulty[] = ["Easy", "Medium", "Hard"];
const KINDS: readonly MenuIdeaKind[] = ["combo", "new-item", "add-on"];

// export interface MenuSuggestion {
//   id: string;
//   icon: string;
//   title: string;
//   kind: MenuIdeaKind;
//   difficulty: Difficulty;
//   description: string;
//   builtFrom: { name: string; price: number }[];
//   suggestedPrice: number | null;
//   separatePrice: number | null;

//   // Persistent status returned by the AI backend.
//   status?: MenuSuggestionStatus;
//   addedProductId?: string;
//   addedAt?: string;
//   dismissedAt?: string;
// }

export interface MenuSuggestion {
  id: string;
  icon: string;
  title: string;
  kind: MenuIdeaKind;
  difficulty: Difficulty;

  // Problem → Solution
  problem: string;
  solution: string;

  // Existing menu products used to derive the suggestion.
  builtFrom: {
    name: string;
    price: number;
  }[];

  suggestedPrice: number | null;

  // Combo-specific information.
  separatePrice: number | null;

  // Persisted action status.
  status?: MenuSuggestionStatus;
  addedProductId?: string;
  addedAddonId?: string;
  addedAt?: string;
  dismissedAt?: string;
}

const MAX_IDEAS = 6;

/**
 * The model's ideas, kept only where they stand on the real menu.
 *
 * - Every `builtFrom` name must match a product on the menu; unknown names are
 *   removed, and an idea left with none is dropped — it would be an idea from
 *   nowhere.
 * - An idea named the same as something already on the menu is dropped.
 * - A combo's price is only shown when it covers what its items cost.
 * - For "Generate more", an idea named like one already shown (`shown`) is
 *   dropped, as is a second idea of the same name in one answer.
 */
// export function parseMenuSuggestions(
//   value: unknown,
//   menu: MenuProduct[],
//   idPrefix: string,
//   shown: string[] = [],
// ): MenuSuggestion[] {
//   const list = (value as { ideas?: unknown } | null)?.ideas;
//   if (!Array.isArray(list)) return [];

//   const onMenu = menu.filter((p) => p.isAvailable && p.price > 0);
//   const match = productMatcher(onMenu);
//   const existing = new Set(menu.map((p) => normalizeName(p.name)));
//   const seen = new Set(shown.map(normalizeName));
//   const out: MenuSuggestion[] = [];

//   for (const entry of list) {
//     const e = (entry ?? {}) as Record<string, unknown>;
//     const title = textOr(e.title, 60);
//     const description = textOr(e.description, 320);
//     const kind = KINDS.includes(e.kind as MenuIdeaKind)
//       ? (e.kind as MenuIdeaKind)
//       : null;
//     const difficulty = DIFFICULTIES.includes(e.difficulty as Difficulty)
//       ? (e.difficulty as Difficulty)
//       : null;
//     if (!title || !description || !kind || !difficulty) continue;
//     if (existing.has(normalizeName(title))) continue;
//     if (seen.has(normalizeName(title))) continue;

//     const products: MenuProduct[] = [];
//     for (const name of Array.isArray(e.builtFrom) ? e.builtFrom : []) {
//       if (typeof name !== "string") continue;
//       const product = match(name);
//       if (product && !products.includes(product)) products.push(product);
//     }
//     if (products.length === 0) continue;

//     const isCombo = kind === "combo" && products.length >= 2;
//     const separatePrice = isCombo
//       ? products.reduce((sum, p) => sum + p.price, 0)
//       : null;
//     const costsKnown = products.every((p) => p.costPrice > 0);
//     const combinedCost = products.reduce((sum, p) => sum + p.costPrice, 0);

//     const rawPrice =
//       typeof e.suggestedPrice === "number" && Number.isFinite(e.suggestedPrice)
//         ? Math.round(e.suggestedPrice)
//         : null;
//     const suggestedPrice =
//       rawPrice === null || rawPrice <= 0
//         ? null
//         : isCombo && costsKnown && rawPrice <= combinedCost
//           ? null
//           : rawPrice;

//     seen.add(normalizeName(title));
//     out.push({
//       id: `${idPrefix}-${out.length}`,
//       icon: emojiOr(e.icon, "✨"),
//       title,
//       kind,
//       difficulty,
//       description,
//       builtFrom: products.map((p) => ({ name: p.name, price: p.price })),
//       suggestedPrice,
//       separatePrice,
//     });
//     if (out.length >= MAX_IDEAS) break;
//   }
//   return out;
// }

export function parseMenuSuggestions(
  value: unknown,
  menu: MenuProduct[],
  idPrefix: string,
  shown: string[] = [],
): MenuSuggestion[] {
  const list = (value as { ideas?: unknown } | null)?.ideas;
  if (!Array.isArray(list)) return [];

  const onMenu = menu.filter((p) => p.isAvailable && p.price > 0);
  const match = productMatcher(onMenu);
  const existing = new Set(menu.map((p) => normalizeName(p.name)));
  const seen = new Set(shown.map(normalizeName));
  const out: MenuSuggestion[] = [];

  for (const entry of list) {
    const e = (entry ?? {}) as Record<string, unknown>;

    const title = textOr(e.title, 39);
    const problem = textOr(e.problem, 320);
    const solution = textOr(e.solution, 400);

    const kind = KINDS.includes(e.kind as MenuIdeaKind)
      ? (e.kind as MenuIdeaKind)
      : null;

    const difficulty = DIFFICULTIES.includes(e.difficulty as Difficulty)
      ? (e.difficulty as Difficulty)
      : null;

    if (!title || !problem || !solution || !kind || !difficulty) continue;

    const normalizedTitle = normalizeName(title);

    // Prevent duplicate suggestions within the same menu and generated batches.
    if (seen.has(normalizedTitle)) continue;

    // A product suggestion must not duplicate an existing menu product.
    // Add-ons are independent entities, so their names are checked separately.
    if (kind !== "add-on" && existing.has(normalizedTitle)) continue;

    const products: MenuProduct[] = [];

    // Add-ons are independent and must not reference menu/inventory products.
    if (kind !== "add-on") {
      for (const name of Array.isArray(e.builtFrom) ? e.builtFrom : []) {
        if (typeof name !== "string") continue;

        const product = match(name);

        if (product && !products.includes(product)) {
          products.push(product);
        }
      }

      // New items need at least one source product.
      if (kind === "new-item" && products.length < 1) continue;

      // Combos must contain at least two distinct source products.
      if (kind === "combo" && products.length < 2) continue;
    }

    const isCombo = kind === "combo";

    const separatePrice = isCombo
      ? products.reduce((sum, p) => sum + p.price, 0)
      : null;

    const costsKnown = isCombo && products.every((p) => p.costPrice > 0);

    const combinedCost = isCombo
      ? products.reduce((sum, p) => sum + p.costPrice, 0)
      : 0;

    const rawPrice =
      typeof e.suggestedPrice === "number" && Number.isFinite(e.suggestedPrice)
        ? Math.round(e.suggestedPrice)
        : null;

    if (rawPrice === null || rawPrice <= 0) continue;

    // A combo must be cheaper than buying its items separately.
    if (isCombo && separatePrice !== null && rawPrice >= separatePrice) {
      continue;
    }
    // When every source-item cost is known, the combo must cover those costs.
    if (isCombo && costsKnown && rawPrice <= combinedCost) continue;

    seen.add(normalizedTitle);

    out.push({
      id: `${idPrefix}-${out.length}`,
      icon: emojiOr(e.icon, "✨"),
      title,
      kind,
      difficulty,
      problem,
      solution,
      builtFrom: products.map((p) => ({
        name: p.name,
        price: p.price,
      })),
      suggestedPrice: rawPrice,
      separatePrice,
    });

    if (out.length >= MAX_IDEAS) break;
  }

  return out;
}

export type MenuSuggestionsResult = AiSectionResult<MenuSuggestion>;
