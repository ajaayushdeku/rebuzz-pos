/**
 * The AI's side of the "What's coming" forecast.
 *
 * The model receives this business's revenue history and product-demand
 * history, then predicts revenue and product demand for the next seven days.
 *
 * Revenue and product predictions are validated independently. An invalid
 * product prediction cannot invalidate a valid revenue forecast, and an
 * invalid revenue forecast cannot invalidate otherwise valid product
 * predictions.
 *
 * Pure functions only, so all of it can be tested without a session.
 */

import type { HolidayEvent } from "@/lib/holidayCalendar";
import {
  matters,
  pastHolidayEffect,
} from "@/lib/ai-insights/sections/festivalPrep";
import {
  formatMoney,
  shiftIsoDate,
  signed,
  textOr,
} from "@/lib/ai-insights/sections/shared";
import type { AiInsightsEnvelope } from "@/lib/ai-insights/contract";
import { nepalDateString } from "@/lib/nepalDate";
import {
  selectProductDemandCandidates,
  type ProductDemand,
  type ProductDemandWindows,
} from "@/lib/salesForecastProducts";
import {
  usualWeekFrom,
  type ConfidenceLevel,
  type ForecastDriver,
  type ForecastOk,
  type ProductForecast,
  type SalesHistory,
} from "@/lib/salesForecast";

/** Part of the cache key: bump when the prompt or the facts change. */
export const SALES_FORECAST_VERSION = "v5";

const DAILY_DAYS = 56;
const WEEKLY_WEEKS = 20;
const MAX_DRIVERS = 3;
const MAX_PRODUCT_FORECASTS = 15;
const IMPLAUSIBLE_MULTIPLE = 5;

/** Prevent obviously unreasonable product quantities. */
const MAX_PRODUCT_UNITS = 100_000;

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** The holiday a date falls in, if any. */
function holidayOn(iso: string, events: HolidayEvent[]) {
  return events.find((e) => matters(e) && e.start <= iso && e.end >= iso);
}

// ── Shared parsing helpers ────────────────────────────────────────────────

function parseResponseObject(value: unknown): Record<string, unknown> | null {
  let raw = value;

  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }

  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  return raw as Record<string, unknown>;
}

const nonNegativeAmount = (value: unknown): number | null =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= MAX_PRODUCT_UNITS
    ? Math.round(value)
    : null;

const DEMAND_LEVELS = ["High", "Medium", "Low"] as const;

const PRODUCT_TRENDS = [
  "Rising",
  "Stable",
  "Falling",
  "Insufficient data",
] as const;

// ── Briefing ──────────────────────────────────────────────────────────────

/**
 * Product sales snapshots are separate overlapping windows.
 * They must never be added together.
 */

function productDemandBriefing(windows: ProductDemandWindows): string {
  const candidates = selectProductDemandCandidates(
    windows,
    MAX_PRODUCT_FORECASTS,
  );

  if (candidates.length === 0) {
    return [
      "PRODUCT DEMAND:",
      "No products with recorded sales.",
      "Return an empty productForecasts array.",
    ].join("\n");
  }

  const byId = (items: ProductDemand[]) =>
    new Map(items.map((item) => [item.productId, item]));

  const days7 = byId(windows.days7);
  const days14 = byId(windows.days14);
  const days30 = byId(windows.days30);

  const snapshot = (product: ProductDemand | undefined) => {
    if (!product) return "unknown";

    const variants = product.variants
      .filter((variant) => variant.isAvailable)
      .map(
        (variant) =>
          `${variant.optionValues.join("/")} [${variant.variantId}]: ${variant.units}`,
      );

    return [
      `total=${product.units}`,
      `product-level=${product.productLevelUnits}`,
      `variants=${variants.length > 0 ? variants.join("; ") : "none matched"}`,
    ].join(", ");
  };

  const lines = [
    "PRODUCT DEMAND DATA:",
    `Candidates: ${candidates.length}.`,
    "All windows overlap; never add their units together.",
    "Compare daily rates: 7-day/7, 14-day/14, 30-day/30.",
    "Missing records mean unknown, not zero.",
    "Today's 7-day snapshot may contain a partial day.",
    "Only predict products with sufficient sales evidence.",
    "Use exact supplied product and available variant IDs.",
    "Variant predictions are included in parent product totals.",
    "Do not predict unavailable products or variants.",
    "Expected units represent customer demand, not restocking.",
    "",
  ];

  for (const product of candidates) {
    const availableVariants = product.variants
      .filter((variant) => variant.isAvailable)
      .map(
        (variant) => `${variant.optionValues.join("/")} [${variant.variantId}]`,
      );

    lines.push(
      `${product.productName} [${product.productId}]`,
      `7d: ${snapshot(days7.get(product.productId))}`,
      `14d: ${snapshot(days14.get(product.productId))}`,
      `30d: ${snapshot(days30.get(product.productId))}`,
      `Available variants: ${
        availableVariants.length > 0 ? availableVariants.join("; ") : "none"
      }`,
      "",
    );
  }

  return lines.join("\n");
}

export function salesForecastBriefing(
  today: string,
  history: SalesHistory,
  events: HolidayEvent[],
  symbol: string,
  productDemand?: ProductDemandWindows | null,
): string {
  const money = (v: number) => formatMoney(symbol, v);
  const { dayRevenue, dayBills, firstSale, samples, baselines } = history;

  const lines: string[] = [
    `Today is ${today} (${WEEKDAYS[weekdayOf(today)]}), in Nepal. Sales up to yesterday are complete; today's revenue history is not included.`,
    `Currency: ${symbol}`,
    `This business has sold on the POS since ${firstSale} (${history.daysOfHistory} days).`,
    "",
    "Days to forecast (tomorrow first). The usual figure is what that weekday sold on a normal day lately:",
    ...history.nextWeek.map((d) => {
      const h = holidayOn(d.date, events);
      return `- ${d.date} ${d.weekday} · usual ${money(d.baseline)}${
        h ? ` · HOLIDAY: ${h.label}` : ""
      }`;
    }),
    "",
    `Daily sales, last ${DAILY_DAYS} days, newest first. Days with no sales show ${money(0)}:`,
  ];

  for (let i = 1; i <= DAILY_DAYS; i++) {
    const iso = shiftIsoDate(today, -i);
    if (firstSale && iso < firstSale) break;

    const h = holidayOn(iso, events);

    lines.push(
      `- ${iso} ${WEEKDAYS[weekdayOf(iso)].slice(0, 3)}: ${money(dayRevenue(iso))} · ${dayBills(iso)} bills${
        h ? ` · holiday: ${h.label}` : ""
      }`,
    );
  }

  lines.push(
    "",
    "Usual day by weekday (the last 8 of each, holidays left out, best and worst day dropped):",
    ...WEEKDAYS.map(
      (day, i) =>
        `- ${day}: ${money(baselines[i])} (${samples[i].length} days measured)`,
    ),
  );

  // A longer view than the daily list, for seasonality and slow drifts.
  lines.push("", `Weekly totals, last ${WEEKLY_WEEKS} weeks, newest first:`);

  for (let w = 0; w < WEEKLY_WEEKS; w++) {
    const end = shiftIsoDate(today, -1 - 7 * w);
    const start = shiftIsoDate(end, -6);

    if (firstSale && end < firstSale) break;

    let total = 0;

    for (let d = 0; d < 7; d++) {
      total += dayRevenue(shiftIsoDate(start, d));
    }

    lines.push(`- ${start} to ${end}: ${money(total)}`);
  }

  const { pastHolidays, pct } = pastHolidayEffect(today, dayRevenue, events);

  lines.push(
    "",
    "Past holidays this year (sales per day on the holiday against the same weekday in the 4 weeks before):",
  );

  if (pastHolidays.length === 0) {
    lines.push("- None in this business's sales history yet.");
  } else {
    for (const h of [...pastHolidays].reverse().slice(0, 8)) {
      lines.push(
        `- ${h.label}, ${h.start}: ${money(h.revenue)} a day against usual ${money(h.usual)}${
          h.changePct !== null ? ` (${signed(Math.round(h.changePct))})` : ""
        }`,
      );
    }

    if (pct !== null) {
      lines.push(`- All of them together: ${signed(Math.round(pct))}`);
    }
  }

  // Product demand is optional. Revenue forecasting remains usable when
  // product data could not be fetched.
  if (productDemand) {
    lines.push("", productDemandBriefing(productDemand));
  }

  return lines.join("\n");
}

// ── Instructions and answer format ───────────────────────────────────────

export const SALES_FORECAST_PROMPT = `You forecast the next 7 days of sales for a small shop, café or restaurant in Nepal using its Rebuzz POS history. Analyze the supplied facts and make your own predictions.

Return:
- tomorrowForecast: expected total sales tomorrow, whole number, no currency symbol.
- weeklyProjection: expected total sales across all 7 forecast days, including tomorrow.
- confidence: "High", "Likely", "Moderate" or "Low", reflecting history length and consistency.
- drivers: 2–3 distinct reasons, ordered by impact. Each has:
  - kind: "weekday", "trend", "holiday" or "other".
  - label: plain finding under 40 characters, not a heading.
  - description: one sentence under 160 characters, citing the supporting figure and its meaning.
  - impact: signed whole-number percentage against the usual week. Trend and holiday impacts together must explain the weekly projection's difference from the usual week. Explanatory factors that did not change the forecast have impact 0.
- outlook: one sentence under 90 characters, no money figures, identifying days to plan for.
- productForecasts: predictions for the next 7 days. Each entry has:
  - productId and productName: exact supplied values.
  - expectedUnits: non-negative whole number of units customers are expected to buy.
  - demandLevel: "High", "Medium" or "Low", relative to other products.
  - trend: "Rising", "Stable", "Falling" or "Insufficient data", based on daily sales rates.
  - reason: one short evidence-based sentence.
  - variants: array of { variantId, expectedUnits } for available, matched variants with sufficient evidence.

Product rules:
- Use the supplied 7, 14 and 30-day snapshots together. These windows overlap: never add their totals.
- Compare daily rates (units divided by window days), not raw totals. Do not overreact to a potentially incomplete latest day.
- Missing records mean unknown, not zero.
- Use only supplied product and variant IDs. Exclude unavailable products and variants.
- Variant predictions are included in their parent's expectedUnits, not additional units.
- Predict only products and variants with sufficient historical evidence. Return [] when none qualify or product context is absent.
- Expected units mean customer demand, never restocking quantities.

Revenue rules:
- Start with each forecast day's usual weekday baseline. Adjust for recent trends and forecast-period holidays; explain every adjustment in drivers.
- Carry recent trends forward only partly because short runs often revert.
- Ignore isolated unusually high or low days; mention one only if needed to explain the forecast.
- Holiday adjustments must be supported by supplied past holiday evidence. Without measured evidence, do not adjust for holidays and give the holiday driver impact 0 if explaining its presence.
- Never invent weather, promotions, events or other facts.
- With limited or inconsistent history, use Moderate or Low confidence.
- Use plain language for a busy business owner. No markdown or emoji.`;

export const SALES_FORECAST_SCHEMA = {
  type: "object",
  properties: {
    tomorrowForecast: { type: "number" },
    weeklyProjection: { type: "number" },
    confidence: {
      type: "string",
      enum: ["High", "Likely", "Moderate", "Low"],
    },
    drivers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: ["weekday", "trend", "holiday", "other"],
          },
          label: { type: "string" },
          description: { type: "string" },
          impact: { type: "number" },
        },
        required: ["kind", "label", "description", "impact"],
      },
    },
    outlook: { type: "string" },
    productForecasts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          productId: { type: "string" },
          productName: { type: "string" },
          expectedUnits: { type: "number" },
          demandLevel: {
            type: "string",
            enum: ["High", "Medium", "Low"],
          },
          trend: {
            type: "string",
            enum: ["Rising", "Stable", "Falling", "Insufficient data"],
          },
          reason: { type: "string" },
          variants: {
            type: "array",
            items: {
              type: "object",
              properties: {
                variantId: { type: "string" },
                expectedUnits: { type: "number" },
              },
              required: ["variantId", "expectedUnits"],
            },
          },
        },
        required: [
          "productId",
          "productName",
          "expectedUnits",
          "demandLevel",
          "trend",
          "reason",
          "variants",
        ],
      },
    },
  },
  required: [
    "tomorrowForecast",
    "weeklyProjection",
    "confidence",
    "drivers",
    "outlook",
    "productForecasts",
  ],
} as const;

// ── Answer ───────────────────────────────────────────────────────────────

export interface AiForecast {
  tomorrowForecast: number;
  weeklyProjection: number;
  confidence: ConfidenceLevel;
  drivers: ForecastDriver[];
  outlook: string | null;
}

const CONFIDENCE: ConfidenceLevel[] = ["High", "Likely", "Moderate", "Low"];

const KINDS: ForecastDriver["kind"][] = [
  "weekday",
  "trend",
  "holiday",
  "other",
];

const amount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null;

/**
 * The model's revenue forecast, or null when it cannot be shown.
 *
 * Product predictions are deliberately not validated here. They have their
 * own parser so an invalid product entry cannot reject revenue.
 */
export function parseAiForecast(
  value: unknown,
  history: SalesHistory,
  today: string,
): AiForecast | null {
  const obj = parseResponseObject(value);
  if (!obj) return null;

  const tomorrowForecast = amount(obj.tomorrowForecast);
  const weeklyProjection = amount(obj.weeklyProjection);

  if (tomorrowForecast === null || weeklyProjection === null) {
    return null;
  }

  // The week contains tomorrow.
  if (weeklyProjection < tomorrowForecast) return null;

  // Far beyond anything this business has sold is a model that misread the
  // figures, not a forecast.
  let bestDay = 0;
  let bestWeek = 0;

  for (let w = 0; w < 20; w++) {
    let week = 0;

    for (let d = 1; d <= 7; d++) {
      const day = history.dayRevenue(shiftIsoDate(today, -(7 * w + d)));

      bestDay = Math.max(bestDay, day);
      week += day;
    }

    bestWeek = Math.max(bestWeek, week);
  }

  if (
    tomorrowForecast > IMPLAUSIBLE_MULTIPLE * Math.max(bestDay, 1) ||
    weeklyProjection > IMPLAUSIBLE_MULTIPLE * Math.max(bestWeek, 1)
  ) {
    return null;
  }

  const confidence = CONFIDENCE.find((c) => c === obj.confidence);

  if (!confidence) return null;

  const drivers: ForecastDriver[] = [];

  for (const entry of Array.isArray(obj.drivers) ? obj.drivers : []) {
    const d = (entry ?? {}) as Record<string, unknown>;

    const label = textOr(d.label, 60);
    const description = textOr(d.description, 220);

    if (!label || !description) continue;

    const impact =
      typeof d.impact === "number" && Number.isFinite(d.impact)
        ? Math.round(Math.max(-100, Math.min(500, d.impact)))
        : null;

    drivers.push({
      kind: KINDS.find((k) => k === d.kind) ?? "other",
      label,
      description,
      impact,
    });

    if (drivers.length >= MAX_DRIVERS) break;
  }

  return {
    tomorrowForecast,
    weeklyProjection,
    confidence,
    drivers,
    outlook: textOr(obj.outlook, 140),
  };
}

// ── Product prediction validation ─────────────────────────────────────────

/**
 * Validates product predictions against the actual products and variants
 * supplied to the model.
 *
 * Unknown product IDs, unavailable variants, duplicate IDs and unreasonable
 * quantities are discarded. One bad product does not invalidate the others.
 */
export function parseAiProductForecasts(
  value: unknown,
  productDemand: ProductDemandWindows | null | undefined,
): ProductForecast[] {
  if (!productDemand) return [];

  const obj = parseResponseObject(value);
  if (!obj || !Array.isArray(obj.productForecasts)) {
    return [];
  }

  const candidates = selectProductDemandCandidates(
    productDemand,
    MAX_PRODUCT_FORECASTS,
  );

  const candidatesById = new Map(
    candidates.map((product) => [product.productId, product]),
  );

  const result: ProductForecast[] = [];
  const seenProducts = new Set<string>();

  for (const entry of obj.productForecasts) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      continue;
    }

    const item = entry as Record<string, unknown>;

    const productId =
      typeof item.productId === "string" ? item.productId.trim() : "";

    if (!productId || seenProducts.has(productId)) {
      continue;
    }

    const candidate = candidatesById.get(productId);

    // The model cannot introduce products that were not supplied.
    if (!candidate) continue;

    const expectedUnits = nonNegativeAmount(item.expectedUnits);

    if (expectedUnits === null) continue;

    const demandLevel = DEMAND_LEVELS.find(
      (level) => level === item.demandLevel,
    );

    const trend = PRODUCT_TRENDS.find((value) => value === item.trend);

    const reason = textOr(item.reason, 220);

    if (!demandLevel || !trend || !reason) continue;

    // Only variants that exist in the supplied menu and are currently
    // available can be included in the response.
    const availableVariants = new Map(
      candidate.variants
        .filter((variant) => variant.isAvailable)
        .map((variant) => [variant.variantId, variant]),
    );

    const variants: ProductForecast["variants"] = [];
    const seenVariants = new Set<string>();
    let totalVariantUnits = 0;

    for (const variantEntry of Array.isArray(item.variants)
      ? item.variants
      : []) {
      if (
        typeof variantEntry !== "object" ||
        variantEntry === null ||
        Array.isArray(variantEntry)
      ) {
        continue;
      }

      const variant = variantEntry as Record<string, unknown>;

      const variantId =
        typeof variant.variantId === "string" ? variant.variantId.trim() : "";

      if (
        !variantId ||
        seenVariants.has(variantId) ||
        !availableVariants.has(variantId)
      ) {
        continue;
      }

      const matchedVariant = availableVariants.get(variantId);

      if (!matchedVariant) continue;

      const variantUnits = nonNegativeAmount(variant.expectedUnits);

      if (variantUnits === null) continue;

      // Variant units are part of the parent product total.
      if (variantUnits > expectedUnits) continue;

      variants.push({
        variantId,
        optionValues: [...matchedVariant.optionValues],
        expectedUnits: variantUnits,
      });

      totalVariantUnits += variantUnits;

      seenVariants.add(variantId);
    }

    // Variant predictions must not exceed the parent product forecast.
    // Keep the parent prediction but discard an inconsistent breakdown.
    if (totalVariantUnits > expectedUnits) {
      variants.length = 0;
    }

    result.push({
      productId: candidate.productId,
      // Use the canonical menu name rather than trusting the model's copy.
      productName: candidate.productName,
      expectedUnits,
      demandLevel,
      trend,
      reason,
      variants,
    });

    seenProducts.add(productId);

    if (result.length >= MAX_PRODUCT_FORECASTS) break;
  }

  return result;
}

// ── Choosing what the card shows ──────────────────────────────────────────

/**
 * The AI forecast when there is a usable one, new or saved; otherwise the
 * calculated one, marked with why.
 *
 * Revenue and product predictions are parsed separately. A valid product
 * forecast can survive an invalid revenue forecast, and vice versa.
 */
export function resolveForecast(
  calculated: ForecastOk,
  answer: AiInsightsEnvelope & { cached?: boolean },
  history: SalesHistory,
  today: string,
  productDemand?: ProductDemandWindows | null,
): ForecastOk {
  const { insights, model, generatedAt, stale, staleReason } = answer;

  const fallback = (
    aiError: string,
    productForecasts: ProductForecast[] = [],
  ): ForecastOk => ({
    ...calculated,
    aiError,
    ...(productForecasts.length > 0 ? { productForecasts } : {}),
  });

  const tomorrow = calculated.forecastFrom;
  const madeOn = nepalDateString(generatedAt) ?? today;

  const forecastFrom = stale ? shiftIsoDate(madeOn, 1) : tomorrow;

  // Reject an old saved answer whose forecast days have already passed or
  // whose first forecast day is outside the supported one-day stale window.
  if (forecastFrom > tomorrow || shiftIsoDate(forecastFrom, 6) < tomorrow) {
    return fallback(staleReason ?? "AI_UNAVAILABLE");
  }

  // Product predictions are independently validated.
  const productForecasts = parseAiProductForecasts(insights, productDemand);

  const ai = parseAiForecast(insights, history, today);

  // Even when revenue is rejected, independently valid product predictions
  // can still be returned.
  if (!ai) {
    return fallback(
      stale ? (staleReason ?? "AI_UNAVAILABLE") : "AI_MALFORMED_RESPONSE",
      productForecasts,
    );
  }

  const usualWeek = usualWeekFrom(history, forecastFrom);

  return {
    ...calculated,
    source: "ai",
    forecastFrom,
    tomorrowWeekday: usualWeek.weekday,
    tomorrowBaseline: usualWeek.dayBaseline,
    weeklyBaseline: usualWeek.weekBaseline,
    tomorrowForecast: ai.tomorrowForecast,
    weeklyProjection: ai.weeklyProjection,
    confidence: ai.confidence,
    drivers: ai.drivers,
    productForecasts,
    outlook: ai.outlook ?? undefined,
    model,
    generatedAt,
    stale: stale === true,
    staleReason,
  };
}
