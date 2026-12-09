"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  BadgePercent,
  ChartNoAxesCombined,
  ChartPie,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
  Layers,
  Medal,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";

import type { AiSectionState } from "@/hooks/useAiSection";
import {
  type TopItemRecommendation,
  type TopItemStrategyType,
  type TopItemsAnalytics,
  type TopItemAnalytics,
} from "@/lib/ai-insights/sections/topItems";

import {
  AiSectionBody,
  CardGrid,
  DismissButton,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
  useMoney,
} from "../parts";

interface TopItemsSectionProps {
  items: TopItemRecommendation[];
  analytics?: TopItemsAnalytics | null;
  state: AiSectionState<TopItemRecommendation>;
  onDismiss: (id: string) => void;
  resultType?: string;
  explanation?: string | null;
  recommendations?: string[];
}

type TrendMode = "daily" | "weekly";

const STRATEGY_TYPE = {
  promotion: {
    icon: BadgePercent,
    label: "Promotion",
    className:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },
  pricing: {
    icon: Tag,
    label: "Pricing",
    className:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  },
  combo: {
    icon: Layers,
    label: "Combo",
    className:
      "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/20 dark:bg-violet-400/10 dark:text-violet-300",
  },
  visibility_upsell: {
    icon: Eye,
    label: "Visibility & Upselling",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
  },
} satisfies Record<
  TopItemStrategyType,
  {
    icon: LucideIcon;
    label: string;
    className: string;
  }
>;

const RANK_STYLES: Record<
  number,
  {
    icon: string;
    badge: string;
    gradient: string;
    border: string;
  }
> = {
  1: {
    icon: "border-amber-300 bg-amber-200/80 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/15 dark:text-amber-300",
    badge:
      "bg-amber-200/80 text-amber-800 border border-amber-800/50 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/50",
    gradient:
      "from-amber-100/90 via-amber-50/50 to-white dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-[#161d2e]",
    border: "border-amber-200/80 dark:border-amber-400/20",
  },
  2: {
    icon: "border-slate-300 bg-slate-200/80 text-slate-700 dark:border-slate-400/25 dark:bg-slate-400/15 dark:text-slate-300",
    badge:
      "bg-slate-200/80 text-slate-700 border border-slate-700/50 dark:bg-slate-400/15 dark:text-slate-300 dark:border-slate-400/50",
    gradient:
      "from-slate-100/90 via-slate-50/50 to-white dark:from-slate-400/[0.12] dark:via-slate-400/[0.04] dark:to-[#161d2e]",
    border: "border-slate-200/90 dark:border-slate-400/20",
  },
  3: {
    icon: "border-orange-300 bg-orange-200/80 text-orange-700 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300",
    badge:
      "bg-orange-200/80 text-orange-800 border border-orange-800/50 dark:bg-orange-400/15 dark:text-orange-300 dark:border-orange-400/50",
    gradient:
      "from-orange-100/90 via-orange-50/50 to-white dark:from-orange-400/[0.12] dark:via-orange-400/[0.04] dark:to-[#161d2e]",
    border: "border-orange-200/80 dark:border-orange-400/20",
  },
};

const DEFAULT_RANK_STYLE = {
  icon: "border-indigo-200 bg-indigo-100 text-indigo-600 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-300",
  badge:
    "bg-indigo-100 text-indigo-700 border border-indigo-700/50 dark:bg-indigo-400/10 dark:text-indigo-300 dark:border-indigo-400/50",
  gradient:
    "from-indigo-50/80 via-white to-white dark:from-indigo-400/[0.055] dark:via-[#161d2e] dark:to-[#161d2e]",
  border: "border-indigo-100/80 dark:border-white/[0.09]",
};

const NOTHING_FLAGGED_GUIDANCE = {
  explanation:
    "Sales were recorded during this period, but ReBuzz IQ couldn't match the sold items with your current menu products. Without reliable product matches, it cannot determine which products performed best.",
  recommendations: [
    "Check that the names of products in your POS sales records match the products listed in your menu.",
    "Review your menu for renamed, duplicated, or inactive products that may affect product matching.",
    "Continue recording sales against your menu products so future analysis has more reliable product-level data.",
  ],
};

const HIGHLIGHT_STYLES: Record<
  TopItemAnalytics["performanceHighlight"]["tone"],
  string
> = {
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
  info: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  warning:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  danger:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300",
  neutral:
    "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-400/20 dark:bg-slate-400/10 dark:text-slate-300",
};

function formatNumber(value: number, decimals = 0) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatComparison(metric: TopItemAnalytics["metrics"]["unitsSold"]) {
  if (!metric.comparisonAvailable || metric.changePercent === null) {
    return null;
  }

  return {
    value: `${metric.changePercent > 0 ? "+" : ""}${formatNumber(metric.changePercent, 1)}%`,
    positive: metric.changePercent > 0,
    negative: metric.changePercent < 0,
  };
}

function ComparisonLabel({
  metric,
  previousLabel = "previous period",
}: {
  metric: TopItemAnalytics["metrics"]["unitsSold"];
  previousLabel?: string;
}) {
  const comparison = formatComparison(metric);

  if (!comparison) {
    return (
      <p className="mt-1 text-[9px] text-[#929baa] dark:text-[#8e9db2]">
        No previous comparison
      </p>
    );
  }

  return (
    <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
          comparison.positive
            ? "text-emerald-600 dark:text-emerald-300"
            : comparison.negative
              ? "text-red-500 dark:text-red-300"
              : "text-[#8b95a5] dark:text-[#9eabc0]"
        }`}
      >
        {comparison.positive ? (
          <ArrowUpRight size={11} />
        ) : comparison.negative ? (
          <ArrowDownRight size={11} />
        ) : null}
        {comparison.value}
      </span>

      {metric.previous !== null && (
        <span className="truncate text-[9px] text-[#929baa] dark:text-[#8e9db2]">
          from {formatNumber(metric.previous, 0)}
        </span>
      )}
      <span className="sr-only">{previousLabel}</span>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
  metric,
  valueClassName = "",
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  metric: TopItemAnalytics["metrics"]["unitsSold"];
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0 px-2.5 py-3 sm:px-3.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
        <Icon size={12} />
        <span>{label}</span>
      </div>

      <p
        className={`truncate text-[13px] font-semibold tabular-nums text-[#303947] dark:text-[#e8ecf4] ${valueClassName}`}
      >
        {value}
      </p>

      <ComparisonLabel metric={metric} />
    </div>
  );
}

function DonutMetric({
  label,
  value,
  description,
  color,
}: {
  label: string;
  value: number;
  description: string;
  color: string;
}) {
  const safeValue = Math.max(0, Math.min(100, value));
  const circumference = 2 * Math.PI * 35;
  const dash = (safeValue / 100) * circumference;

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#e9edf2] bg-white/50 p-3 dark:border-white/[0.07] dark:bg-white/[0.025]">
      <div className="relative h-[76px] w-[76px] shrink-0">
        <svg
          viewBox="0 0 80 80"
          className="h-full w-full -rotate-90"
          aria-label={`${label}: ${formatNumber(value, 1)} percent`}
          role="img"
        >
          <circle
            cx="40"
            cy="40"
            r="35"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            className="text-[#e9edf2] dark:text-white/[0.08]"
          />
          <circle
            cx="40"
            cy="40"
            r="35"
            fill="none"
            stroke={color}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[13px] font-bold tabular-nums text-[#303947] dark:text-[#edf2fa]">
            {formatNumber(value, 1)}%
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-[11px] font-bold text-[#414c5d] dark:text-[#dce4ef]">
          {label}
        </p>
        <p className="mt-1 text-[10px] leading-[1.6] text-[#8993a3] dark:text-[#9ca9bc]">
          {description}
        </p>
      </div>
    </div>
  );
}

function AnalyticsSectionHeader({
  icon: Icon,
  title,
}: {
  icon: LucideIcon;
  title: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-1.5">
      <div className=" mt-0.25 flex shrink-0 items-center justify-center text-blue-500 dark:text-blue-400">
        <Icon size={14} strokeWidth={2.2} />
      </div>

      <div className="min-w-0">
        <h4 className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#303b4c] uppercase dark:text-[#e3eaf4]">
          {title}
        </h4>
      </div>
    </div>
  );
}

function SalesTrend({ analytics }: { analytics: TopItemAnalytics }) {
  const [mode, setMode] = useState<TrendMode>("daily");

  const chartContainerRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(
    () => (mode === "daily" ? analytics.trend.daily : analytics.trend.weekly),
    [analytics.trend.daily, analytics.trend.weekly, mode],
  );

  const maxUnits = Math.max(1, ...chartData.map((point) => point.unitsSold));

  const bestSellingDay = analytics.bestSellingDay;

  const changeMode = (value: TrendMode) => {
    setMode(value);
  };

  return (
    <div className="rounded-xl border border-[#e8ebf1] bg-white/40 p-3.5 dark:border-white/[0.07] dark:bg-white/[0.02] sm:p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AnalyticsSectionHeader
          icon={ChartNoAxesCombined}
          title="Sales trend"
        />

        {/* Daily / Weekly controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {(["daily", "weekly"] as const).map((value) => {
            const active = mode === value;

            return (
              <button
                key={value}
                type="button"
                onClick={() => changeMode(value)}
                aria-pressed={active}
                className={`rounded-full border px-3.5 py-0.75 text-[10px] font-semibold capitalize transition-all duration-200 ${
                  active
                    ? "border-blue-500 bg-blue-500 text-white shadow-sm shadow-blue-600/15 dark:border-blue-400 dark:bg-blue-500 dark:text-white"
                    : "border-[#e6eaf0] bg-white text-[#8490a1] hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 dark:border-white/[0.09] dark:bg-white/[0.025] dark:text-[#9ca9bc] dark:hover:border-blue-400/30 dark:hover:bg-blue-400/[0.07] dark:hover:text-blue-300"
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 ? (
        <>
          <div
            ref={chartContainerRef}
            className="mt-4 min-w-0 overflow-x-auto pb-2"
          >
            <div
              className={`flex h-[140px] items-end ${
                mode === "daily" ? "w-max gap-2" : "w-full gap-2"
              }`}
              style={
                mode === "daily"
                  ? {
                      minWidth: "100%",
                    }
                  : undefined
              }
            >
              {chartData.map((point, index) => {
                const height = Math.max(
                  point.unitsSold > 0 ? 5 : 0,
                  (point.unitsSold / maxUnits) * 100,
                );

                const dateLabel =
                  "date" in point
                    ? formatDate(point.date)
                    : `${formatDate(point.weekStart)} – ${formatDate(point.weekEnd)}`;

                return (
                  <div
                    key={dateLabel}
                    className={`group flex h-full flex-col items-center justify-end ${
                      mode === "daily" ? "w-[30px] shrink-0" : "min-w-0 flex-1"
                    }`}
                    title={`${dateLabel}\nUnits: ${formatNumber(point.unitsSold)}\nRevenue: ${formatNumber(point.revenue, 2)}`}
                  >
                    <div className="mb-1 text-[8px] font-medium text-[#8b95a5] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#aab6c8]">
                      {formatNumber(point.unitsSold)}
                    </div>

                    <div className="relative flex h-full w-full items-end justify-center">
                      <div
                        className={`rounded-t-md bg-blue-500 transition-all duration-300 group-hover:bg-blue-600 dark:bg-blue-400 dark:group-hover:bg-blue-300 ${
                          mode === "daily" ? "w-[23px]" : "w-full max-w-[38px]"
                        }`}
                        style={{ height: `${height}%` }}
                      />
                    </div>

                    <span className="mt-2 whitespace-nowrap text-[8px] text-[#929baa] dark:text-[#8f9db1]">
                      {mode === "daily" ? dateLabel : `W${index + 1}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-sm bg-blue-500 dark:bg-blue-400" />
              <span className="text-[9px] text-[#8b95a5] dark:text-[#9ca9bc]">
                Units sold
              </span>
            </div>

            <span className="text-[9px] text-[#8b95a5] dark:text-[#9ca9bc]">
              Revenue available on each chart point
            </span>
          </div>
        </>
      ) : (
        <div className="mt-4 flex min-h-[100px] items-center justify-center rounded-lg bg-[#f8f9fb] text-[11px] text-[#929baa] dark:bg-white/[0.025] dark:text-[#9ca9bc]">
          No sales trend data available.
        </div>
      )}

      {/* Summary metrics */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-[#f6f7fa] px-3 py-2.5 dark:bg-white/[0.035]">
          <p className="text-[9px] font-medium text-[#929baa] dark:text-[#9ca9bc]">
            Best-selling day
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#414c5d] dark:text-[#e1e8f2]">
            {bestSellingDay
              ? formatDate(bestSellingDay.date)
              : "No sales recorded"}
          </p>
          {bestSellingDay && (
            <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#9ca9bc]">
              {formatNumber(bestSellingDay.unitsSold)} units sold
            </p>
          )}
        </div>

        <div className="rounded-lg bg-[#f6f7fa] px-3 py-2.5 dark:bg-white/[0.035]">
          <p className="text-[9px] font-medium text-[#929baa] dark:text-[#9ca9bc]">
            Average daily sales
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#414c5d] dark:text-[#e1e8f2]">
            {formatNumber(analytics.averageDailyUnitsSold, 1)} units
          </p>
          <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#9ca9bc]">
            Across {analytics.trend.daily.length} calendar days
          </p>
        </div>
      </div>
    </div>
  );
}

function AnalyticsPanel({ analytics }: { analytics: TopItemAnalytics }) {
  const averagePrice = analytics.metrics.averageSellingPrice;
  const revenueShare = analytics.metrics.revenueSharePct;
  const profitMargin = analytics.metrics.profitMarginPct;

  return (
    <div className="space-y-3">
      <AnalyticsSectionHeader icon={ChartPie} title="Performance breakdown" />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <DonutMetric
          label="Revenue share"
          value={revenueShare.current}
          description="Share of total business revenue"
          color="#6386d8"
        />

        <DonutMetric
          label="Profit margin"
          value={profitMargin.current}
          description="Net profit as a share of product revenue"
          color="#22a477"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e9edf2] bg-white/40 px-3 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.02]">
        <div>
          <p className="text-[9px] text-[#929baa] dark:text-[#9ca9bc]">
            Average selling price
          </p>
          <p className="mt-0.5 text-[12px] font-semibold text-[#414c5d] dark:text-[#e1e8f2]">
            {averagePrice.current.toLocaleString("en-US", {
              maximumFractionDigits: 2,
            })}
          </p>
        </div>

        <div className="text-right">
          <p className="text-[9px] text-[#929baa] dark:text-[#9ca9bc]">
            Previous average price
          </p>
          <p className="mt-0.5 text-[12px] font-semibold text-[#414c5d] dark:text-[#e1e8f2]">
            {averagePrice.previous !== null
              ? averagePrice.previous.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })
              : "Unavailable"}
          </p>
        </div>
      </div>
    </div>
  );
}

function ProductAnalytics({ analytics }: { analytics?: TopItemAnalytics }) {
  if (!analytics) {
    return (
      <div className="rounded-xl border border-dashed border-[#dce2eb] bg-white/30 px-4 py-5 text-center dark:border-white/[0.09] dark:bg-white/[0.015]">
        <Info
          size={17}
          className="mx-auto mb-2 text-[#9aa5b5] dark:text-[#8e9db2]"
        />
        <p className="text-[11px] font-medium text-[#788497] dark:text-[#a6b3c7]">
          Additional analytics are not available for this product.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <AnalyticsPanel analytics={analytics} />
      <SalesTrend analytics={analytics} />
    </div>
  );
}

export default function TopItemsSection({
  items,
  analytics,
  state,
  onDismiss,
  resultType,
  explanation,
  recommendations = [],
}: TopItemsSectionProps) {
  const money = useMoney();
  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  const [isExpanded, setIsExpanded] = useState(true);

  const analyticsByItemId = useMemo(
    () => new Map((analytics?.items ?? []).map((item) => [item.itemId, item])),
    [analytics?.items],
  );

  const showAiGuidance =
    resultType === "empty_state_guidance" && Boolean(explanation);

  const reason =
    state.data?.reason ??
    (typeof state.data?.extra?.reason === "string"
      ? state.data.extra.reason
      : undefined);

  const showPredefinedGuidance = reason === "NOTHING_FLAGGED";
  const hasGuidance = showAiGuidance || showPredefinedGuidance;

  const guidance = showPredefinedGuidance
    ? NOTHING_FLAGGED_GUIDANCE
    : {
        explanation: explanation ?? "",
        recommendations,
      };

  return (
    <section>
      <SectionHeader
        icon={Trophy}
        iconClassName="border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-300"
        title="Top Items"
        subtitle="Your best-performing products and ways to grow their sales"
        info={{
          heading: "How products are ranked",
          body: "Products are ranked using a combined performance score: net profit contributes 45%, units sold 35%, and revenue 20%. ReBuzz IQ then suggests practical ways to build on each product's success.",
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {items.length > 0 && isBodyExpanded && (
              <>
                <SectionRefreshButton
                  state={state}
                  textClassName="border-indigo-300 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-400/20"
                />

                <SectionMoreButton
                  state={state}
                  textClassName="border-indigo-300 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-400/20"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => setIsBodyExpanded((prev) => !prev)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
              title={isBodyExpanded ? "Collapse section" : "Expand section"}
              className="
                inline-flex shrink-0 items-center justify-center
                rounded-lg border border-[#e2e6ed]
                bg-white p-2 text-[#737b89]
                transition-all duration-200
                hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-indigo-400/80
                dark:hover:bg-indigo-400/10 dark:hover:text-indigo-300
              "
            >
              {isBodyExpanded ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>
          </div>
        }
      />

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          isBodyExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {hasGuidance ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-indigo-200/70 bg-gradient-to-b from-indigo-50/70 via-white to-white p-4 dark:border-indigo-400/[0.14] dark:from-indigo-400/[0.08] dark:via-[#161d2e] dark:to-[#161d2e] sm:p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                  {showAiGuidance ? <Sparkles size={20} /> : <Info size={20} />}
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-indigo-600 dark:text-indigo-300">
                    {showAiGuidance ? "AI guidance" : "Data guidance"}
                  </p>
                  <h3 className="mt-0.5 text-[14px] font-semibold text-[#252f40] dark:text-[#edf1f8]">
                    {showAiGuidance
                      ? "Let's discover your best-performing products"
                      : "Let's improve your product data"}
                  </h3>
                </div>
              </div>

              <p className="mt-4 text-[12px] leading-[1.75] text-[#596779] dark:text-[#b8c4d5]">
                {guidance.explanation}
              </p>

              {guidance.recommendations.length > 0 && (
                <div className="mt-4 rounded-xl border border-indigo-200/60 bg-indigo-50/40 p-3.5 dark:border-indigo-400/[0.12] dark:bg-indigo-400/[0.035]">
                  <div className="mb-3 flex items-center gap-2">
                    <CheckCircle2
                      size={14}
                      className="shrink-0 text-indigo-600 dark:text-indigo-300"
                    />
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-800 dark:text-indigo-300">
                      {showAiGuidance
                        ? "Ways to improve future analysis"
                        : "What you can check"}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {guidance.recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400 dark:bg-indigo-300" />
                        <p className="text-[12px] leading-[1.7] text-[#596779] dark:text-[#b8c4d5]">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-indigo-200/60 pt-3 dark:border-indigo-400/[0.12]">
                <p className="text-[10px] text-[#7c8798] dark:text-[#9eacc0]">
                  {showAiGuidance
                    ? "Better product data leads to more meaningful insights"
                    : "Accurate product records help improve future analysis"}
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100/80 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                  {showAiGuidance ? (
                    <>
                      <Sparkles size={11} />
                      ReBuzz IQ · AI Guidance
                    </>
                  ) : (
                    <>
                      <Info size={11} />
                      ReBuzz IQ · Data Guidance
                    </>
                  )}
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="list"
              noSalesMessage="There are no sales in this period to rank your products."
              emptyMessage="No top products to display right now."
            >
              <CardGrid>
                {items.map((item) => {
                  const rankStyle =
                    RANK_STYLES[item.rank] ?? DEFAULT_RANK_STYLE;

                  const itemAnalytics = analyticsByItemId.get(item.id);

                  const highlight = itemAnalytics?.performanceHighlight;

                  return (
                    <article
                      key={item.id}
                      className={`relative isolate flex h-full flex-col overflow-hidden rounded-2xl border bg-gradient-to-b ${rankStyle.border} ${rankStyle.gradient}`}
                    >
                      {/* Product header */}
                      <div className="flex items-start gap-3 p-4 sm:p-5">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${rankStyle.icon}`}
                        >
                          {item.rank <= 3 ? (
                            <Medal size={22} />
                          ) : (
                            <Trophy size={21} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] ${rankStyle.badge}`}
                            >
                              Rank #{item.rank}
                            </span>

                            {highlight && (
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-semibold ${HIGHLIGHT_STYLES[highlight.tone]}`}
                              >
                                {highlight.label}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <h3 className="text-[16px] font-bold leading-snug tracking-[-0.35px] text-[#202938] dark:text-[#edf2fa]">
                              {item.name}
                            </h3>

                            {item.category && (
                              <p className="truncate text-[11px] text-gray-600/80 dark:text-[#9ca9bc]">
                                {item.category}
                              </p>
                            )}
                          </div>
                        </div>

                        <DismissButton
                          label="this product"
                          onClick={() => onDismiss(item.id)}
                          className="shrink-0"
                        />
                      </div>

                      {/* Main performance metrics */}
                      <div className="mx-4 grid grid-cols-3 overflow-hidden rounded-xl border border-[#e8ebf1] bg-white/45 dark:border-white/[0.08] dark:bg-white/[0.025] sm:mx-5">
                        {itemAnalytics ? (
                          <>
                            <MetricCard
                              label="Units sold"
                              value={formatNumber(item.units)}
                              icon={ShoppingBag}
                              metric={itemAnalytics.metrics.unitsSold}
                            />

                            <div className="border-x border-[#e8ebf1] dark:border-white/[0.08]">
                              <MetricCard
                                label="Revenue"
                                value={money(item.revenue)}
                                icon={TrendingUp}
                                metric={itemAnalytics.metrics.revenue}
                              />
                            </div>

                            <MetricCard
                              label="Net profit"
                              value={money(item.netProfit)}
                              icon={Sparkles}
                              metric={itemAnalytics.metrics.netProfit}
                              valueClassName={
                                item.netProfit >= 0
                                  ? "text-emerald-600 dark:text-emerald-300"
                                  : "text-red-500 dark:text-red-300"
                              }
                            />
                          </>
                        ) : (
                          <>
                            <div className="min-w-0 px-2.5 py-3 sm:px-3.5">
                              <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
                                <ShoppingBag size={12} />
                                <span>Units sold</span>
                              </div>
                              <p className="truncate text-[13px] font-semibold tabular-nums text-[#303947] dark:text-[#e8ecf4]">
                                {formatNumber(item.units)}
                              </p>
                            </div>

                            <div className="min-w-0 border-x border-[#e8ebf1] px-2.5 py-3 dark:border-white/[0.08] sm:px-3.5">
                              <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
                                <TrendingUp size={12} />
                                <span>Revenue</span>
                              </div>
                              <p className="truncate text-[13px] font-semibold tabular-nums text-[#303947] dark:text-[#e8ecf4]">
                                {money(item.revenue)}
                              </p>
                            </div>

                            <div className="min-w-0 px-2.5 py-3 sm:px-3.5">
                              <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
                                <Sparkles size={12} />
                                <span>Net profit</span>
                              </div>
                              <p
                                className={`truncate text-[13px] font-semibold tabular-nums ${
                                  item.netProfit >= 0
                                    ? "text-emerald-600 dark:text-emerald-300"
                                    : "text-red-500 dark:text-red-300"
                                }`}
                              >
                                {money(item.netProfit)}
                              </p>
                            </div>
                          </>
                        )}
                      </div>

                      {/* System-generated analytics */}
                      <div className="space-y-4 px-4 pt-4 sm:px-5">
                        <ProductAnalytics analytics={itemAnalytics} />
                      </div>

                      {/* AI growth strategies */}
                      <div className="mt-4 border-t border-[#e9edf2] px-4 py-2 dark:border-white/[0.07] sm:px-5 sm:py-3">
                        {(() => {
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => setIsExpanded((prev) => !prev)}
                                aria-expanded={isExpanded}
                                className="group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 -mx-2 text-left transition-all duration-200 hover:bg-blue-50/70 active:bg-blue-100/70 dark:hover:bg-blue-400/[0.06] dark:active:bg-blue-400/[0.1]"
                              >
                                <Sparkles
                                  size={14}
                                  strokeWidth={2.2}
                                  className="shrink-0 text-blue-500 transition-colors duration-200 group-hover:text-blue-600 dark:text-blue-400 dark:group-hover:text-blue-300"
                                />

                                <span className="min-w-0 flex-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#303b4c] dark:text-[#e3eaf4]">
                                  Ways to grow this product
                                </span>

                                <span className="rounded-full bg-[#f1f4f8] px-2 py-0.5 text-[9px] font-semibold text-[#788497] dark:bg-white/[0.06] dark:text-[#aab7c9]">
                                  {item.strategies.length}
                                </span>

                                <ChevronDown
                                  size={14}
                                  className={`shrink-0 text-[#8994a5] transition-all duration-200 group-hover:text-blue-600 dark:text-[#9ca9bc] dark:group-hover:text-blue-300 ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                />
                              </button>

                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                                  isExpanded
                                    ? "mt-3 grid-rows-[1fr] opacity-100"
                                    : "mt-0 grid-rows-[0fr] opacity-0"
                                }`}
                              >
                                <div className="min-h-0 overflow-hidden">
                                  <div className="space-y-1.5">
                                    {item.strategies.map((strategy, index) => {
                                      const config =
                                        STRATEGY_TYPE[strategy.type];

                                      if (!config) return null;

                                      const Icon = config.icon;

                                      return (
                                        <div
                                          key={`${item.id}-${strategy.type}-${index}`}
                                          className="rounded-lg border border-[#e9edf2] bg-white/40 px-3 py-2.5 transition-colors hover:bg-white/80 dark:border-white/[0.06] dark:bg-white/[0.015] dark:hover:bg-white/[0.04]"
                                        >
                                          <div className="flex min-w-0 items-center gap-2">
                                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                                              <span
                                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${config.className}`}
                                              >
                                                <Icon size={12} />
                                                {config.label}
                                              </span>

                                              <h5 className="min-w-0 text-[11px] font-semibold leading-snug text-[#303b4c] dark:text-[#e3eaf4]">
                                                {strategy.title}
                                              </h5>
                                            </div>
                                          </div>

                                          <p className="mt-1.5 pl-1 text-[10px] leading-[1.6] text-[#788497] dark:text-[#aab7c9]">
                                            {strategy.description}
                                          </p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </article>
                  );
                })}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
