import OverviewStatBoxGrid from "../dashboardComponents/overviewDash/OverviewStatBoxGrid";
import {
  STAT_ROW,
  STAT_ROW_ITEM,
} from "../dashboardComponents/overviewDash/statRow";
import WinningStatBox from "../dashboardComponents/overviewDash/WinningStatBox";
import RecentTransactions from "../dashboardComponents/overviewDash/RecentTransactions";
import TopItems from "../dashboardComponents/overviewDash/TopItems";

import {
  MergedSerializableConfig,
  STATS_CONFIG,
  WINNING_STAT_CONFIG,
} from "@/lib/config/dashboard";

import {
  getHourlySalesDataDateRange,
  getRecentTransactions,
  getStatsData,
  getTopProductsDateRange,
  getWeeklyRevenueDataDateRange,
  getWinningStats,
  // getHourlySalesData,
  // getTopProducts,
  // getWeeklyRevenueData,
} from "@/services/dashboardServices/apiOverview";

// import { DataPoint } from "@/lib/types/chart";
import WeeklyRevenueChart from "../dashboardComponents/overviewDash/WeeklyRevenueChart";
import HourlySalesTrend from "../dashboardComponents/overviewDash/HourlySalesChart";
import PaymentMethodsChart from "../dashboardComponents/overviewDash/PaymentMethodsChart";
import SalesCategoryChart from "../dashboardComponents/overviewDash/SalesCategoryChart";
//import BusinessInsightsAlerts from "../dashboardComponents/overviewDash/BusinessInsightsAlerts";
import { AiInsightsProvider } from "@/components/aiInsights/AiInsightsProvider";
//import { collectBriefingData } from "@/lib/ai-insights/collectBriefingData.server";
import { hasSavedAiKey } from "@/lib/ai-insights/hasSavedAiKey.server";
import LowStockAlerts from "../dashboardComponents/overviewDash/LowStockAlerts";
import { formatDateRangeLabel } from "@/utils/helper";
import AIBusinessOverview from "../dashboardComponents/overviewDash/AIBusinessOverview";

/** Format date range as "MMM d – MMM d, yyyy", with the year said once. */
function formatDateRange(start: string, end: string): string {
  return formatDateRangeLabel(start, end, "");
}

/** Format a Date as YYYY-MM-DD using local timezone (not UTC) */
function fmtLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Convert a range key to [startDate, endDate] ISO date strings using a fixed reference date */
const getDateRange = (range: string, now: Date): [string, string] => {
  const end = fmtLocalDate(now);
  let start: Date;

  switch (range) {
    case "24h":
      // Current day start to now
      start = new Date(now);
      start.setDate(now.getDate());
      break;
    case "week": {
      // ── Previous calendar-based implementation retained for future use. ──
      // Calendar week: Sunday to Saturday
      // const calendarWeekStart = new Date(now);
      // calendarWeekStart.setDate(now.getDate() - now.getDay());
      // start = calendarWeekStart;
      // ── New rolling 7-day period ──
      start = new Date(now);
      start.setDate(now.getDate() - 6);
      break;
    }
    case "month": {
      // ── Previous calendar-based implementation retained for future use. ──
      // Calendar month: 1st of current month
      // start = new Date(now.getFullYear(), now.getMonth(), 1);
      // ── New rolling 30-day period ──
      start = new Date(now);
      start.setDate(now.getDate() - 29);
      break;
    }
    case "threemonth": {
      // ── New rolling 90-day period ──
      start = new Date(now);
      start.setDate(now.getDate() - 89);
      break;
    }
    case "sixmonth": {
      // ── New rolling 180-day period ──
      start = new Date(now);
      start.setDate(now.getDate() - 179);
      break;
    }
    case "year": {
      // ── Previous calendar-based implementation retained for future use. ──
      // Calendar year: Jan 1 of current year
      // start = new Date(now.getFullYear(), 0, 1);
      // ── New rolling 365-day period ──
      start = new Date(now);
      start.setDate(now.getDate() - 364);
      break;
    }
    default:
      // Default to 24h (today) instead of month for fresh first-load data
      start = new Date(now);
      start.setDate(now.getDate());
  }

  return [fmtLocalDate(start), end];
};

/** Convert a range key to [prevStartDate, prevEndDate] for the previous period using a fixed reference date */
const getPreviousDateRange = (range: string, now: Date): [string, string] => {
  let start: Date;
  let end: Date;

  switch (range) {
    case "24h":
      // Full previous day
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      break;
    case "week": {
      // ── Previous calendar-based implementation retained for future use. ──
      // Previous calendar week: Sunday → Saturday
      // const currentWeekStart = new Date(now);
      // currentWeekStart.setDate(now.getDate() - now.getDay());
      // start = new Date(currentWeekStart);
      // start.setDate(currentWeekStart.getDate() - 7);
      // end = new Date(currentWeekStart);
      // end.setDate(currentWeekStart.getDate() - 1);
      // ── New rolling 7-day period: immediately preceding 7 days ──
      end = new Date(now);
      end.setDate(now.getDate() - 7);
      start = new Date(end);
      start.setDate(end.getDate() - 6);
      break;
    }
    case "month": {
      // ── Previous calendar-based implementation retained for future use. ──
      // Previous full calendar month: 1st → last day
      // start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      // end = new Date(now.getFullYear(), now.getMonth(), 0);
      // ── New rolling 30-day period: immediately preceding 30 days ──
      end = new Date(now);
      end.setDate(now.getDate() - 30);
      start = new Date(end);
      start.setDate(end.getDate() - 29);
      break;
    }
    case "threemonth": {
      // ── New rolling 90-day period: immediately preceding 90 days ──
      end = new Date(now);
      end.setDate(now.getDate() - 90);
      start = new Date(end);
      start.setDate(end.getDate() - 89);
      break;
    }
    case "sixmonth": {
      // ── New rolling 180-day period: immediately preceding 180 days ──
      end = new Date(now);
      end.setDate(now.getDate() - 180);
      start = new Date(end);
      start.setDate(end.getDate() - 179);
      break;
    }
    case "year": {
      // ── Previous calendar-based implementation retained for future use. ──
      // Previous full calendar year: Jan 1 → Dec 31
      // start = new Date(now.getFullYear() - 1, 0, 1);
      // end = new Date(now.getFullYear(), 0, 0);
      // ── New rolling 365-day period: immediately preceding 365 days ──
      end = new Date(now);
      end.setDate(now.getDate() - 365);
      start = new Date(end);
      start.setDate(end.getDate() - 364);
      break;
    }
    default:
      // Default to 24h (previous day) for consistency with getDateRange
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  }

  return [fmtLocalDate(start), fmtLocalDate(end)];
};

/** Get a human-readable label for the previous period */
const getPeriodLabel = (range: string): string => {
  switch (range) {
    case "24h":
      return "from yesterday";
    case "week":
      return "from previous 7 days";
    case "month":
      return "from previous 30 days";
    case "threemonth":
      return "from previous 90 days";
    case "sixmonth":
      return "from previous 180 days";
    case "year":
      return "from previous year";
    default:
      return "from yesterday";
  }
};

export const OverviewStatsWrapper = async ({
  range = "24h",
  startDate: customStartDate,
  endDate: customEndDate,
  comparisonStartDate,
  comparisonEndDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
  comparisonStartDate?: string;
  comparisonEndDate?: string;
}) => {
  const hasCustomDates = !!customStartDate && !!customEndDate;
  const hasComparisonDates = !!comparisonStartDate && !!comparisonEndDate;
  const now = new Date();

  // Use a single fixed reference date to prevent date drift across calls
  if (hasCustomDates && !hasComparisonDates) {
    // Custom date range without comparison: fetch only the selected range
    const compareType = "date";
    const currentStats = await getStatsData(
      customStartDate,
      customEndDate,
      compareType,
    );

    const stats: MergedSerializableConfig[] = STATS_CONFIG.map((config) => {
      const cur = currentStats[config.key];
      return {
        ...config,
        ...cur,
        percent: 0, // No comparison when custom dates selected
      };
    });

    // The row's own layout lives in OverviewStatBoxGrid, so this branch and the
    // one below cannot drift apart again.
    return <OverviewStatBoxGrid stats={stats} periodLabel="" />;
  }

  // Preset range or range with comparison: show comparison with previous period
  const periodLabel = getPeriodLabel(range);
  const [startDate, endDate] = getDateRange(range, now);
  const [prevStartDate, prevEndDate] = hasComparisonDates
    ? [comparisonStartDate, comparisonEndDate]
    : getPreviousDateRange(range, now);

  const currentDateRangeLabel = formatDateRange(startDate, endDate);
  const comparisonDateRangeLabel = formatDateRange(prevStartDate, prevEndDate);

  // Map filter range to the appropriate compare-sales-* API type
  const compareType =
    range === "24h"
      ? "date"
      : range === "week"
        ? "week"
        : range === "month"
          ? "month"
          : range === "threemonth"
            ? "month"
            : range === "sixmonth"
              ? "month"
              : range === "year"
                ? "year"
                : "date";

  const currentStats = await getStatsData(startDate, endDate, compareType);
  const previousStats = await getStatsData(
    prevStartDate,
    prevEndDate,
    compareType,
  );

  const stats: MergedSerializableConfig[] = STATS_CONFIG.map((config) => {
    const cur = currentStats[config.key];
    const prev = previousStats[config.key];

    // Compute percent change
    const percent = (() => {
      if (prev?.value > 0) {
        // return Math.round(((cur.value - prev.value) / prev.value) * 100);
        return ((cur.value - prev.value) / prev.value) * 100;
      }
      // Previous value was 0 but current is non-zero → infinite growth
      if (prev?.value === 0 && cur.value > 0) {
        return 100;
      }
      // Both zero → no change
      return 0;
    })();

    return {
      ...config,
      ...cur,
      percent,
    };
  });

  return (
    <OverviewStatBoxGrid
      stats={stats}
      periodLabel={periodLabel}
      comparisonDateRangeLabel={comparisonDateRangeLabel}
      currentDateRange={currentDateRangeLabel}
    />
  );
};

export const WinningStatsWrapper = async ({
  range = "24h",
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) => {
  const [start, end] = resolveRange(range, startDate, endDate);

  const winningStat = await getWinningStats(start, end);

  const winningStats = WINNING_STAT_CONFIG.map((config) => ({
    ...config,
    ...winningStat[config.key],
  }));

  console.log("Winning Stats:", winningStat);
  console.log("All Winning Stats:", winningStats);

  return (
    <div className={STAT_ROW}>
      {winningStats.map(({ key, ...stat }) => (
        <div key={key} className={STAT_ROW_ITEM}>
          <WinningStatBox {...stat} />
        </div>
      ))}
    </div>
  );
};

export const TopItemsWrapper = async ({
  range = "24h",
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) => {
  const [start, end] = resolveRange(range, startDate, endDate);

  const data = await getTopProductsDateRange(start, end);

  return <TopItems topProducts={data} />;
};

export const RecentTransactionWrapper = async () => {
  const data = await getRecentTransactions();
  return <RecentTransactions transactions={data} />;
};

// export const WeeklyRevenueChartWrapper = async () => {
//   const data = await getWeeklyRevenueData();

//   const computePeakDay = (data: DataPoint[]): string => {
//     return data.reduce((peak, curr) =>
//       curr.revenue > peak.revenue ? curr : peak,
//     ).day;
//   };

//   const peakDay = computePeakDay(data);

//   return <WeeklyRevenueChart data={data} peakDay={peakDay} />;
// };

export const WeeklyRevenueChartWrapper = async ({
  range = "week",
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) => {
  // The existing hourly chart already handles today's sales.
  if (range === "24h" && !startDate && !endDate) {
    return null;
  }

  const [start, end] = resolveRange(range, startDate, endDate);

  const data = await getWeeklyRevenueDataDateRange(start, end);

  // Safely calculate the peak day.
  const peakDay = data.length
    ? data.reduce((peak, curr) => (curr.revenue > peak.revenue ? curr : peak))
        .day
    : "";

  return (
    <WeeklyRevenueChart
      data={data}
      peakDay={peakDay}
      dateRangeLabel={formatDateRange(start, end)}
    />
  );
};

// export const HourlySalesTrendWrapper = async () => {
//   const data = await getHourlySalesData();
//   return <HourlySalesTrend data={data} />;
// };

export const HourlySalesTrendWrapper = async ({
  range = "24h",
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) => {
  const [start, end] = resolveRange(range, startDate, endDate);

  const data = await getHourlySalesDataDateRange(start, end);

  return <HourlySalesTrend data={data} />;
};

/**
 * The two AI cards share one generation.
 *
 * The briefing data is collected server-side (it needs the session cookie),
 * handed to the client provider, which generates the insights once and feeds
 * both the story and the insights card. Collecting here rather than in each
 * card means the briefing costs one round of dashboard fetches, and one
 * generation instead of two.
 *
 * The briefing reads the same endpoints as the charts, but not always the same
 * window. It is fixed to today against yesterday, while the stat cards above
 * follow the page's date range — so with "Last 30 days" selected, the cards
 * show thirty days and the story talks about today. That is why these two
 * cards carry no RANGE badge: they do not follow the filter.
 */
// export const AiInsightsSection = async () => {
//   // Hidden entirely without a saved key, and checked before the briefing is
//   // collected so a business that has not set AI up pays for none of its
//   // dashboard fetches. Returning nothing leaves no gap: the section has no
//   // wrapper of its own on the page.
//   if (!(await hasSavedAiKey())) return null;

//   const briefingData = await collectBriefingData();
//   return (
//     <AiInsightsProvider briefingData={briefingData}>
//       <div className="w-full flex items-center justify-center">
//         <AIBusinessStory />
//       </div>
//       <BusinessInsightsAlerts />
//     </AiInsightsProvider>
//   );
// };
export const AiInsightsSection = async () => {
  // Don't render the AI section when no provider key is configured.
  if (!(await hasSavedAiKey())) return null;

  return (
    <AiInsightsProvider>
      {/* <BusinessInsightsAlerts /> */}
      <AIBusinessOverview />
    </AiInsightsProvider>
  );
};

export const LowStockAlertsWrapper = () => {
  return <LowStockAlerts />;
};

/** Resolve the global dashboard range into concrete [start, end] dates. */
const resolveRange = (
  range: string,
  customStart?: string,
  customEnd?: string,
): [string, string] =>
  customStart && customEnd
    ? [customStart, customEnd]
    : getDateRange(range, new Date());

export const SalesCategoryChartWrapper = ({
  range = "24h",
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) => {
  const [start, end] = resolveRange(range, startDate, endDate);
  return <SalesCategoryChart startDate={start} endDate={end} />;
};

export const PaymentMethodsChartWrapper = ({
  range = "24h",
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) => {
  const [start, end] = resolveRange(range, startDate, endDate);
  return <PaymentMethodsChart startDate={start} endDate={end} />;
};
