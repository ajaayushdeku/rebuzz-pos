import type {
  Draft,
  PeriodDescriptor,
} from "@/lib/ai-insights/periodData.server";
import {
  alreadyShownBriefing,
  currencySymbol,
  fetchCustomerHistory,
  fetchCustomers,
  fetchDailyProductSales,
  fetchEmployees,
  fetchMenu,
  fetchReportBills,
  fetchSalesRows,
  fetchSalesRowsByWindow,
  fetchTopItemsDailySales,
} from "@/lib/ai-insights/sections/posData.server";
import {
  HOUR_PLAYBOOK_PROMPT,
  HOUR_PLAYBOOK_SCHEMA,
  HOUR_PLAYBOOK_VERSION,
  buildHourFacts,
  hourBriefing,
  parseHourPlaybook,
} from "@/lib/ai-insights/sections/hourPlaybook";
import {
  RETENTION_PROMPT,
  RETENTION_SCHEMA,
  RETENTION_VERSION,
  buildRetentionFacts,
  parseRetention,
  retentionBriefing,
  retentionWindow,
  usualOrderFrom,
  type CustomerBill,
  type RetentionFeedbackPreferences,
} from "@/lib/ai-insights/sections/retention";
import {
  STAFFING_PROMPT,
  STAFFING_SCHEMA,
  STAFFING_VERSION,
  buildStaffingFacts,
  parseStaffing,
  staffingBriefing,
  type StaffBill,
} from "@/lib/ai-insights/sections/staffing";
import {
  MENU_SUGGESTIONS_PROMPT,
  MENU_SUGGESTIONS_SCHEMA,
  MENU_SUGGESTIONS_VERSION,
  buildMenuFacts,
  menuBriefing,
  parseMenuSuggestions,
} from "@/lib/ai-insights/sections/menuSuggestions";
import {
  SALES_RECOMMENDATIONS_PROMPT,
  SALES_RECOMMENDATIONS_SCHEMA,
  SALES_RECOMMENDATIONS_VERSION,
  buildSalesFacts,
  runOpportunityEngine,
  parseSalesRecommendations,
  salesBriefing,
} from "@/lib/ai-insights/sections/salesRecommendations";
import {
  SLOW_ITEMS_PROMPT,
  SLOW_ITEMS_SCHEMA,
  SLOW_ITEMS_VERSION,
  buildSlowItemsFacts,
  parseSlowItems,
  slowItemsBriefing,
} from "@/lib/ai-insights/sections/slowItems";
import {
  PRICING_PROMPT,
  PRICING_SCHEMA,
  PRICING_VERSION,
  buildPricingFacts,
  parsePricing,
  pricingBriefing,
} from "@/lib/ai-insights/sections/pricing";
import {
  TOP_ITEMS_PROMPT,
  TOP_ITEMS_SCHEMA,
  TOP_ITEMS_VERSION,
  TOP_ITEMS_WEIGHTS,
  TOP_ITEMS_BATCH_SIZE,
  TOP_ITEMS_MAX_ITEMS,
  TOP_ITEMS_MAX_BATCHES,
  rankTopItems,
  getTopItemsBatch,
  buildTopItemsAnalytics,
  topItemsBriefing,
  parseTopItems,
} from "@/lib/ai-insights/sections/topItems";
import {
  buildNoSalesItems,
  NO_SALES_ITEMS_VERSION,
  NO_SALES_ITEMS_PROMPT,
  NO_SALES_ITEMS_SCHEMA,
  noSalesItemsBriefing,
  parseNoSalesItems,
} from "./noSalesItems";
import type {
  DateWindow,
  SalesWindows,
} from "@/lib/ai-insights/sections/shared";
import { customerRetentionFeedbackApiUrl } from "@/lib/ai-insights/posAiApi.server";

/**
 * How each section turns a period into something the model can answer.
 *
 * One builder per section, all with the same signature, so the route that drives
 * them knows nothing about any of them: it resolves the period, picks the
 * builder, and hands the result to `generateSection`. Adding a section is an
 * entry in `BUILDERS`.
 *
 * What a builder does *not* do is decide whether to generate. That belongs to the
 * route, which has already asked whether an answer is stored — and when one is,
 * none of this runs and no POS report is fetched at all. Under the old day-scoped
 * flow those reports were read on every visit; pricing alone read thirteen.
 *
 * The existing section code is reused exactly as it is. `buildPricingFacts`,
 * `pricingBriefing` and `parsePricing` are the same functions the day-scoped
 * route calls; only the windows they are given have changed, from "the last 30
 * days" to the period's own.
 */

export interface BuilderContext {
  token: string;
  period: PeriodDescriptor;
  /** The period, and the one before it — the baseline every section compares to. */
  windows: SalesWindows;
  /** The period cut up for sections that read a timeline: weeks, or months. */
  slices: DateWindow[];
  /** Cards already on screen, when a further batch is being asked for. */
  exclude: string[];
  /**
   * Opportunity candidates already covered by stored Sales Recommendations.
   * Used only by the Sales Recommendations builder.
   */
  excludeCandidateIds?: string[];
  /**
   * Which batch is being asked for — 0 for the first answer.
   *
   * Only the sections that append batches use it, and they use it in their card
   * ids: the store drops an appended card whose id it has already seen, so a
   * prefix that stayed the same would make every further batch vanish.
   */
  batch: number;
}

/** A section ready to be generated. */
export interface BuiltSection {
  promptVersion: string;
  systemInstruction: string;
  responseSchema: object;
  briefing: string;
  /** The figures behind the answer, stored so it stays explicable later. */
  basis: Record<string, unknown>;
  /** Anything the UI reads beside the cards — the windows described, mainly. */
  extra?: Record<string, unknown> | null;
  analytics?: Record<string, unknown> | null;
  /**
   * The join: the model's answer becomes the cards the UI reads.
   *
   * This is where each section's own `parse*` runs. It has to happen here, while
   * the facts are in hand: the model answers against anonymised references, and
   * the item names, prices and numbers come from the data — so the answer alone
   * cannot be stored and read back later.
   */
  resolve: (answer: unknown, draft: Draft) => unknown[];
}

/**
 * Nothing to analyse.
 *
 * Returned instead of a briefing when the period holds no sales. Stored as a fact
 * so the page can say so and never ask again, and no provider is called — with no
 * figures, a model can only invent.
 */
export interface EmptySection {
  empty: true;
  reason: string;
  /**
   * The section's real prompt version, even though no prompt was used.
   *
   * It is part of the stored key. Recording "no sales" under some other version
   * would leave the next `ensure` — which asks under the real one — finding
   * nothing and generating anyway, which is the one thing this is meant to stop.
   */
  promptVersion: string;
  basis?: Record<string, unknown>;
}

export type SectionBuilder = (
  context: BuilderContext,
) => Promise<BuiltSection | EmptySection>;

export const isEmptySection = (
  built: BuiltSection | EmptySection,
): built is EmptySection => "empty" in built;

export async function fetchRetentionFeedbackPreferences(
  token: string,
): Promise<RetentionFeedbackPreferences | null> {
  try {
    const url = customerRetentionFeedbackApiUrl("/preferences");
    if (!url) {
      return null;
    }

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      console.warn(
        "[Retention Feedback] Failed to fetch preferences:",
        res.status,
      );
      return null;
    }

    const data = await res.json();

    return {
      approvedExamples: Array.isArray(data?.approvedExamples)
        ? data.approvedExamples
        : [],

      disapprovedExamples: Array.isArray(data?.disapprovedExamples)
        ? data.disapprovedExamples
        : [],

      preferredStyles: Array.isArray(data?.preferredStyles)
        ? data.preferredStyles
        : [],

      avoidStyles: Array.isArray(data?.avoidStyles) ? data.avoidStyles : [],

      totalFeedback: {
        approved: Math.max(0, Number(data?.totalFeedback?.approved) || 0),
        disapproved: Math.max(0, Number(data?.totalFeedback?.disapproved) || 0),
        total: Math.max(0, Number(data?.totalFeedback?.total) || 0),
      },
    };
  } catch (error) {
    console.warn("[Retention Feedback] Could not load preferences:", error);
    return null;
  }
}

/**
 * Pricing Opportunities.
 *
 * Reads the period slice by slice — weeks within a month, months within a
 * quarter or year — because the whole point is a timeline: what happened after a
 * price moved, how much of an item sold discounted, what sells below cost. The
 * report carries no dates on its rows, only one row per price an item sold at, so
 * asking it per slice is what turns those rows into a history.
 */
const pricing: SectionBuilder = async ({ token, period, windows, slices }) => {
  const [weekly, menu] = await Promise.all([
    fetchSalesRowsByWindow(token, slices),
    fetchMenu(token),
  ]);

  const facts = buildPricingFacts(weekly, menu, slices);

  if (facts.itemsSold === 0) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: PRICING_VERSION,
      basis: {
        itemsSold: 0,
        slices: slices.length,
        from: period.from,
        to: period.to,
      },
    };
  }

  if (facts.candidates.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: PRICING_VERSION,
      basis: {
        itemsSold: facts.itemsSold,
        candidates: 0,
        slices: slices.length,
        from: period.from,
        to: period.to,
      },
    };
  }

  return {
    promptVersion: PRICING_VERSION,
    systemInstruction: PRICING_PROMPT,
    responseSchema: PRICING_SCHEMA,
    briefing: pricingBriefing(facts, await currencySymbol()),
    basis: {
      itemsSold: facts.itemsSold,
      candidates: facts.candidates.length,
      slices: slices.length,
      from: period.from,
      to: period.to,
    },
    // The same `windows` shape the day-scoped route returned, so the cards render
    // unchanged — it is the period's own window now rather than a rolling month.
    extra: { windows },
    /**
     * Ids are prefixed with the period rather than a timestamp.
     *
     * The old prefix was the generation time, which changed on every answer. A
     * stored insight is read many times, and the page keys dismissals on these
     * ids — so they have to be the same ones tomorrow.
     */
    resolve: (answer) => parsePricing(answer, facts, `pricing-${period.id}`),
  };
};

/**
 * Slow Movers.
 *
 * Needs both windows: an item is slow *compared with* what it did before. The
 * comparison is the period against the period before it — September against
 * August — rather than against a rolling month, which is the whole reason the
 * service hands both windows over.
 */
const slowItems: SectionBuilder = async ({ token, period, windows }) => {
  const [menu, current, previous] = await Promise.all([
    fetchMenu(token),
    fetchSalesRows(token, windows.current),
    fetchSalesRows(token, windows.previous),
  ]);

  const facts = buildSlowItemsFacts(menu, current, previous, windows);

  // Nothing sold in either window: every item would read as slow, which says
  // nothing about the menu.
  const soldBefore = previous.some((row) => (row.count ?? 0) > 0);
  if (facts.totalUnits === 0 && !soldBefore) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: SLOW_ITEMS_VERSION,
      basis: { totalUnits: 0, from: period.from, to: period.to },
    };
  }
  if (facts.candidates.length === 0) {
    // Sales happened and nothing stood out. Worth storing as its own answer: the
    // page can say so, and it is not the same as having no data.
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: SLOW_ITEMS_VERSION,
      basis: {
        totalUnits: facts.totalUnits,
        candidates: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  return {
    promptVersion: SLOW_ITEMS_VERSION,
    systemInstruction: SLOW_ITEMS_PROMPT,
    responseSchema: SLOW_ITEMS_SCHEMA,
    briefing: slowItemsBriefing(facts, await currencySymbol()),
    basis: {
      totalUnits: facts.totalUnits,
      candidates: facts.candidates.length,
      from: period.from,
      to: period.to,
    },
    extra: { windows },
    resolve: (answer) =>
      parseSlowItems(answer, facts.candidates, `slow-${period.id}`),
  };
};

const noSalesItems: SectionBuilder = async ({ token, period }) => {
  const periodWindow: DateWindow = {
    startDate: period.from,
    endDate: period.to,
  };

  const [menu, salesRows] = await Promise.all([
    fetchMenu(token),
    fetchSalesRows(token, periodWindow),
  ]);

  const facts = buildNoSalesItems(menu, salesRows, periodWindow);

  if (facts.items.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: NO_SALES_ITEMS_VERSION,
      basis: {
        candidates: facts.totalCandidates,
        unknownCreationDates: facts.unknownCreationDates,
        from: period.from,
        to: period.to,
      },
    };
  }

  return {
    promptVersion: NO_SALES_ITEMS_VERSION,
    systemInstruction: NO_SALES_ITEMS_PROMPT,
    responseSchema: NO_SALES_ITEMS_SCHEMA,
    briefing: noSalesItemsBriefing(facts, await currencySymbol()),
    basis: {
      candidates: facts.totalCandidates,
      noSalesItems: facts.items.length,
      unknownCreationDates: facts.unknownCreationDates,
      from: period.from,
      to: period.to,
    },
    extra: {
      period: facts.period,
    },
    resolve: (answer) =>
      parseNoSalesItems(
        answer,
        facts.items,
        `no-sales-${period.id}`,
        facts.bundleCandidates.map((item) => item.productId),
      ),
  };
};

/**
 * Menu Ideas.
 *
 * Only the period itself: an idea for a new dish follows from what sold well,
 * not from what sold less than last month.
 *
 * Offers further batches, which is why the id prefix carries the batch number —
 * the store de-duplicates appended cards by id, so a prefix that did not change
 * would make every new batch look like a repeat and be dropped.
 */
const menuSuggestions: SectionBuilder = async ({
  token,
  period,
  windows,
  exclude,
  batch,
}) => {
  const [menu, current] = await Promise.all([
    fetchMenu(token),
    fetchSalesRows(token, windows.current),
  ]);

  const facts = buildMenuFacts(menu, current, windows);

  if (facts.bestSellers.length === 0) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: MENU_SUGGESTIONS_VERSION,
      basis: { bestSellers: 0, from: period.from, to: period.to },
    };
  }

  return {
    promptVersion: MENU_SUGGESTIONS_VERSION,
    systemInstruction: MENU_SUGGESTIONS_PROMPT,
    responseSchema: MENU_SUGGESTIONS_SCHEMA,
    briefing:
      menuBriefing(facts, await currencySymbol()) +
      // What is already on screen, so a further batch is new rather than the
      // same ideas worded differently.
      alreadyShownBriefing(exclude.length ? { exclude } : null),
    basis: {
      bestSellers: facts.bestSellers.length,
      from: period.from,
      to: period.to,
    },
    extra: { windows },
    // resolve: (answer) =>
    //   parseMenuSuggestions(
    //     answer,
    //     menu,
    //     batch > 0 ? `menu-${period.id}-b${batch}` : `menu-${period.id}`,
    //     exclude,
    //   ),
    resolve: (answer, draft) =>
      parseMenuSuggestions(
        answer,
        menu,
        batch > 0
          ? `menu-${period.id}-b${batch}`
          : `menu-${period.id}-${draft.generatedAt}`,
        exclude,
      ),
  };
};

/**
 * Sales Recommendations.
 *
 * Both windows, for the same reason as Slow Movers: a recommendation rests on
 * what changed. Also offers further batches.
 */

const salesRecommendations: SectionBuilder = async ({
  token,
  period,
  windows,
  exclude,
  excludeCandidateIds = [],
  batch,
}) => {
  const [current, previous, menu, currency] = await Promise.all([
    fetchSalesRows(token, windows.current),
    fetchSalesRows(token, windows.previous),
    fetchMenu(token),
    currencySymbol(),
  ]);

  // Step 1: Calculate trusted sales facts.
  const facts = buildSalesFacts(current, previous, windows, menu);

  if (facts.totals.units === 0) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: SALES_RECOMMENDATIONS_VERSION,
      basis: { units: 0, from: period.from, to: period.to },
    };
  }

  // Step 2: Detect, score, rank, and select opportunities.
  const opportunityResult = runOpportunityEngine(facts, {
    excludeCandidateIds,
  });

  if (opportunityResult.selected.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: SALES_RECOMMENDATIONS_VERSION,
      basis: {
        units: facts.totals.units,
        sales: facts.totals.sales,
        totalCandidates: opportunityResult.totalCandidates,
        selectedCandidates: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  // Step 3: Prepare the briefing with selected opportunities.
  const briefing = salesBriefing(facts, currency, opportunityResult.selected);

  const excludedBriefing = alreadyShownBriefing(
    exclude.length ? { exclude } : null,
  );

  console.log("[Sales Recommendations] Opportunity engine:", {
    totalCandidates: opportunityResult.totalCandidates,
    selectedCandidates: opportunityResult.selected.length,
    candidatesByDetector: opportunityResult.selected.reduce(
      (counts, candidate) => {
        counts[candidate.detector] = (counts[candidate.detector] ?? 0) + 1;
        return counts;
      },
      {} as Record<string, number>,
    ),
  });

  console.log("[Sales Recommendations] Request size:", {
    systemInstruction: SALES_RECOMMENDATIONS_PROMPT.length,
    briefing: briefing.length,
    excludedBriefing: excludedBriefing.length,
    totalCharacters:
      SALES_RECOMMENDATIONS_PROMPT.length +
      briefing.length +
      excludedBriefing.length,
    excludedCount: exclude.length,
    schemaCharacters: JSON.stringify(SALES_RECOMMENDATIONS_SCHEMA).length,
  });

  return {
    promptVersion: SALES_RECOMMENDATIONS_VERSION,
    systemInstruction: SALES_RECOMMENDATIONS_PROMPT,
    responseSchema: SALES_RECOMMENDATIONS_SCHEMA,
    briefing: briefing + excludedBriefing,
    basis: {
      units: facts.totals.units,
      sales: facts.totals.sales,
      totalCandidates: opportunityResult.totalCandidates,
      selectedCandidates: opportunityResult.selected.length,
      from: period.from,
      to: period.to,
    },
    extra: {
      windows,
      noMore:
        opportunityResult.selected.length >= opportunityResult.totalCandidates,
    },
    resolve: (answer) =>
      parseSalesRecommendations(
        answer,
        batch > 0 ? `sales-${period.id}-b${batch}` : `sales-${period.id}`,
        facts,
        opportunityResult.selected,
        exclude,
      ),
  };
};

/**
 * Customer Retention.
 *
 * The only section that needs history from *before* the period: "last seen 60
 * days ago" cannot be answered from September alone. So the bills are read over
 * retention's own lookback ending on the period's last day, and the period's end
 * is the date everything is measured from — on a September card, "45 days since
 * their last visit" means 45 days before 30 September, not before today.
 */
const retention: SectionBuilder = async ({ token, period, windows }) => {
  // The reference date, and the end of the lookback. Not today: a historical
  // period's figures must not drift as the calendar moves on.
  const asOf = period.to;

  const [customers, bills] = await Promise.all([
    fetchCustomers(token),
    fetchReportBills<CustomerBill>(token, retentionWindow(asOf)),
  ]);

  if (!bills.some((b) => b.customerId)) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: RETENTION_VERSION,
      basis: {
        bills: bills.length,
        named: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  const candidates = buildRetentionFacts(asOf, customers, bills);
  if (candidates.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: RETENTION_VERSION,
      basis: {
        customers: customers.length,
        candidates: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  // What each flagged customer usually orders: one small request each, only for
  // the handful that will appear on the page.
  const [histories, feedbackPreferences] = await Promise.all([
    Promise.all(
      candidates.map((c) => fetchCustomerHistory(token, c.customerId)),
    ),
    fetchRetentionFeedbackPreferences(token),
  ]);
  candidates.forEach((candidate, index) => {
    candidate.usualOrder = usualOrderFrom(histories[index]);
  });

  return {
    promptVersion: RETENTION_VERSION,
    systemInstruction: RETENTION_PROMPT,
    responseSchema: RETENTION_SCHEMA,
    briefing: retentionBriefing(
      candidates,
      asOf,
      await currencySymbol(),
      feedbackPreferences,
    ),
    basis: {
      customers: customers.length,
      candidates: candidates.length,
      asOf,
      from: period.from,
      to: period.to,
    },
    extra: { windows },
    resolve: (answer) => parseRetention(answer, candidates),
  };
};

/**
 * Hour Playbook.
 *
 * Per-hour figures over the period, so the window is the period itself —
 * `buildHourFacts` would otherwise average the 28 days before its reference date
 * and call that a quarter.
 */
const hourPlaybook: SectionBuilder = async ({ token, period, windows }) => {
  const periodWindow = { startDate: period.from, endDate: period.to };

  const [bills, menu, salesRows] = await Promise.all([
    fetchReportBills(token, periodWindow),
    fetchMenu(token),
    fetchSalesRows(token, windows.current),
  ]);

  const facts = buildHourFacts(
    period.to,
    bills,
    menu,
    salesRows,
    windows,
    periodWindow,
  );

  if (!facts.enoughData) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: HOUR_PLAYBOOK_VERSION,
      basis: {
        totalOrders: facts.totalOrders,
        from: period.from,
        to: period.to,
      },
    };
  }
  if (facts.slots.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: HOUR_PLAYBOOK_VERSION,
      basis: {
        totalOrders: facts.totalOrders,
        slots: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  return {
    promptVersion: HOUR_PLAYBOOK_VERSION,
    systemInstruction: HOUR_PLAYBOOK_PROMPT,
    responseSchema: HOUR_PLAYBOOK_SCHEMA,
    briefing: hourBriefing(facts, await currencySymbol()),
    basis: {
      totalOrders: facts.totalOrders,
      tradingDays: facts.tradingDays,
      slots: facts.slots.length,
      from: period.from,
      to: period.to,
    },
    extra: { windows },
    resolve: (answer) => parseHourPlaybook(answer, facts),
  };
};

/**
 * Staffing.
 *
 * Same reason as the hour playbook: the window is the period, not the 28 days
 * `buildStaffingFacts` would otherwise choose for itself.
 */
const staffing: SectionBuilder = async ({ token, period, windows }) => {
  const periodWindow = { startDate: period.from, endDate: period.to };

  const [bills, employees] = await Promise.all([
    fetchReportBills<StaffBill>(token, periodWindow),
    // The staff list only adds context; a failure leaves it empty rather than
    // losing the section.
    fetchEmployees(token).catch(() => []),
  ]);

  const facts = buildStaffingFacts(period.to, bills, employees, periodWindow);

  if (!facts.enoughData) {
    return {
      empty: true,
      reason: "NO_SALES",
      promptVersion: STAFFING_VERSION,
      basis: {
        totalOrders: facts.totalOrders,
        tradingDays: facts.tradingDays,
        from: period.from,
        to: period.to,
      },
    };
  }
  if (facts.candidates.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: STAFFING_VERSION,
      basis: {
        totalOrders: facts.totalOrders,
        candidates: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  return {
    promptVersion: STAFFING_VERSION,
    systemInstruction: STAFFING_PROMPT,
    responseSchema: STAFFING_SCHEMA,
    briefing: staffingBriefing(facts, await currencySymbol()),
    basis: {
      totalOrders: facts.totalOrders,
      tradingDays: facts.tradingDays,
      staffListSize: facts.staffListSize,
      candidates: facts.candidates.length,
      from: period.from,
      to: period.to,
    },
    extra: { windows },
    resolve: (answer) => parseStaffing(answer, facts),
  };
};

/**
 * Top Items.
 *
 * The system ranks every matched product across the selected period using:
 * - Net profit: 45%
 * - Units sold: 35%
 * - Revenue: 20%
 *
 * Analytics are calculated separately by the system for the complete ranked
 * list. The AI only generates strategies for the requested batch.
 */
const topItems: SectionBuilder = async ({ token, period, windows, batch }) => {
  const [currentRows, previousRows, menu, currency] = await Promise.all([
    fetchSalesRows(token, windows.current),
    fetchSalesRows(token, windows.previous),
    fetchMenu(token),
    currencySymbol(),
  ]);

  // Rank all products first. Ranking is entirely system-controlled.
  const rankedItems = rankTopItems(currentRows, menu);

  if (rankedItems.length === 0) {
    const hasSales = currentRows.some((row) => Number(row.count) > 0);

    return {
      empty: true,
      reason: hasSales ? "NOTHING_FLAGGED" : "NO_SALES",
      promptVersion: TOP_ITEMS_VERSION,
      basis: {
        totalRanked: 0,
        from: period.from,
        to: period.to,
      },
    };
  }

  // Fetch daily history only for the top-ranked products.
  const dailySales = await fetchTopItemsDailySales(
    token,
    rankedItems,
    windows.current,
  );

  // Calculate analytics for EVERY ranked product, not just this batch.
  const analytics = buildTopItemsAnalytics({
    rankedItems,
    currentRows,
    previousRows,
    dailySales,
    menu,
    period: windows.current,
    previousPeriod: windows.previous,
    currency,
    idPrefix: `top-items-${period.id}`,
  });

  console.log("[Top Items] Analytics built:", {
    isObject: Boolean(analytics),
    itemCount: analytics?.items?.length,
    businessRevenue: analytics?.businessRevenue,
  });

  // Select only the products belonging to the requested batch.
  const candidates = getTopItemsBatch(rankedItems, batch);

  // No candidates means there are no more products to generate strategies for.
  if (candidates.length === 0) {
    return {
      empty: true,
      reason: "NOTHING_FLAGGED",
      promptVersion: TOP_ITEMS_VERSION,
      basis: {
        totalRanked: rankedItems.length,
        batch,
        from: period.from,
        to: period.to,
      },
    };
  }

  // Determine whether this is the final available batch.
  const reachedMax =
    batch >= TOP_ITEMS_MAX_BATCHES - 1 &&
    rankedItems.length > TOP_ITEMS_MAX_ITEMS;

  const exhausted = rankedItems.length <= (batch + 1) * TOP_ITEMS_BATCH_SIZE;

  const noMore = reachedMax || exhausted;

  const completionReason = reachedMax
    ? "MAX_REACHED"
    : exhausted
      ? "EXHAUSTED"
      : null;

  return {
    promptVersion: TOP_ITEMS_VERSION,
    systemInstruction: TOP_ITEMS_PROMPT,
    responseSchema: TOP_ITEMS_SCHEMA,

    briefing: topItemsBriefing(candidates, currency, menu),

    basis: {
      totalRanked: rankedItems.length,
      candidates: candidates.length,
      batch,
      weights: TOP_ITEMS_WEIGHTS,
      from: period.from,
      to: period.to,
    },

    extra: {
      windows,
      totalRanked: rankedItems.length,
      batch,
      maxItems: TOP_ITEMS_MAX_ITEMS,
      noMore,
      completionReason,
    },

    // This is system-generated data, separate from AI-generated cards.
    analytics: { ...analytics },

    // Product-based IDs remain stable across batches.
    resolve: (answer) =>
      parseTopItems(answer, candidates, `top-items-${period.id}`),
  };
};

/**
 * Every period-scoped section, by name.
 *
 * `festival-prep` is absent on purpose: it advises on *coming* festivals, so it
 * has no period to describe and stays on the day-scoped route.
 */
export const BUILDERS: Record<string, SectionBuilder> = {
  pricing,
  "slow-items": slowItems,
  "no-sales-items": noSalesItems,
  "menu-suggestions": menuSuggestions,
  "sales-recommendations": salesRecommendations,
  retention,
  "hour-playbook": hourPlaybook,
  staffing,
  "top-items": topItems,
};

export const getBuilder = (section: string): SectionBuilder | null =>
  Object.hasOwn(BUILDERS, section) ? BUILDERS[section] : null;
