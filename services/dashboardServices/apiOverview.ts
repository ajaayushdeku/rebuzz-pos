import { Frown } from "lucide-react";

import { StatsApiResponse, WinningApiResponse } from "@/lib/dashboardstats";
import { authHeaders } from "../authServices/session";
import { TopProduct } from "@/components/dashboardComponents/overviewDash/TopItems";
import { Transaction } from "@/components/dashboardComponents/orderHistory/transaction-columns";
import { RawBillListResponse } from "@/lib/types/bill";
import { DataPoint } from "@/lib/types/chart";
import { CategorySalesData } from "@/components/dashboardComponents/overviewDash/SalesCategoryChart";
import { HourlyData } from "@/components/dashboardComponents/overviewDash/HourlySalesChart";
import { mapBillsToTransactions } from "@/lib/mappers/transaction";
import { cookies } from "next/headers";
// import { getWeekDateRange } from "@/lib/config/weeklyDateRange";
import { formatHourlyData } from "@/utils/formatHourReportToday";

const BASE = process.env.NEXT_PUBLIC_API_URL;

/** Safely parse a fetch response as JSON, returning null on any failure
 * (network error, non-OK status, or non-JSON body such as an HTML error page). */
const safeJson = async <T = unknown>(res: Response): Promise<T | null> => {
  try {
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
};

/** Map a compare type to the backend endpoint path segment */
const compareEndpoint = (type: "date" | "week" | "month" | "year"): string => {
  switch (type) {
    case "date":
      return "compare-sales-by-date";
    case "week":
      return "compare-sales-by-week";
    case "month":
      return "compare-sales-by-month";
    case "year":
      return "compare-sales-by-year";
  }
};

export const getStatsData = async (
  startDateStr?: string,
  endDateStr?: string,
  compareType: "date" | "week" | "month" | "year" = "date",
): Promise<StatsApiResponse> => {
  const today = new Date();
  const defaultStart = new Date(today);
  defaultStart.setDate(today.getDate() - 30);

  const start = startDateStr ?? defaultStart.toISOString().split("T")[0];
  const end = endDateStr ?? today.toISOString().split("T")[0];

  const headers = await authHeaders();

  // Unique per-invocation timestamp to prevent server-side dedup of
  // concurrent current/previous period requests
  const _ts = Date.now();

  // `/business/report` was fetched here only for its `report.profit`; net
  // profit is now summed from salesByItem, so that request is gone.
  const [compareRes, salesByItemRes] = await Promise.all([
    fetch(
      `${BASE}/business/report/${compareEndpoint(compareType)}?startDate=${start}&endDate=${end}&_t=${_ts}`,
      { headers, cache: "no-store" },
    ),
    fetch(
      `${BASE}/business/report/salesByItem?startDate=${start}&endDate=${end}&_t=${_ts + 1}`,
      { headers, cache: "no-store" },
    ),
  ]);

  // Aggregate daily/weekly/monthly/yearly compare-sales data
  const compareJson = await safeJson<{
    data?: { totalSales: number; totalRevenue: number }[];
  }>(compareRes);
  // console.log("COMPARE API RESPONSE:", compareJson);
  // console.log("COMPARE DATA:", compareJson?.data);
  // console.log("IS DATA ARRAY:", Array.isArray(compareJson?.data));
  const dataPoints: { totalSales: number; totalRevenue: number }[] =
    compareJson?.data ?? [];
  const totalOrders = dataPoints.reduce(
    (sum, d) => sum + (d.totalSales ?? 0),
    0,
  );
  const totalRevenue = dataPoints.reduce(
    (sum, d) => sum + (d.totalRevenue ?? 0),
    0,
  );

  // Products sold and net profit both come from salesByItem.
  const salesByItemJson = await safeJson<{
    data?: { count: number; netProfit?: number }[];
    totalDiscount?: number;
    totalRedeemPoint?: number;
    totalRevenue?: number;
    netRevenue?: number;
    totalTax?: number;
    totalNetProfit?: number;
  }>(salesByItemRes);
  const salesItems: {
    count: number;
    netProfit?: number;
    totalDiscount?: number;
  }[] = salesByItemJson?.data ?? [];
  const totalProductsSold = salesItems.reduce(
    (sum, item) => sum + (item.count ?? 0),
    0,
  );

  const totalDiscount = salesByItemJson?.totalDiscount;
  // Summed per item rather than read from /business/report's `profit`, which
  // was reporting an incorrect total. Matches how InventoryValueSummary
  // derives its own net-profit figure from the same endpoint.
  const netProfit = salesItems.reduce(
    (sum, item) => sum + (item.netProfit ?? 0),
    0,
  );

  // console.log("SALES BY ITEM RESPONSE:", salesByItemJson);
  // console.log("SALES BY ITEM DATA:", salesByItemJson?.data);
  // console.log("IS SALES DATA ARRAY:", Array.isArray(salesByItemJson?.data));

  return {
    totalSales: { value: totalRevenue, percent: 0 },
    totalOrders: { value: totalOrders, percent: 0 },
    productsSold: { value: totalProductsSold, percent: 0 },
    netProfit: { value: netProfit - (totalDiscount ?? 0), percent: 0 },
  };
};

/**
 * The streak card with nothing to report.
 *
 * One constant because three branches arrive at it — no sales today and none
 * yesterday, a single day that never became a streak, and a run shorter than
 * two days — and they were three copies of the same string, which is how one of
 * them came to say something different from the other two.
 *
 * `Frown` is named, not rendered: this is a data module, and the card draws it.
 * The emoji it replaces (🥲) was a character in the value, so it inherited the
 * value's weight and size and sat on the text baseline looking like a typo.
 */
const NO_STREAK = {
  value: "No Streak",
  valueIcon: Frown,
  footer: "No sales streak yet",
};

const formatPeriodDate = (date: string): string => {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
};

// Fetch the WinningStats by using other api to get specific data
export const getWinningStats = async (
  startDate?: string,
  endDate?: string,
): Promise<WinningApiResponse> => {
  // const [topProducts, hourlyData, weeklyData, streakData] = await Promise.all([
  //   getTopProductsDateRange(startDate, endDate),
  //   getHourlySalesDataDateRange(startDate, endDate),
  //   getWeeklyRevenueDataDateRange(startDate, endDate),
  //   getWeeklyRevenueData(),
  // ]);

  const [topProducts, hourlyData, weeklyData] = await Promise.all([
    getTopProductsDateRange(startDate, endDate),
    getHourlySalesDataDateRange(startDate, endDate),
    getWeeklyRevenueDataDateRange(startDate, endDate),
  ]);

  // ── Top selling product ──────────────────────────────────────────────────
  const topSellingProduct = topProducts[0]?.productName ?? "No sales yet";

  // Footer: how much more volume #1 sold compared to #2.
  const topSellingFooter = (() => {
    const first = topProducts[0];
    const second = topProducts[1];

    if (!first) return "No comparison available";

    // if (first.isCustomItem) {
    //   return "Custom item · No inventory tracking";
    // }

    // if (!first.) {
    //   return "Stock tracking disabled";
    // }

    if (!second || second.noOfSale <= 0) {
      return "No comparison available";
    }

    const difference = first.noOfSale - second.noOfSale;

    if (difference === 0) {
      return "Same sales volume as #2";
    }

    const pct = (Math.abs(difference) / second.noOfSale) * 100;

    return difference > 0
      ? `${pct.toFixed(1)}% more volume than #2`
      : `${pct.toFixed(1)}% less volume than #2`;
  })();

  // ── Peak hour — highest revenue hour ────────────────────────────────────
  const peakHourData = hourlyData.reduce(
    (peak, curr) => (curr.revenue > peak.revenue ? curr : peak),
    { hour: "N/A", revenue: 0 },
  );

  /**
   * "14:00" → { range: "14:00 – 15:00", ampm: "2:00 PM – 3:00 PM" }.
   *
   * getHourlySalesData runs the bills through formatHourlyData, which emits
   * "HH:00" labels. The previous implementation matched /^(\d+)(AM|PM)$/ —
   * a shape that data never has — so it always fell through to the bare
   * "14:00" and both the range and the AM/PM formatting were dead.
   */
  const formatPeakHourWindow = (
    hour: string,
  ): { range: string; ampm?: string } => {
    if (hour === "N/A") return { range: "No data" };

    const match = hour.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return { range: hour };

    const start = Number(match[1]);
    if (Number.isNaN(start)) return { range: hour };
    const end = (start + 1) % 24;

    const h24 = (h: number) => `${String(h).padStart(2, "0")}:00`;
    const h12 = (h: number) => `${h % 12 || 12}:00 ${h >= 12 ? "PM" : "AM"}`;

    return {
      range: `${h24(start)} – ${h24(end)}`,
      ampm: `${h12(start)} – ${h12(end)}`,
    };
  };

  const peakHourWindow =
    peakHourData.revenue > 0
      ? formatPeakHourWindow(peakHourData.hour)
      : { range: "No sales in this period" };

  // ── Best revenue day within the selected period ──────────────────────────
  const bestDayData = weeklyData.reduce(
    (best, curr) => (curr.revenue > best.revenue ? curr : best),
    { day: "N/A", revenue: 0 },
  );

  const bestDay =
    bestDayData.revenue > 0
      ? formatPeriodDate(bestDayData.day)
      : "No sales in this period";

  // Footer: how much the best day exceeds the daily mean for this period.
  const bestDayFooter = (() => {
    if (weeklyData.length === 0 || bestDayData.revenue <= 0) {
      return "No comparison available";
    }
    const totalRevenue = weeklyData.reduce((sum, d) => sum + d.revenue, 0);
    const dailyMean = totalRevenue / weeklyData.length;
    if (dailyMean <= 0) {
      return "No comparison available";
    }
    const pct = ((bestDayData.revenue - dailyMean) / dailyMean) * 100;
    return `Avg ${pct.toFixed(1)}% above daily mean`;
  })();

  // ── Sales streak — consecutive days with sales (min 2) ───────────────────
  // const salesStreak = (() => {
  //   const today = streakData[streakData.length - 1];
  //   const yesterday = streakData[streakData.length - 2];

  //   const hasTodaySales = today?.revenue > 0;
  //   const hasYesterdaySales = yesterday?.revenue > 0;

  //   // Case 1: No sales today and no sales yesterday - streak is broken
  //   if (!hasTodaySales && !hasYesterdaySales) {
  //     return NO_STREAK;
  //   }

  //   // Case 2: No sales today but has sales yesterday - preserve streak up to yesterday
  //   if (!hasTodaySales && hasYesterdaySales) {
  //     // Count consecutive days backwards from yesterday
  //     let streak = 0;
  //     let streakRevenue = 0;
  //     const startIndex = weeklyData.length - 2; // Start from yesterday

  //     for (let i = startIndex; i >= 0; i--) {
  //       if (weeklyData[i].revenue > 0) {
  //         streak++;
  //         streakRevenue += weeklyData[i].revenue;
  //       } else {
  //         break;
  //       }
  //     }

  //     if (streak >= 2) {
  //       return {
  //         value: `${streak} days 🔥`,
  //         footer: `Avg $${Math.round(streakRevenue / streak).toLocaleString()}/day · No sales recorded today yet`,
  //       };
  //     }

  //     return NO_STREAK;
  //   }

  //   // Case 3: Has sales today - include today in streak calculation
  //   let streak = 0;
  //   let streakRevenue = 0;
  //   for (let i = weeklyData.length - 1; i >= 0; i--) {
  //     if (weeklyData[i].revenue > 0) {
  //       streak++;
  //       streakRevenue += weeklyData[i].revenue;
  //     } else {
  //       break;
  //     }
  //   }

  //   if (streak >= 2) {
  //     return {
  //       value: `${streak} days 🔥`,
  //       footer: `Generated $${Math.round(streakRevenue).toLocaleString()} over the last ${streak} days!`,
  //     };
  //   }

  //   return NO_STREAK;
  // })();

  // ── Longest sales streak within the selected date range ────────────────
  const salesStreak = (() => {
    let currentStreak = 0;
    let currentStartIndex = -1;

    let longestStreak = 0;
    let longestStartIndex = -1;
    let longestEndIndex = -1;

    let longestStreakRevenue = 0;

    for (let i = 0; i < weeklyData.length; i++) {
      const hasSales = weeklyData[i].revenue > 0;

      if (hasSales) {
        if (currentStreak === 0) {
          currentStartIndex = i;
        }

        currentStreak++;

        if (currentStreak > longestStreak) {
          longestStreak = currentStreak;
          longestStartIndex = currentStartIndex;
          longestEndIndex = i;
        }
      } else {
        currentStreak = 0;
        currentStartIndex = -1;
      }
    }

    // A streak must contain at least 2 consecutive sales days.
    if (longestStreak < 2) {
      return NO_STREAK;
    }

    const streakStartDate = weeklyData[longestStartIndex].day;
    const streakEndDate = weeklyData[longestEndIndex].day;

    longestStreakRevenue = weeklyData
      .slice(longestStartIndex, longestEndIndex + 1)
      .reduce((sum, day) => sum + day.revenue, 0);

    const dateRange =
      streakStartDate === streakEndDate
        ? formatPeriodDate(streakStartDate)
        : `${formatPeriodDate(streakStartDate)} – ${formatPeriodDate(streakEndDate)}`;

    return {
      value: `${longestStreak} days 🔥`,
      valueNote: dateRange,
      footer: `$${Math.round(longestStreakRevenue).toLocaleString()} total revenue`,
    };
  })();

  return {
    topSellingProduct: { value: topSellingProduct, footer: topSellingFooter },
    peakHour: {
      value: peakHourWindow.range,
      valueNote: peakHourWindow.ampm,
    },
    bestDay: { value: bestDay, footer: bestDayFooter },
    salesStreak: salesStreak,
  };
};

// Fetch Top/Popular Products within the selected date range
export const getTopProductsDateRange = async (
  startDate?: string,
  endDate?: string,
): Promise<TopProduct[]> => {
  // Default to today when no dates are provided.
  const today = new Date().toISOString().split("T")[0];
  const resolvedStartDate = startDate ?? today;
  const resolvedEndDate = endDate ?? today;

  const reportCheckUrl = `${BASE}/business/report?startDate=${resolvedStartDate}&endDate=${resolvedEndDate}&limit=25`;

  const reportCheckRes = await fetch(reportCheckUrl, {
    headers: await authHeaders(),
    cache: "no-store",
  });

  const reportCheckJson = await safeJson<{
    data?: { report?: { allBills?: unknown[] } };
  }>(reportCheckRes);

  const allBills = reportCheckJson?.data?.report?.allBills;
  const hasReportData = Array.isArray(allBills) && allBills.length > 0;

  if (!hasReportData) {
    console.log(
      "[getTopProducts] Report returned empty data — skipping salesByItem.",
    );
    return [];
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const res = await fetch(
    `${BASE}/business/report/salesByItem?startDate=${resolvedStartDate}&endDate=${resolvedEndDate}&limit=25`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch sales by item: ${res.status}`);
  }

  const json = await res.json();

  const rawItems: {
    itemName: string;
    totalRevenue: number;
    count: number;
    netProfit?: number;
    itemDiscount?: number;
  }[] = json?.data ?? [];

  // Keep products with actual sales.
  const itemsWithSales = rawItems.filter(
    (item) => item.count > 0 && item.totalRevenue > 0,
  );

  if (itemsWithSales.length === 0) return [];

  // Merge duplicate product entries.
  const merged = itemsWithSales.reduce<
    Record<
      string,
      {
        totalRevenue: number;
        count: number;
        netProfit: number;
        itemDiscount: number;
      }
    >
  >((acc, item) => {
    if (acc[item.itemName]) {
      acc[item.itemName].totalRevenue += item.totalRevenue;
      acc[item.itemName].count += item.count;
      acc[item.itemName].netProfit += item.netProfit ?? 0;
      acc[item.itemName].itemDiscount += item.itemDiscount ?? 0;
    } else {
      acc[item.itemName] = {
        totalRevenue: item.totalRevenue,
        count: item.count,
        netProfit: item.netProfit ?? 0,
        itemDiscount: item.itemDiscount ?? 0,
      };
    }

    return acc;
  }, {});

  const products = Object.entries(merged).map(([itemName, values]) => ({
    itemName,
    ...values,
  }));

  // Normalize different metrics to a common 0–1 scale.
  const getNormalizedScore = (
    value: number,
    min: number,
    max: number,
  ): number => {
    if (max === min) return 1;
    return (value - min) / (max - min);
  };

  const getRange = (key: "count" | "totalRevenue" | "netProfit") => {
    const values = products.map((product) => product[key]);

    return {
      min: Math.min(...values),
      max: Math.max(...values),
    };
  };

  const unitsRange = getRange("count");
  const revenueRange = getRange("totalRevenue");
  const profitRange = getRange("netProfit");

  // Calculate weighted performance scores.
  const ranked = products
    .map((product) => {
      const unitsScore = getNormalizedScore(
        product.count,
        unitsRange.min,
        unitsRange.max,
      );

      const revenueScore = getNormalizedScore(
        product.totalRevenue,
        revenueRange.min,
        revenueRange.max,
      );

      const profitScore = getNormalizedScore(
        product.netProfit,
        profitRange.min,
        profitRange.max,
      );

      const score = unitsScore * 0.35 + profitScore * 0.45 + revenueScore * 0.2;

      return {
        ...product,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return ranked.map(
    (
      { itemName, totalRevenue, count, netProfit, itemDiscount, score },
      index,
    ) => ({
      rank: (index + 1) as 1 | 2 | 3,
      productName: itemName,
      noOfSale: count,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      netProfit: Math.round(netProfit * 100) / 100,
      itemDiscount: Math.round(itemDiscount * 100) / 100,
      score: Number((score * 100).toFixed(1)),
    }),
  );
};

// Fetch Top/Popular Products of the Day (Today)
export const getTopProducts = async (): Promise<TopProduct[]> => {
  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date().toISOString().split("T")[0];

  const reportCheckUrl = `${BASE}/business/report?startDate=${startDate}&endDate=${endDate}&limit=25`;

  const reportCheckRes = await fetch(reportCheckUrl, {
    headers: await authHeaders(),
    cache: "no-store",
  });

  const reportCheckJson = await safeJson<{
    data?: { report?: { allBills?: unknown[] } };
  }>(reportCheckRes);

  const allBills = reportCheckJson?.data?.report?.allBills;
  const hasReportData = Array.isArray(allBills) && allBills.length > 0;

  if (!hasReportData) {
    console.log(
      "[getTopProducts] Report returned empty data — skipping salesByItem.",
    );
    return [];
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const res = await fetch(
    `${BASE}/business/report/salesByItem?startDate=${startDate}&endDate=${endDate}&limit=25`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch sales by item: ${res.status}`);
  }

  const json = await res.json();

  const rawItems: {
    itemName: string;
    totalRevenue: number;
    count: number;
    netProfit?: number;
    itemDiscount?: number;
  }[] = json?.data ?? [];

  // Keep products with actual sales.
  const itemsWithSales = rawItems.filter(
    (item) => item.count > 0 && item.totalRevenue > 0,
  );

  if (itemsWithSales.length === 0) return [];

  // Merge duplicate product entries.
  const merged = itemsWithSales.reduce<
    Record<
      string,
      {
        totalRevenue: number;
        count: number;
        netProfit: number;
        itemDiscount: number;
      }
    >
  >((acc, item) => {
    if (acc[item.itemName]) {
      acc[item.itemName].totalRevenue += item.totalRevenue;
      acc[item.itemName].count += item.count;
      acc[item.itemName].netProfit += item.netProfit ?? 0;
      acc[item.itemName].itemDiscount += item.itemDiscount ?? 0;
    } else {
      acc[item.itemName] = {
        totalRevenue: item.totalRevenue,
        count: item.count,
        netProfit: item.netProfit ?? 0,
        itemDiscount: item.itemDiscount ?? 0,
      };
    }

    return acc;
  }, {});

  const products = Object.entries(merged).map(([itemName, values]) => ({
    itemName,
    ...values,
  }));

  // Normalize different metrics to a common 0–1 scale.
  const getNormalizedScore = (
    value: number,
    min: number,
    max: number,
  ): number => {
    if (max === min) return 1;
    return (value - min) / (max - min);
  };

  const getRange = (key: "count" | "totalRevenue" | "netProfit") => {
    const values = products.map((product) => product[key]);

    return {
      min: Math.min(...values),
      max: Math.max(...values),
    };
  };

  const unitsRange = getRange("count");
  const revenueRange = getRange("totalRevenue");
  const profitRange = getRange("netProfit");

  // Calculate weighted performance scores.
  const ranked = products
    .map((product) => {
      const unitsScore = getNormalizedScore(
        product.count,
        unitsRange.min,
        unitsRange.max,
      );

      const revenueScore = getNormalizedScore(
        product.totalRevenue,
        revenueRange.min,
        revenueRange.max,
      );

      const profitScore = getNormalizedScore(
        product.netProfit,
        profitRange.min,
        profitRange.max,
      );

      const score = unitsScore * 0.35 + profitScore * 0.45 + revenueScore * 0.2;

      return {
        ...product,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return ranked.map(
    (
      { itemName, totalRevenue, count, netProfit, itemDiscount, score },
      index,
    ) => ({
      rank: (index + 1) as 1 | 2 | 3,
      productName: itemName,
      noOfSale: count,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      netProfit: Math.round(netProfit * 100) / 100,
      itemDiscount: Math.round(itemDiscount * 100) / 100,
      score: Number((score * 100).toFixed(1)),
    }),
  );
};

// Fetch Recent Transactions
export const getRecentTransactions = async (): Promise<Transaction[]> => {
  const res = await fetch(`${BASE}/business/ticket/bills?limit=4`, {
    headers: await authHeaders(),
  });

  if (!res.ok) throw new Error(`Failed to fetch transactions: ${res.status}`);

  const data: RawBillListResponse = await res.json();
  return mapBillsToTransactions(data);
};

// Fetch daily revenue within the selected date range.
export const getWeeklyRevenueDataDateRange = async (
  startDate?: string,
  endDate?: string,
): Promise<DataPoint[]> => {
  const today = new Date().toISOString().split("T")[0];

  const resolvedEndDate = endDate ?? today;
  const resolvedStartDate =
    startDate ??
    new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const res = await fetch(
    `${BASE}/business/report/compare-sales-by-date?startDate=${resolvedStartDate}&endDate=${resolvedEndDate}`,
    {
      headers: {
        ...(await authHeaders()),
        "Content-Type": "application/json",
      },
      cache: "no-store",
    },
  );

  if (!res.ok) throw new Error("Failed to fetch revenue data");

  const json = await res.json();

  const raw: {
    date: string;
    totalSales: number;
    totalRevenue: number;
  }[] = json?.data ?? [];

  const revenueMap: Record<string, number> = {};

  raw.forEach((item) => {
    revenueMap[item.date] = item.totalRevenue ?? 0;
  });

  const result: DataPoint[] = [];

  const current = new Date(`${resolvedStartDate}T12:00:00`);
  const end = new Date(`${resolvedEndDate}T12:00:00`);

  while (current <= end) {
    const date = [
      current.getFullYear(),
      String(current.getMonth() + 1).padStart(2, "0"),
      String(current.getDate()).padStart(2, "0"),
    ].join("-");

    result.push({
      day: date,
      revenue: revenueMap[date] ?? 0,
    });

    current.setDate(current.getDate() + 1);
  }

  return result;
};

// fetch Weekly Revenue Data
export const getWeeklyRevenueData = async (): Promise<DataPoint[]> => {
  // const { startDate, endDate } = getWeekDateRange();

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const res = await fetch(
    `${BASE}/business/report/compare-sales-by-date?startDate=${startDate}&endDate=${endDate}`,
    {
      headers: {
        ...(await authHeaders()),
        "Content-Type": "application/json",
      },
      cache: "no-store",
    },
  );

  if (!res.ok) throw new Error("Failed to fetch weekly revenue");

  const json = await res.json();

  const raw: { date: string; totalSales: number; totalRevenue: number }[] =
    json?.data ?? [];

  const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const formatLocalDate = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const last7Days: { date: string; label: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7Days.push({
      date: formatLocalDate(d),
      label: DAY_LABELS[d.getDay()],
    });
  }

  const revenueMap: Record<string, number> = {};
  raw.forEach((item) => {
    revenueMap[item.date] = item.totalRevenue;
  });

  return last7Days.map(({ date, label }) => ({
    day: label,
    revenue: revenueMap[date] ?? 0,
  }));
};

// Fetch Sales by Category from backend API
export const getSalesByCategory = async (): Promise<CategorySalesData[]> => {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const res = await fetch(
    `${BASE}/business/report/salesByCategory?startDate=${startDate}&endDate=${endDate}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      next: { revalidate: 3600 },
    },
  );

  if (!res.ok)
    throw new Error(`Failed to fetch sales by category: ${res.status}`);

  const json = await res.json();

  const rawItems: {
    productCategory: string;
    totalSales: number;
    totalRevenue: number;
    netProfit: number;
  }[] = json?.data?.result ?? [];

  return rawItems.map((item) => ({
    name: item.productCategory ?? "No Category",
    totalSales: item.totalSales ?? 0,
    totalRevenue: item.totalRevenue ?? 0,
    netProfit: item.netProfit ?? 0,
  }));
};

type DailySalesBill = {
  grandTotal: number;
  paidAt: string;
  isRefunded: boolean;
};

export type OverviewActivitySnapshot = {
  salesCount: number;
  totalSales: number;
  latestSaleAt: string | null;
};

export const getTodayActivitySnapshot =
  async (): Promise<OverviewActivitySnapshot> => {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kathmandu",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const res = await fetch(
      `${BASE}/business/report/dailySalesReport?date=${today}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      throw new Error(`Failed to fetch daily sales report: ${res.status}`);
    }

    const json = await res.json();

    const bills: DailySalesBill[] =
      json?.data?.dailySalesReport?.allBills ?? [];

    const validSales = bills.filter((bill) => !bill.isRefunded && bill.paidAt);

    return {
      salesCount: validSales.length,
      totalSales: validSales.reduce(
        (sum, bill) => sum + (bill.grandTotal ?? 0),
        0,
      ),
      latestSaleAt: validSales.reduce<string | null>(
        (latest, bill) =>
          !latest ||
          new Date(bill.paidAt).getTime() > new Date(latest).getTime()
            ? bill.paidAt
            : latest,
        null,
      ),
    };
  };

// Fetch hourly sales across the selected date range.
export const getHourlySalesDataDateRange = async (
  startDate?: string,
  endDate?: string,
): Promise<HourlyData[]> => {
  const today = new Date().toISOString().split("T")[0];

  const resolvedStartDate = startDate ?? today;
  const resolvedEndDate = endDate ?? today;

  const res = await fetch(
    `${BASE}/business/report?startDate=${resolvedStartDate}&endDate=${resolvedEndDate}&limit=25`,
    {
      headers: await authHeaders(),
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error("Failed to fetch sales report");
  }

  const json = await res.json();

  const bills = json?.data?.report?.allBills ?? [];

  return formatHourlyData(
    bills.filter(
      (bill: { paidAt?: string; isRefunded?: boolean; grandTotal?: number }) =>
        bill.paidAt && !bill.isRefunded,
    ),
  );
};

// Fetch Hourly Sales of the Day (Today)
export const getHourlySalesData = async (): Promise<HourlyData[]> => {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const today = new Date().toISOString().split("T")[0];

  const res = await fetch(
    `${BASE}/business/report/dailySalesReport?date=${today}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      // next: { revalidate: 300 },
      cache: "no-store",
    },
  );

  if (!res.ok)
    throw new Error(`Failed to fetch daily sales report: ${res.status}`);

  const json = await res.json();

  const bills: {
    grandTotal: number;
    paidAt: string;
    isRefunded: boolean;
  }[] = json?.data?.dailySalesReport?.allBills ?? [];

  return formatHourlyData(bills);
};
