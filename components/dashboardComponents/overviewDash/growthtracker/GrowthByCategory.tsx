"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  ChevronDown,
  ChevronUp,
  Minus,
  TrendingUp,
} from "lucide-react";

import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol, formatNumber } from "@/utils/helper";
import { useSalesByCategory } from "@/hooks/useSalesByCategory";
import { ChartCard } from "@/components/dashboardComponents/chartCard";

/** Format a Date as YYYY-MM-DD (local). */
function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type CategoryRow = {
  name: string;
  current: number;
  previous: number;
  growth: number | null;
};

export default function GrowthByCategory() {
  const { currency } = useCurrency();

  const [loadMoreCategory, setLoadMoreCategory] = useState(4);

  // Current period: last 30 days (including today).
  // Previous period: the 30 days immediately preceding it.
  const { current, previous } = useMemo(() => {
    const today = new Date();

    const currEnd = new Date(today);
    const currStart = new Date(today);
    currStart.setDate(today.getDate() - 29);

    const prevEnd = new Date(today);
    prevEnd.setDate(today.getDate() - 30);

    const prevStart = new Date(today);
    prevStart.setDate(today.getDate() - 59);

    return {
      current: {
        start: toDateStr(currStart),
        end: toDateStr(currEnd),
      },
      previous: {
        start: toDateStr(prevStart),
        end: toDateStr(prevEnd),
      },
    };
  }, []);

  const currentQuery = useSalesByCategory(current.start, current.end);
  const previousQuery = useSalesByCategory(previous.start, previous.end);

  const isLoading = currentQuery.isLoading || previousQuery.isLoading;
  const isError = currentQuery.isError || previousQuery.isError;

  // Combine current and previous period revenue by category.
  const rows = useMemo<CategoryRow[]>(() => {
    const currData = currentQuery.data ?? [];
    const prevData = previousQuery.data ?? [];

    const currMap = new Map<string, number>();
    for (const c of currData) {
      currMap.set(c.name, (currMap.get(c.name) ?? 0) + c.totalRevenue);
    }

    const prevMap = new Map<string, number>();
    for (const p of prevData) {
      prevMap.set(p.name, (prevMap.get(p.name) ?? 0) + p.totalRevenue);
    }

    const names = new Set<string>([...currMap.keys(), ...prevMap.keys()]);

    const result: CategoryRow[] = Array.from(names).map((name) => {
      const currentRevenue = currMap.get(name) ?? 0;
      const previousRevenue = prevMap.get(name) ?? 0;

      const growth =
        previousRevenue > 0
          ? ((currentRevenue - previousRevenue) / previousRevenue) * 100
          : null;

      return {
        name,
        current: currentRevenue,
        previous: previousRevenue,
        growth,
      };
    });

    // Highest positive growth first, largest declines at the bottom.
    return result.sort((a, b) => (b.growth ?? 0) - (a.growth ?? 0));
  }, [currentQuery.data, previousQuery.data]);

  const fmt = (value: number) =>
    formatCurrencySymbol(value, currency.symbol, currency.locale);

  // Show More animation state.
  const [animatingIndexes, setAnimatingIndexes] = useState<Set<number>>(
    new Set(),
  );

  const handleLoadMore = () => {
    const previousCount = loadMoreCategory;
    const nextCount = previousCount + 2;

    setLoadMoreCategory(nextCount);

    const newSet = new Set<number>();

    for (let i = previousCount; i < nextCount && i < rows.length; i++) {
      newSet.add(i);
    }

    setAnimatingIndexes(newSet);

    setTimeout(() => {
      setAnimatingIndexes(new Set());
    }, 500);
  };

  // Scale all growth bars against the largest absolute growth value.
  // This keeps both positive and negative values comparable.
  const maxAbsGrowth = useMemo(() => {
    return rows.reduce((max, row) => {
      if (row.growth === null) return max;
      return Math.max(max, Math.abs(row.growth));
    }, 0);
  }, [rows]);

  const visibleRows = rows.slice(0, loadMoreCategory);

  return (
    <ChartCard
      icon={TrendingUp}
      iconColor="#244074"
      iconBorder="#c7d5ed"
      iconBg="#edf2fa"
      title="Growth by Category"
      info={{
        heading: "Reading this chart",
        body: "Each category's revenue growth over the last 30 days compared with the previous 30 days. Bars extending right indicate growth, while bars extending left indicate a decline. Bar length represents the percentage change. New means the category had no revenue in the previous period.",
      }}
      subtitle="Revenue growth per product category"
      buttons={
        <span className="shrink-0 rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] text-[#3c4043] dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc]">
          Last 30 days vs previous 30
        </span>
      }
      className="flex flex-col gap-2"
    >
      {isLoading ? (
        <div className="space-y-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="animate-pulse space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-3 w-28 rounded bg-gray-200 dark:bg-white/15" />
                <div className="h-3 w-14 rounded bg-gray-200 dark:bg-white/15" />
              </div>

              <div className="grid grid-cols-2 gap-1">
                <div className="h-2 rounded-l-full bg-gray-100 dark:bg-white/10" />
                <div className="h-2 rounded-r-full bg-gray-100 dark:bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="flex items-center justify-center py-10 text-sm text-[#9aa0a6] dark:text-[#9aa6bd]">
          Failed to load category growth
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <TrendingUp
              size={24}
              className="text-gray-500 dark:text-[#9aa6bd]"
            />
          </div>

          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            No category found
          </p>

          <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            Category growth data will appear here
          </p>
        </div>
      ) : (
        <>
          {/* Chart legend */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[10px] font-medium text-[#80868b] dark:text-[#9aa6bd]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Growth
              </span>

              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Decline
              </span>

              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-gray-400" />
                Neutral
              </span>
            </div>

            <span className="text-[10px] text-[#9aa0a6] dark:text-[#9aa6bd]">
              Percentage change
            </span>
          </div>

          {/* Zero-axis labels */}
          <div className="-mb-3 grid grid-cols-[1fr_auto_1fr] items-center text-[10px] font-medium text-[#9aa0a6] dark:text-[#9aa6bd]">
            <span className="text-right">Decline</span>
            <span className="px-2 text-[#5f6368] dark:text-[#c3ccdc]">0%</span>
            <span>Growth</span>
          </div>

          {/* Diverging chart */}
          <div className="space-y-5">
            {visibleRows.map((row, index) => {
              const positive = row.growth !== null && row.growth > 0;

              const negative = row.growth !== null && row.growth < 0;

              const neutral = row.growth !== null && row.growth === 0;

              const isNew = row.growth === null && row.current > 0;

              const isAnimating = animatingIndexes.has(index);

              const TrendIcon = positive
                ? ArrowUpRight
                : negative
                  ? ArrowDownRight
                  : Minus;

              const badgeStyle = positive
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300"
                : negative
                  ? "border-red-200 bg-red-50 text-red-600 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-300"
                  : "border-[#dadce0] bg-[#f8f9fa] text-[#5f6368] dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc]";

              const badgeLabel = isNew
                ? "New"
                : row.growth === null
                  ? "—"
                  : `${row.growth > 0 ? "+" : ""}${formatNumber(row.growth)}%`;

              const barWidth =
                row.growth !== null && maxAbsGrowth > 0
                  ? (Math.abs(row.growth) / maxAbsGrowth) * 100
                  : 0;

              return (
                <div
                  key={row.name}
                  className={isAnimating ? "animate-slideDown" : undefined}
                >
                  {/* Category name and growth badge */}
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-[13px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                      {row.name}
                    </span>

                    <div
                      className={`flex shrink-0 items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide tabular-nums ${badgeStyle}`}
                    >
                      <TrendIcon size={12} />
                      <span>{badgeLabel}</span>
                    </div>
                  </div>

                  {/* Diverging growth bar */}
                  <div className="relative grid h-3 grid-cols-2 items-center">
                    {/* Left side: negative growth */}
                    <div className="flex h-full items-center justify-end rounded-l-full bg-[#f1f3f4] dark:bg-white/[0.07]">
                      {negative && (
                        <div
                          className="h-full rounded-l-full bg-red-500 transition-all duration-700 ease-out"
                          style={{ width: `${barWidth}%` }}
                        />
                      )}
                    </div>

                    {/* Right side: positive growth */}
                    <div className="flex h-full items-center justify-start rounded-r-full bg-[#f1f3f4] dark:bg-white/[0.07]">
                      {positive && (
                        <div
                          className="h-full rounded-r-full bg-emerald-500 transition-all duration-700 ease-out"
                          style={{ width: `${barWidth}%` }}
                        />
                      )}
                    </div>

                    {/* Center zero-axis */}
                    <div className="pointer-events-none absolute left-1/2 top-[-4px] z-10 h-5 w-px -translate-x-1/2 bg-[#9aa0a6] dark:bg-white/35" />

                    {/* Neutral marker */}
                    {neutral && (
                      <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gray-400 dark:border-[#161d2e]" />
                    )}
                  </div>

                  {/* Current and previous revenue */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] tracking-wide tabular-nums text-[#9aa0a6] dark:text-[#9aa6bd]">
                    <span>
                      Current:{" "}
                      <span className="font-medium text-[#5f6368] dark:text-[#c3ccdc]">
                        {fmt(row.current)}
                      </span>
                    </span>

                    <span>
                      Previous:{" "}
                      <span className="font-medium text-[#5f6368] dark:text-[#c3ccdc]">
                        {fmt(row.previous)}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Show more / Hide */}
          {loadMoreCategory < rows.length ? (
            <button
              onClick={handleLoadMore}
              className="mx-auto mt-5 flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3 py-1 text-[11px] text-[#3c4043] transition-colors hover:bg-[#f8f9fa] dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10 dark:hover:text-white"
            >
              <ChevronDown size={12} />
              Show {rows.length - loadMoreCategory} more
            </button>
          ) : (
            rows.length > 4 && (
              <button
                onClick={() => setLoadMoreCategory(4)}
                className="mx-auto mt-5 flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300 dark:hover:bg-rose-400/20"
              >
                <ChevronUp size={12} />
                Hide
              </button>
            )
          )}
        </>
      )}

      {/* Slide-down animation */}
      <style jsx>{`
        @keyframes slideDown {
          0% {
            opacity: 0;
            transform: translateY(-8px) scaleY(0.95);
            max-height: 0;
          }
          100% {
            opacity: 1;
            transform: translateY(0) scaleY(1);
            max-height: 100px;
          }
        }

        :global(.animate-slideDown) {
          animation: slideDown 0.35s ease-out forwards;
          overflow: hidden;
        }
      `}</style>
    </ChartCard>
  );
}
