/**
 * Sales Recommendations on the AI Insights page.
 *
 * This file calculates trusted sales facts and validates structured
 * recommendations returned by the AI.
 *
 * The application owns all calculations, catalog matching, and metrics.
 * The AI provides analysis, recommendations, and proposed selling prices.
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
  type MenuProduct,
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
export const SALES_RECOMMENDATIONS_VERSION = "v6";

// ── Facts ─────────────────────────────────────────────────────────────────

export type CatalogMatchStatus =
  | "matched"
  | "unmatched"
  | "variant"
  | "ambiguous";

export interface ItemCatalogMatch {
  status: CatalogMatchStatus;
  productId: string | null;
  productName: string | null;
  currentPrice: number | null;
  costPrice: number | null;
}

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

  /** Verified match against the current POS catalog. */
  catalog: ItemCatalogMatch;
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

  /** All products sold in the current period, sorted by sales. */
  allItems: ItemFacts[];

  /** Selected products included in the AI briefing. */
  items: ItemFacts[];

  /** Sold in the previous window, not at all in this one. */
  stoppedSelling: StoppedSellingFacts[];

  /** Items sold this window that are not in `items`. */
  otherItems: number;
}

// ── Opportunity candidates ────────────────────────────────────────────────

export type OpportunityCategory =
  | "pricing"
  | "growth"
  | "promotion"
  | "inventory"
  | "menu"
  | "business";

export type OpportunityConfidence = "high" | "medium" | "low";

export type OpportunityPriority = "high" | "medium" | "low";

export interface OpportunityCandidate {
  /** Stable identity, independent of AI-generated wording or array position. */
  id: string;

  /** Identifies the underlying opportunity for deduplication. */
  key: string;

  detector: OpportunityCategory;

  /** Machine-readable reason why the detector identified this opportunity. */
  trigger: string;

  subject: {
    type: "item" | "category" | "business";
    name: string;
    productId: string | null;
  };

  /** Evidence calculated by the application, never invented by AI. */
  evidence: Record<string, number | string | boolean | null>;

  confidence: OpportunityConfidence;
  priority: OpportunityPriority;
}

export interface OpportunityDetector {
  detect(facts: SalesFacts): OpportunityCandidate[];
}

// ── Growth detector ──────────────────────────────────────────────────────

const GROWTH_MIN_CURRENT_UNITS = 5;
const GROWTH_MIN_PREVIOUS_UNITS = 3;
const GROWTH_MIN_UNIT_INCREASE_PCT = 20;
const GROWTH_MIN_SHARE_INCREASE_PP = 1;
const GROWTH_MAX_DISCOUNT_PCT = 2;

/**
 * Identifies products with verified profitability and meaningful
 * sales performance that may represent growth opportunities.
 *
 * All signals are calculated by the application.
 * Multiple signals for the same product are combined into one candidate.
 */
export const growthDetector: OpportunityDetector = {
  detect(facts) {
    const items = facts.allItems;

    if (items.length === 0) return [];

    // Only products with verified positive profitability are eligible.
    const eligible = items.filter(
      (item) =>
        item.units >= GROWTH_MIN_CURRENT_UNITS &&
        item.sales > 0 &&
        item.profit !== null &&
        item.profit > 0 &&
        item.marginPct !== null &&
        item.marginPct > 0,
    );

    if (eligible.length === 0) return [];

    // Identify the top 25% of products by current-period sales.
    const bestsellerCount =
      items.length >= 4 ? Math.ceil(items.length * 0.25) : 0;

    const bestsellerNames = new Set(
      items
        .slice(0, bestsellerCount)
        .map((item) => normalizeCatalogName(item.name)),
    );

    const candidates: OpportunityCandidate[] = [];

    for (const item of eligible) {
      const signals: string[] = [];

      // Signal 1: Meaningful unit growth compared with the previous period.
      const unitGrowthPct =
        item.previousUnits > 0
          ? round1(
              ((item.units - item.previousUnits) / item.previousUnits) * 100,
            )
          : null;

      if (
        item.previousUnits >= GROWTH_MIN_PREVIOUS_UNITS &&
        unitGrowthPct !== null &&
        unitGrowthPct >= GROWTH_MIN_UNIT_INCREASE_PCT
      ) {
        signals.push("growing_demand");
      }

      const isBestseller = bestsellerNames.has(normalizeCatalogName(item.name));

      // Signal 2: Strong sales performance without relying on discounts.
      // A bestseller contributes only ONE signal to avoid inflated confidence.
      if (isBestseller) {
        signals.push(
          item.discountPct <= GROWTH_MAX_DISCOUNT_PCT
            ? "strong_without_discounts"
            : "profitable_bestseller",
        );
      }

      // Signal 3: Increasing contribution to overall sales.
      const previousSharePct =
        facts.totals.previousSales > 0
          ? (item.previousSales / facts.totals.previousSales) * 100
          : null;

      const shareIncreasePp =
        previousSharePct !== null
          ? round1(item.sharePct - previousSharePct)
          : null;

      if (
        previousSharePct !== null &&
        item.previousSales > 0 &&
        shareIncreasePp !== null &&
        shareIncreasePp >= GROWTH_MIN_SHARE_INCREASE_PP
      ) {
        signals.push("increasing_sales_contribution");
      }

      // Do not create an opportunity without at least one qualifying signal.
      if (signals.length === 0) continue;

      // Group signals by independent evidence dimensions.
      // Sales strength and sales momentum should not be counted
      // as multiple independent signals within the same dimension.
      const hasSalesStrength = isBestseller;

      const hasMomentum =
        signals.includes("growing_demand") ||
        signals.includes("increasing_sales_contribution");

      const confidence: OpportunityConfidence =
        hasSalesStrength && hasMomentum ? "high" : "medium";

      // Priority will be calculated centrally after all detectors
      // have produced candidates. Avoid assigning urgency from
      // the number of signals detected here.
      const priority: OpportunityPriority = "medium";

      // Prefer the stable POS product ID; fall back to normalized name.
      const candidateKey = `growth:item:${
        item.catalog.productId ?? normalizeCatalogName(item.name)
      }`;

      candidates.push({
        id: candidateKey,
        key: candidateKey,
        detector: "growth",
        trigger: signals.join(", "),
        subject: {
          type: "item",
          name: item.name,
          productId: item.catalog.productId,
        },
        evidence: {
          units: item.units,
          previousUnits: item.previousUnits,
          unitGrowthPct,
          sales: item.sales,
          previousSales: item.previousSales,
          profit: item.profit,
          marginPct: item.marginPct,
          discountPct: item.discountPct,
          salesSharePct: item.sharePct,
          previousSalesSharePct:
            previousSharePct === null ? null : round1(previousSharePct),
          salesShareIncreasePp: shareIncreasePp,
          signalCount: signals.length,
          signals: signals.join(", "),
        },
        confidence,
        priority,
      });
    }

    // Highest-priority candidates first; use verified profit as a tie-breaker.
    const priorityRank = {
      high: 3,
      medium: 2,
      low: 1,
    };

    return candidates.sort(
      (a, b) =>
        priorityRank[b.priority] - priorityRank[a.priority] ||
        Number(b.evidence.profit ?? 0) - Number(a.evidence.profit ?? 0),
    );
  },
};

const PRICING_MIN_CURRENT_UNITS = 5;
const PRICING_LOW_MARGIN_PCT = 15;
const PRICING_HIGH_DISCOUNT_PCT = 30;
const PRICING_MIN_SALES_SHARE_PCT = 10;
const PRICING_MIN_MARGIN_GAP_PCT = 5;

export const pricingDetector: OpportunityDetector = {
  detect(facts) {
    const items = facts.allItems;

    // Only use products with enough activity and verified cost/profit data.
    const eligibleItems = items.filter(
      (item) =>
        item.units >= PRICING_MIN_CURRENT_UNITS &&
        item.sales > 0 &&
        item.profit !== null &&
        item.marginPct !== null,
    );

    if (eligibleItems.length === 0) return [];

    // Calculate a weighted margin benchmark from products with verified costs.
    const benchmarkSales = eligibleItems.reduce(
      (sum, item) => sum + item.sales,
      0,
    );

    const benchmarkProfit = eligibleItems.reduce(
      (sum, item) => sum + (item.profit ?? 0),
      0,
    );

    const portfolioMarginPct =
      benchmarkSales > 0
        ? round1((benchmarkProfit / benchmarkSales) * 100)
        : null;

    const candidates: OpportunityCandidate[] = [];

    for (const item of eligibleItems) {
      const signals: string[] = [];

      const marginPct = item.marginPct!;
      const profit = item.profit!;

      // Signal 1: Product generates sales but has a weak or negative margin.
      const hasLowMargin = marginPct < PRICING_LOW_MARGIN_PCT;

      if (hasLowMargin) {
        signals.push("low_margin");
      }

      // Signal 2: Some units are being sold below their recorded cost.
      const hasBelowCostSales = item.unitsBelowCost > 0;

      if (hasBelowCostSales) {
        signals.push("selling_below_cost");
      }

      // Signal 3: A substantial portion of the product's value is discounted.
      const hasHeavyDiscount =
        item.discount > 0 && item.discountPct >= PRICING_HIGH_DISCOUNT_PCT;

      if (hasHeavyDiscount) {
        signals.push("heavy_discounting");
      }

      // Signal 4: A significant sales contributor earns considerably
      // less margin than the verified-cost product portfolio.
      const marginGapPct =
        portfolioMarginPct === null
          ? null
          : round1(portfolioMarginPct - marginPct);

      const hasHighSalesLowMargin =
        item.sharePct >= PRICING_MIN_SALES_SHARE_PCT &&
        marginGapPct !== null &&
        marginGapPct >= PRICING_MIN_MARGIN_GAP_PCT;

      if (hasHighSalesLowMargin) {
        signals.push("high_sales_low_margin");
      }

      if (signals.length === 0) continue;

      // Confidence considers independent evidence dimensions rather
      // than simply counting overlapping signals.
      const hasProfitabilityRisk =
        hasLowMargin || hasBelowCostSales || hasHighSalesLowMargin;

      const hasDiscountPressure = hasHeavyDiscount;

      const confidence: OpportunityConfidence =
        hasProfitabilityRisk && hasDiscountPressure ? "high" : "medium";

      // Final urgency will be calculated centrally after detectors
      // have been combined.
      const priority: OpportunityPriority = "medium";

      const candidateKey = `pricing:item:${
        item.catalog.productId ?? normalizeCatalogName(item.name)
      }`;

      candidates.push({
        id: candidateKey,
        key: candidateKey,
        detector: "pricing",
        trigger: signals.join(", "),
        subject: {
          type: "item",
          name: item.name,
          productId: item.catalog.productId,
        },
        evidence: {
          units: item.units,
          sales: item.sales,
          profit,
          marginPct,
          discount: item.discount,
          discountPct: item.discountPct,
          unitsBelowCost: item.unitsBelowCost,
          salesSharePct: item.sharePct,
          portfolioMarginPct,
          marginGapPct,
          signalCount: signals.length,
          signals: signals.join(", "),
        },
        confidence,
        priority,
      });
    }

    // Sort by the severity of verified pricing problems.
    return candidates.sort((a, b) => {
      const aEvidence = a.evidence;
      const bEvidence = b.evidence;

      const aBelowCost = Number(aEvidence.unitsBelowCost ?? 0);
      const bBelowCost = Number(bEvidence.unitsBelowCost ?? 0);

      if (aBelowCost !== bBelowCost) {
        return bBelowCost - aBelowCost;
      }

      const aMargin = Number(aEvidence.marginPct ?? 0);
      const bMargin = Number(bEvidence.marginPct ?? 0);

      if (aMargin !== bMargin) {
        return aMargin - bMargin;
      }

      return Number(bEvidence.sales ?? 0) - Number(aEvidence.sales ?? 0);
    });
  },
};

const PROMOTION_MIN_PREVIOUS_UNITS = 5;
const PROMOTION_MIN_UNIT_DECLINE_PCT = 20;
const PROMOTION_MIN_MARGIN_PCT = 20;
const PROMOTION_MAX_EXISTING_DISCOUNT_PCT = 30;
const PROMOTION_MIN_SALES_DECLINE_PCT = 10;

export const promotionDetector: OpportunityDetector = {
  detect(facts) {
    const items = facts.allItems;
    const candidates: OpportunityCandidate[] = [];

    for (const item of items) {
      // A promotion should only be considered when there is enough
      // previous sales history to establish a meaningful baseline.
      if (
        item.previousUnits < PROMOTION_MIN_PREVIOUS_UNITS ||
        item.previousSales <= 0
      ) {
        continue;
      }

      // Do not recommend further promotions for products with
      // insufficient profitability or existing heavy discounts.
      if (
        item.profit === null ||
        item.marginPct === null ||
        item.marginPct < PROMOTION_MIN_MARGIN_PCT ||
        item.unitsBelowCost > 0 ||
        item.discountPct >= PROMOTION_MAX_EXISTING_DISCOUNT_PCT
      ) {
        continue;
      }

      const unitDeclinePct = round1(
        ((item.previousUnits - item.units) / item.previousUnits) * 100,
      );

      // A product must show a meaningful decline in units sold.
      // This also allows products with zero current sales to qualify.
      if (unitDeclinePct < PROMOTION_MIN_UNIT_DECLINE_PCT) {
        continue;
      }

      const salesDeclinePct =
        item.salesChangePct === null ? null : round1(-item.salesChangePct);

      const signals: string[] = [];

      if (item.units === 0) {
        signals.push("stopped_selling");
      } else {
        signals.push("declining_unit_demand");
      }

      if (
        salesDeclinePct !== null &&
        salesDeclinePct >= PROMOTION_MIN_SALES_DECLINE_PCT
      ) {
        signals.push("declining_sales");
      }

      // A healthy margin provides some room to consider a promotion,
      // but does not guarantee that a particular discount is profitable.
      signals.push("healthy_margin_buffer");

      const confidence: OpportunityConfidence =
        item.units === 0 ||
        (signals.includes("declining_sales") &&
          signals.includes("declining_unit_demand"))
          ? "high"
          : "medium";

      // The central opportunity engine will determine final priority.
      const priority: OpportunityPriority = "medium";

      const candidateKey = `promotion:item:${
        item.catalog.productId ?? normalizeCatalogName(item.name)
      }`;

      candidates.push({
        id: candidateKey,
        key: candidateKey,
        detector: "promotion",
        trigger: signals.join(", "),
        subject: {
          type: "item",
          name: item.name,
          productId: item.catalog.productId,
        },
        evidence: {
          units: item.units,
          previousUnits: item.previousUnits,
          unitDeclinePct,
          sales: item.sales,
          previousSales: item.previousSales,
          salesDeclinePct,
          profit: item.profit,
          marginPct: item.marginPct,
          discount: item.discount,
          discountPct: item.discountPct,
          unitsBelowCost: item.unitsBelowCost,
          salesSharePct: item.sharePct,
          signalCount: signals.length,
          signals: signals.join(", "),
        },
        confidence,
        priority,
      });
    }

    // Prioritize the largest unit declines, using margin as a
    // tie-breaker so more financially resilient products come first.
    return candidates.sort((a, b) => {
      const aDecline = Number(a.evidence.unitDeclinePct ?? 0);
      const bDecline = Number(b.evidence.unitDeclinePct ?? 0);

      if (aDecline !== bDecline) {
        return bDecline - aDecline;
      }

      return (
        Number(b.evidence.marginPct ?? 0) - Number(a.evidence.marginPct ?? 0)
      );
    });
  },
};

const MENU_MIN_PREVIOUS_UNITS = 5;
const MENU_MAX_WEAK_CURRENT_UNITS = 2;
const MENU_MIN_TOTAL_UNITS = 5;
const MENU_LOW_SALES_SHARE_PCT = 1;

export const menuDetector: OpportunityDetector = {
  detect(facts) {
    const candidates: OpportunityCandidate[] = [];

    // 1. Detect weak-selling and low-contribution products.
    for (const item of facts.allItems) {
      const signals: string[] = [];
      const totalUnits = item.units + item.previousUnits;

      if (totalUnits < MENU_MIN_TOTAL_UNITS) {
        continue;
      }

      const hasWeakSales =
        item.previousUnits >= MENU_MIN_PREVIOUS_UNITS &&
        item.units > 0 &&
        item.units <= MENU_MAX_WEAK_CURRENT_UNITS;

      if (hasWeakSales) {
        signals.push("weak_current_sales");
      }

      const hasLowSalesContribution =
        item.units > 0 && item.sharePct < MENU_LOW_SALES_SHARE_PCT;

      if (hasLowSalesContribution) {
        signals.push("low_sales_contribution");
      }

      if (signals.length === 0) {
        continue;
      }

      const confidence: OpportunityConfidence =
        hasWeakSales && hasLowSalesContribution ? "high" : "medium";

      const candidateKey = `menu:item:${
        item.catalog.productId ?? normalizeCatalogName(item.name)
      }`;

      candidates.push({
        id: candidateKey,
        key: candidateKey,
        detector: "menu",
        trigger: signals.join(", "),
        subject: {
          type: "item",
          name: item.name,
          productId: item.catalog.productId,
        },
        evidence: {
          units: item.units,
          previousUnits: item.previousUnits,
          totalUnits,
          sales: item.sales,
          previousSales: item.previousSales,
          salesSharePct: item.sharePct,
          signalCount: signals.length,
          signals: signals.join(", "),
        },
        confidence,
        priority: "medium",
      });
    }

    // 2. Detect products that stopped selling entirely.
    for (const item of facts.stoppedSelling) {
      if (item.previousUnits < MENU_MIN_PREVIOUS_UNITS) {
        continue;
      }

      const candidateKey = `menu:item:${normalizeCatalogName(item.name)}`;

      candidates.push({
        id: candidateKey,
        key: candidateKey,
        detector: "menu",
        trigger: "stopped_selling",
        subject: {
          type: "item",
          name: item.name,
          productId: null,
        },
        evidence: {
          units: 0,
          previousUnits: item.previousUnits,
          totalUnits: item.previousUnits,
          sales: 0,
          previousSales: item.previousSales,
          salesSharePct: 0,
          signalCount: 1,
          signals: "stopped_selling",
        },
        confidence: "medium",
        priority: "medium",
      });
    }

    // 3. Rank stopped-selling products first.
    const signalRank = (candidate: OpportunityCandidate) => {
      const signals = String(candidate.evidence.signals ?? "");

      if (signals.includes("stopped_selling")) return 0;
      if (signals.includes("weak_current_sales")) return 1;
      return 2;
    };

    return candidates.sort((a, b) => {
      const rankDifference = signalRank(a) - signalRank(b);

      if (rankDifference !== 0) {
        return rankDifference;
      }

      return (
        Number(a.evidence.salesSharePct ?? 0) -
        Number(b.evidence.salesSharePct ?? 0)
      );
    });
  },
};

const BUSINESS_MIN_SALES_DECLINE_PCT = 15;
const BUSINESS_LOW_MARGIN_PCT = 10;
const BUSINESS_MIN_CURRENT_SALES = 1;

export const businessPerformanceDetector: OpportunityDetector = {
  detect(facts) {
    const totals = facts.totals;
    const signals: string[] = [];

    // There must be actual current-period sales to evaluate
    // overall business performance.
    if (totals.sales < BUSINESS_MIN_CURRENT_SALES) {
      return [];
    }

    // Signal 1: Overall sales have declined meaningfully
    // compared with the previous period.
    const salesDeclinePct =
      totals.salesChangePct !== null ? round1(-totals.salesChangePct) : null;

    const hasSalesDecline =
      salesDeclinePct !== null &&
      salesDeclinePct >= BUSINESS_MIN_SALES_DECLINE_PCT;

    if (hasSalesDecline) {
      signals.push("business_sales_decline");
    }

    // Business profitability can only be evaluated reliably
    // when every sold product has verified cost information.
    const hasCompleteCostData = totals.itemsWithoutCost === 0;

    const businessMarginPct =
      hasCompleteCostData && totals.sales > 0
        ? round1((totals.profit / totals.sales) * 100)
        : null;

    // Signal 2: Overall profit margin is unusually weak.
    const hasLowBusinessMargin =
      businessMarginPct !== null &&
      businessMarginPct >= 0 &&
      businessMarginPct < BUSINESS_LOW_MARGIN_PCT;

    if (hasLowBusinessMargin) {
      signals.push("low_business_margin");
    }

    // Signal 3: The business is generating sales but has
    // zero or negative verified profit.
    const hasNegativeProfit = hasCompleteCostData && totals.profit <= 0;

    if (hasNegativeProfit) {
      signals.push("non_positive_business_profit");
    }

    if (signals.length === 0) {
      return [];
    }

    // Confidence is based on independent business-level evidence.
    const hasSalesPressure = hasSalesDecline;

    const hasProfitabilityPressure = hasLowBusinessMargin || hasNegativeProfit;

    const confidence: OpportunityConfidence =
      hasSalesPressure && hasProfitabilityPressure ? "high" : "medium";

    // Final priority will be determined by the central engine.
    const priority: OpportunityPriority = "medium";

    const candidateKey = "business:performance:overall";

    return [
      {
        id: candidateKey,
        key: candidateKey,
        detector: "business",
        trigger: signals.join(", "),
        subject: {
          type: "business",
          name: "Overall sales",
          productId: null,
        },
        evidence: {
          sales: totals.sales,
          previousSales: totals.previousSales,
          salesChangePct: totals.salesChangePct,
          salesDeclinePct,
          units: totals.units,
          profit: totals.profit,
          businessMarginPct,
          discount: totals.discount,
          itemsSold: totals.itemsSold,
          itemsWithoutCost: totals.itemsWithoutCost,
          hasCompleteCostData,
          signalCount: signals.length,
          signals: signals.join(", "),
        },
        confidence,
        priority,
      },
    ];
  },
};

// ── Central opportunity engine ────────────────────────────────────────────

const DEFAULT_OPPORTUNITY_LIMIT = 12;
const MAX_OPPORTUNITY_LIMIT = 30;

interface ScoredOpportunity {
  candidate: OpportunityCandidate;
  score: number;
}

export interface OpportunityEngineResult {
  /** All unique candidates, ranked by centrally calculated priority. */
  candidates: OpportunityCandidate[];

  /** Highest-ranked candidates selected for AI interpretation. */
  selected: OpportunityCandidate[];

  /** Number of unique candidates before applying the selection limit. */
  totalCandidates: number;
}

/**
 * Read a numeric evidence value safely.
 */
function evidenceNumber(
  candidate: OpportunityCandidate,
  key: string,
): number | null {
  const value = candidate.evidence[key];

  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Convert detector signals into a set for reliable matching.
 */
function getOpportunitySignals(candidate: OpportunityCandidate): Set<string> {
  const value = candidate.evidence.signals;

  const signals = typeof value === "string" ? value : candidate.trigger;

  return new Set(
    signals
      .split(",")
      .map((signal) => signal.trim())
      .filter(Boolean),
  );
}

/**
 * Calculate opportunity urgency centrally.
 *
 * Detectors identify opportunities and provide evidence.
 * This function decides how urgently the owner should review them.
 *
 * Scores are internal ranking values, not business metrics.
 */
function scoreOpportunity(candidate: OpportunityCandidate): number {
  const signals = getOpportunitySignals(candidate);

  let score = 0;

  if (candidate.detector === "pricing") {
    const marginPct = evidenceNumber(candidate, "marginPct");
    const unitsBelowCost = evidenceNumber(candidate, "unitsBelowCost") ?? 0;

    if (signals.has("selling_below_cost") || unitsBelowCost > 0) {
      score = Math.max(score, 100);
    }

    if (signals.has("low_margin")) {
      score = Math.max(score, marginPct !== null && marginPct <= 5 ? 90 : 65);
    }

    if (signals.has("high_sales_low_margin")) {
      score = Math.max(score, 75);
    }

    if (signals.has("heavy_discounting")) {
      score = Math.max(score, 55);
    }
  }

  if (candidate.detector === "growth") {
    if (signals.has("increasing_sales_contribution")) {
      score = Math.max(score, 55);
    }

    if (signals.has("growing_demand")) {
      score = Math.max(score, 50);
    }

    if (signals.has("strong_without_discounts")) {
      score = Math.max(score, 45);
    }

    if (signals.has("profitable_bestseller")) {
      score = Math.max(score, 40);
    }
  }

  if (candidate.detector === "promotion") {
    const declinePct = evidenceNumber(candidate, "unitDeclinePct") ?? 0;

    if (signals.has("stopped_selling")) {
      score = Math.max(score, 75);
    }

    if (declinePct >= 50) {
      score = Math.max(score, 80);
    } else if (declinePct >= 30) {
      score = Math.max(score, 65);
    } else if (declinePct >= 20) {
      score = Math.max(score, 50);
    }
  }

  if (candidate.detector === "menu") {
    if (signals.has("stopped_selling")) {
      score = Math.max(score, 65);
    }

    if (signals.has("weak_current_sales")) {
      score = Math.max(score, 55);
    }

    if (signals.has("low_sales_contribution")) {
      score = Math.max(score, 35);
    }
  }

  if (candidate.detector === "business") {
    const salesDeclinePct = evidenceNumber(candidate, "salesDeclinePct") ?? 0;

    if (signals.has("non_positive_business_profit")) {
      score = Math.max(score, 100);
    }

    if (signals.has("low_business_margin")) {
      score = Math.max(score, 75);
    }

    if (signals.has("business_sales_decline")) {
      score = Math.max(score, salesDeclinePct >= 30 ? 85 : 65);
    }
  }

  return score;
}

/**
 * Convert the internal score into a consistent priority.
 */
function getOpportunityPriority(score: number): OpportunityPriority {
  if (score >= 80) return "high";
  if (score >= 45) return "medium";

  return "low";
}

/**
 * Execute all registered opportunity detectors.
 *
 * Exact duplicate candidate keys are removed.
 * Different detector findings for the same product remain separate
 * because they may represent different business actions.
 */
export function runOpportunityEngine(
  facts: SalesFacts,
  options: {
    limit?: number;
    excludeCandidateIds?: string[];
  } = {},
): OpportunityEngineResult {
  const detectors: OpportunityDetector[] = [
    growthDetector,
    pricingDetector,
    promotionDetector,
    menuDetector,
    businessPerformanceDetector,
  ];

  const uniqueCandidates = new Map<string, OpportunityCandidate>();

  for (const detector of detectors) {
    const detected = detector.detect(facts);

    for (const candidate of detected) {
      const existing = uniqueCandidates.get(candidate.key);

      if (!existing) {
        uniqueCandidates.set(candidate.key, candidate);
        continue;
      }

      // In the unlikely event of a duplicate key, retain the
      // candidate with the stronger evidence-based confidence.
      const confidenceRank = {
        high: 3,
        medium: 2,
        low: 1,
      };

      if (
        confidenceRank[candidate.confidence] >
        confidenceRank[existing.confidence]
      ) {
        uniqueCandidates.set(candidate.key, candidate);
      }
    }
  }

  // Exclude opportunities already covered by previous batches.
  const excludedIds = new Set(options.excludeCandidateIds ?? []);

  const availableCandidates = [...uniqueCandidates.values()].filter(
    (candidate) => !excludedIds.has(candidate.id),
  );

  // Apply centrally calculated scores and priorities.
  const scored: ScoredOpportunity[] = availableCandidates.map((candidate) => {
    const score = scoreOpportunity(candidate);

    return {
      candidate: {
        ...candidate,
        priority: getOpportunityPriority(score),
      },
      score,
    };
  });

  // Highest priority and strongest evidence come first.
  scored.sort((a, b) => {
    const priorityRank = {
      high: 3,
      medium: 2,
      low: 1,
    };

    return (
      priorityRank[b.candidate.priority] - priorityRank[a.candidate.priority] ||
      b.score - a.score ||
      a.candidate.key.localeCompare(b.candidate.key)
    );
  });

  const candidates = scored.map((entry) => entry.candidate);

  const requestedLimit = options.limit ?? DEFAULT_OPPORTUNITY_LIMIT;

  const limit = Math.max(
    0,
    Math.min(
      MAX_OPPORTUNITY_LIMIT,
      Math.floor(
        Number.isFinite(requestedLimit)
          ? requestedLimit
          : DEFAULT_OPPORTUNITY_LIMIT,
      ),
    ),
  );

  return {
    candidates,
    selected: candidates.slice(0, limit),
    totalCandidates: candidates.length,
  };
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

// ── Catalog matching ──────────────────────────────────────────────────────

/**
 * Normalizes names for exact catalog matching.
 *
 * This intentionally does not use prefix or partial matching because
 * those matches are not safe enough for product price/cost updates.
 */
function normalizeCatalogName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function emptyCatalogMatch(status: CatalogMatchStatus): ItemCatalogMatch {
  return {
    status,
    productId: null,
    productName: null,
    currentPrice: null,
    costPrice: null,
  };
}

/**
 * Matches a sales item to the current POS catalog.
 *
 * Only an exact, unique, non-variant product match is eligible
 * for automatic price/cost actions.
 *
 * Variant products are deliberately excluded because the parent
 * product's price/cost may only be a fallback from its variants.
 */
function matchCatalogItem(
  itemName: string,
  menu: MenuProduct[],
): ItemCatalogMatch {
  const key = normalizeCatalogName(itemName);

  if (!key) {
    return emptyCatalogMatch("unmatched");
  }

  const matches = menu.filter(
    (product) => normalizeCatalogName(product.name) === key,
  );

  if (matches.length === 0) {
    return emptyCatalogMatch("unmatched");
  }

  // Duplicate product names are not safe for automatic updates.
  if (matches.length > 1) {
    return emptyCatalogMatch("ambiguous");
  }

  const product = matches[0];

  // fetchMenu() may expose a cheapest-variant fallback as the parent
  // price/cost. Never treat those values as editable parent values.
  if (product.variants && product.variants.length > 0) {
    return {
      status: "variant",
      productId: product.id,
      productName: product.name,
      currentPrice: null,
      costPrice: null,
    };
  }

  return {
    status: "matched",
    productId: product.id,
    productName: product.name,
    currentPrice:
      Number.isFinite(product.price) && product.price > 0
        ? product.price
        : null,
    costPrice:
      Number.isFinite(product.costPrice) && product.costPrice > 0
        ? product.costPrice
        : null,
  };
}

// ── Build facts ───────────────────────────────────────────────────────────

export function buildSalesFacts(
  current: SalesByItemRow[],
  previous: SalesByItemRow[],
  windows: SalesWindows,
  menu: MenuProduct[],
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

      const catalog = matchCatalogItem(item.name, menu);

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
        catalog,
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

    if (flagged(item)) {
      chosen.add(item);
    }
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
    allItems: all,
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
  opportunities: OpportunityCandidate[],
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
      ? `Profit ${money(totals.profit)} on items with a cost price. ${
          totals.itemsWithoutCost
        } item(s) have no cost price set, so their profit is unknown.`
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
    "Items (sales · units · margin · discount · change · catalog):",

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

      const catalog = item.catalog;

      if (catalog.status === "matched") {
        parts.push(
          `catalog match: ${catalog.productName}`,
          `product ID: ${catalog.productId}`,
          `current selling price: ${
            catalog.currentPrice === null
              ? "not set"
              : money(catalog.currentPrice)
          }`,
          `current cost price: ${
            catalog.costPrice === null ? "missing" : money(catalog.costPrice)
          }`,
        );
      } else if (catalog.status === "unmatched") {
        parts.push("catalog status: no matching POS product");
      } else if (catalog.status === "variant") {
        parts.push(
          `catalog status: variant product (${catalog.productName}); exact variant identification required`,
        );
      } else {
        parts.push(
          "catalog status: ambiguous product match; do not update automatically",
        );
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

  lines.push("", "Detected business opportunities:");

  if (opportunities.length === 0) {
    lines.push("- No actionable opportunities were detected.");
  } else {
    lines.push(
      ...opportunities.map((candidate) => {
        const evidence = Object.entries(candidate.evidence)
          .filter(([key]) => key !== "signals")
          .map(([key, value]) => `${key}: ${value ?? "unknown"}`)
          .join(" · ");

        return [
          `- Candidate ID: ${candidate.id}`,
          `  Category: ${candidate.detector}`,
          `  Subject: ${candidate.subject.type} — ${candidate.subject.name}`,
          `  Trigger: ${candidate.trigger}`,
          `  Confidence: ${candidate.confidence}`,
          `  Priority: ${candidate.priority}`,
          `  Evidence: ${evidence}`,
        ].join("\n");
      }),
    );
  }

  return lines.join("\n");
}

// ── Prompt ────────────────────────────────────────────────────────────────

export const SALES_RECOMMENDATIONS_PROMPT = `You are a practical business advisor for a small shop, café or restaurant in Nepal using Rebuzz POS.

You receive application-calculated sales facts, verified catalog information, and opportunities detected by the application.

Your task is to turn supported opportunities into clear, practical recommendations. Use only the supplied data and candidates. Generate 3–5 recommendations when justified; return fewer when evidence is insufficient.

For each recommendation, provide:

- candidateId: Exact ID of the supplied opportunity candidate.
- kind: "warning", "info", or "success" (use at most one success).
- subjectType: "item", "category", or "business".
- subjectName: Exact subject name from the briefing. Use "Overall sales" for business-level findings.
- analysisTitle: Short finding heading.
- analysisSummary: Concise explanation of the evidence and why it matters.
- recommendation:
  - type: "pricing", "inventory", "discount", "promotion", "visibility", "cost", or "product".
  - title and description: Clear, actionable guidance.
  - priority: Use the candidate's assigned priority ("high", "medium", or "low").
  - suggestedPrice: Include only for eligible pricing recommendations.
  - suggestedDiscount: Include only for item-specific discount recommendations. Use an object containing:
    - type: "percentage" or "fixed".
    - value: The proposed discount percentage or fixed amount.
  - offer: Include only for whole-order promotion recommendations. Use the appropriate offer configuration supported by the schema.
- solution:
  - title: Short action-plan heading.
  - steps: 2–5 practical steps.
  - expectedOutcome: Realistic intended improvement, not a guarantee.

Business guidance:

- Pricing: Suggest reviewing a product's regular selling price when supported by sales and cost evidence. Propose a price only when an exact, unambiguous catalog match has both current selling price and cost price. The proposed price must exceed cost. Consider sales and discount history. Never claim it is a market or optimal price. The owner must approve it.
- Inventory: Suggest replenishment only when demand evidence supports it. Stock levels are unavailable.
- Discount: Recommend a direct, item-specific discount when reducing the selling price of an identified item is a suitable way to address the detected opportunity. Examples include a percentage discount or a fixed amount off.
  - Use "discount" only for a discount applied to a specific item, not an entire customer order.
  - The subject must be an exact, identifiable item. Do not use this type for category-wide or business-wide discounts.
  - Include suggestedDiscount with the discount type ("percentage" or "fixed") and proposed value.
  - Clearly state the proposed discount in the recommendation title or description.
  - The discount is separate from the item's regular selling price. Do not use suggestedPrice for a discount.
  - Propose a discount value only when supported by the supplied data or when it is a reasonable, explicitly framed business recommendation. Never present a proposed value as an existing or verified discount.
  - Do not recommend discounts when profitability is weak, costs are unknown, or the available evidence suggests they could worsen losses.
  - Do not claim a discount has already been created or applied.
- Promotion: Recommend a whole-order offer when a broader promotional arrangement could address the detected opportunity. Examples include percentage or fixed-amount order discounts, buy-one-get-one offers, free-item offers, and multi-item deals.
  - Use "promotion" for offers configured through the Offer Creation Modal, rather than a direct discount on one specific item.
  - Include the offer configuration in the offer field when the recommendation contains a sufficiently supported offer suggestion.
  - Do not populate suggestedDiscount for promotion recommendations.
  - Do not assume a particular offer type is already configured or available.
  - Do not invent offer configuration details that are not supported by the supplied data or schema.
  - Do not claim an offer has already been created or applied. The owner must review and configure the offer.
- Visibility: Suggest featuring products with positive performance.
- Cost: Suggest entering missing cost prices or reviewing costs when profitability is unknown.
- Product: Suggest creating a catalog item when an appropriate match is missing. Never invent product details. Require exact variant identification before variant-level price or cost updates.

Recommendation field rules:

- Use suggestedPrice only for pricing recommendations.
- Use suggestedDiscount only for discount recommendations.
- Use offer only for promotion recommendations.
- Do not populate suggestedDiscount and offer together.
- Omit optional fields when they are not applicable or when the required information is insufficient.
- Keep the recommendation type consistent with the action being proposed:
  - Changing an item's regular selling price = "pricing".
  - Reducing the price of a specific item through a discount = "discount".
  - Creating a broader offer for the customer's order = "promotion".

Strict rules:

- Recommend only supplied candidates. Return at most one recommendation per candidate.
- Preserve candidate IDs, subjects, evidence, and assigned priorities.
- Do not invent figures, names, prices, costs, stock levels, causes, customer behaviour, or forecasts.
- Do not calculate or repeat numerical sales metrics; the application attaches verified metrics separately.
- Never claim low or unavailable stock.
- Never judge profitability or suggest a price when cost is missing.
- Never suggest prices for unmatched, ambiguous, or variant-level products.
- Do not recommend stocking up based only on one sales increase.
- Omit unsupported recommendations rather than making assumptions.
- Avoid repeating issues already covered by previously shown recommendations.
- Keep explanations concise, specific, and easy to understand.
- Use plain text without markdown or emojis.

Return only the structured response matching the supplied schema.`;

// ── Response schema ───────────────────────────────────────────────────────

export const SALES_RECOMMENDATIONS_SCHEMA = {
  type: "object",
  properties: {
    recommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          candidateId: {
            type: "string",
          },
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
                  "discount",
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
              suggestedPrice: {
                type: "number",
              },
              suggestedDiscount: {
                type: "object",
                properties: {
                  type: {
                    type: "string",
                    enum: ["percentage", "fixed"],
                  },
                  value: {
                    type: "number",
                  },
                },
                required: ["type", "value"],
              },
              offer: {
                type: "object",
                properties: {
                  type: {
                    type: "string",
                    enum: ["percentage", "fixed", "bogo", "free_item"],
                  },
                  value: {
                    type: "number",
                  },
                  buyQuantity: {
                    type: "integer",
                  },
                  getQuantity: {
                    type: "integer",
                  },
                },
                required: ["type"],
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
          "candidateId",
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
  | "discount"
  | "promotion"
  | "visibility"
  | "cost"
  | "product";

export interface SuggestedDiscount {
  type: "percentage" | "fixed";
  value: number;
}

export interface SuggestedOffer {
  type: "percentage" | "fixed" | "bogo" | "free_item";
  value?: number;
  buyQuantity?: number;
  getQuantity?: number;
}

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
  candidateId: string;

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

    suggestedPrice: number | null;
    suggestedDiscount: SuggestedDiscount | null;
    offer: SuggestedOffer | null;
  };

  /** Verified catalog match attached by the application. */
  catalog: ItemCatalogMatch | null;

  solution?: {
    title: string;
    steps: string[];
    expectedOutcome: string;
  } | null;

  /**
   * These values are attached by the backend from persisted owner decisions.
   * They must never be read from the AI response.
   */
  status?: "suggested" | "approved" | "disapproved" | "applied";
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
  "discount",
  "promotion",
  "visibility",
  "cost",
  "product",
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

  return facts.allItems.find((item) => normalizedKey(item.name) === key);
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

// ── Recommendation identity ───────────────────────────────────────────────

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

// ── Parse AI answer ───────────────────────────────────────────────────────

/**
 * Convert the structured model response into trusted application data.
 *
 * The AI supplies explanations and proposed actions.
 * The application validates the subject, attaches catalog information,
 * validates any proposed price, and attaches its own metrics.
 *
 * `shown` must contain stable recommendation keys generated by
 * recommendationKey(), not display descriptions or arbitrary text.
 */

function parseSuggestedDiscount(value: unknown): SuggestedDiscount | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const data = value as Record<string, unknown>;
  const type = data.type;
  const amount = data.value;

  if (
    (type !== "percentage" && type !== "fixed") ||
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return null;
  }

  if (type === "percentage" && amount > 100) {
    return null;
  }

  return { type, value: amount };
}

function parseSuggestedOffer(value: unknown): SuggestedOffer | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const data = value as Record<string, unknown>;
  const type = data.type;

  if (type === "percentage" || type === "fixed") {
    const amount = data.value;

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      (type === "percentage" && amount > 100)
    ) {
      return null;
    }

    return { type, value: amount };
  }

  if (type === "bogo") {
    const buyQuantity = data.buyQuantity;
    const getQuantity = data.getQuantity;

    if (
      typeof buyQuantity !== "number" ||
      !Number.isInteger(buyQuantity) ||
      buyQuantity <= 0 ||
      typeof getQuantity !== "number" ||
      !Number.isInteger(getQuantity) ||
      getQuantity <= 0
    ) {
      return null;
    }

    return {
      type,
      buyQuantity,
      getQuantity,
    };
  }

  if (type === "free_item") {
    return { type };
  }

  return null;
}

export function parseSalesRecommendations(
  value: unknown,
  idPrefix: string,
  facts: SalesFacts,
  candidates: OpportunityCandidate[],
  shown: string[] = [],
): SalesRecommendation[] {
  const list = (value as { recommendations?: unknown } | null)?.recommendations;

  if (!Array.isArray(list)) return [];

  const candidatesById = new Map<string, OpportunityCandidate>(
    candidates.map((candidate) => [candidate.id, candidate] as const),
  );

  const usedCandidateIds = new Set<string>();
  const seen = new Set(shown.map((value) => normalizedKey(value)));
  const out: SalesRecommendation[] = [];

  for (const rawEntry of list) {
    if (!rawEntry || typeof rawEntry !== "object") continue;

    const entry = rawEntry as Record<string, unknown>;
    const candidateId = cleanText(entry.candidateId, 200);

    if (!candidateId) continue;

    const candidate = candidatesById.get(candidateId);

    // Reject candidates that were not selected by the application.
    if (!candidate) continue;

    // Only one recommendation is allowed per candidate.
    if (usedCandidateIds.has(candidateId)) continue;

    const kind = entry.kind;
    const subjectType = entry.subjectType;
    const subjectName = cleanText(entry.subjectName, 150);

    if (!KINDS.includes(kind as RecommendationKind)) continue;

    if (
      !SUBJECT_TYPES.includes(subjectType as SalesRecommendationSubjectType)
    ) {
      continue;
    }

    if (!subjectName) continue;

    // The AI cannot change the candidate's subject.
    if (
      candidate.subject.type !== subjectType ||
      normalizedKey(candidate.subject.name) !== normalizedKey(subjectName)
    ) {
      continue;
    }

    // Use the application's canonical subject name.
    const validatedSubjectName = candidate.subject.name;

    const analysisTitle = cleanText(entry.analysisTitle, MAX_TITLE_CHARS);
    const analysisSummary = cleanText(entry.analysisSummary, MAX_SUMMARY_CHARS);

    const recommendation = entry.recommendation;

    if (!recommendation || typeof recommendation !== "object") continue;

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

    if (
      !RECOMMENDATION_TYPES.includes(
        recommendationType as SalesRecommendationType,
      )
    ) {
      continue;
    }

    const solution = entry.solution;

    if (!solution || typeof solution !== "object") continue;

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

    if (!Array.isArray(rawSteps)) continue;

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

    const metrics = getVerifiedMetrics(
      facts,
      validSubjectType,
      validatedSubjectName,
    );

    // Reject unknown or mismatched products and categories.
    if (!metrics) continue;

    const duplicateKey = recommendationKey(
      validSubjectType,
      validatedSubjectName,
      validRecommendationType,
      analysisTitle,
    );

    if (seen.has(duplicateKey)) continue;

    // Only item recommendations can carry catalog information.
    const itemFacts =
      validSubjectType === "item"
        ? findItemFacts(facts, validatedSubjectName)
        : undefined;

    const catalog = itemFacts?.catalog ?? null;

    // The AI may suggest a price, but cannot supply catalog values.
    let suggestedPrice: number | null = null;

    if (validRecommendationType === "pricing") {
      const canSuggestPrice =
        catalog?.status === "matched" &&
        catalog.currentPrice !== null &&
        catalog.costPrice !== null;

      const proposed = recommendationData.suggestedPrice;

      if (
        canSuggestPrice &&
        typeof proposed === "number" &&
        Number.isFinite(proposed) &&
        proposed > 0 &&
        proposed > catalog.costPrice!
      ) {
        suggestedPrice = proposed;
      }
    }

    // Validate an item-specific discount suggestion.
    let suggestedDiscount: SuggestedDiscount | null = null;

    if (validRecommendationType === "discount") {
      const hasVerifiedProfitability =
        validSubjectType === "item" &&
        catalog?.status === "matched" &&
        catalog.currentPrice !== null &&
        catalog.costPrice !== null &&
        catalog.currentPrice > catalog.costPrice &&
        itemFacts?.unitsBelowCost === 0;

      if (!hasVerifiedProfitability) continue;

      suggestedDiscount = parseSuggestedDiscount(
        recommendationData.suggestedDiscount,
      );

      // A discount recommendation without a valid discount cannot
      // drive the product-discount action.
      if (!suggestedDiscount) continue;

      // A fixed discount must be smaller than the current product price.
      if (
        suggestedDiscount.type === "fixed" &&
        suggestedDiscount.value >= catalog.currentPrice!
      ) {
        continue;
      }
    }

    // Preserve a valid whole-order offer suggestion for promotions.
    // The owner will configure the actual offer in the offer builder.
    const offer =
      validRecommendationType === "promotion"
        ? parseSuggestedOffer(recommendationData.offer)
        : null;

    seen.add(duplicateKey);

    out.push({
      id: `${idPrefix}-${out.length}`,
      candidateId,

      kind: kind as RecommendationKind,

      subject: {
        type: validSubjectType,
        name: validatedSubjectName,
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
        priority: candidate.priority,
        suggestedPrice,
        suggestedDiscount,
        offer,
      },

      catalog,

      // The backend must redact this field from client responses
      // until the owner approves the item.
      solution: {
        title: solutionTitle,
        steps,
        expectedOutcome,
      },
    });

    usedCandidateIds.add(candidateId);

    if (out.length >= MAX_RECOMMENDATIONS) break;
  }

  console.log(
    "[Sales Recommendations] System instruction length:",
    SALES_RECOMMENDATIONS_PROMPT.length,
  );

  return out;
}

// ── What the page receives ────────────────────────────────────────────────

export type SalesRecommendationsResult = AiSectionResult<SalesRecommendation>;
