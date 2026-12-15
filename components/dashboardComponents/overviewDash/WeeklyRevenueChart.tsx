"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Rectangle,
} from "recharts";
import type { BarShapeProps } from "recharts";

import { useCurrency } from "@/providers/CurrencyContext";
import { CustomTooltipProps, DataPoint } from "@/lib/types/chart";
import { formatCurrencySymbol, formatCompactCurrency } from "@/utils/helper";
import {
  BAR_RADIUS,
  CHART_PALETTE,
  ChartCard,
  ChartTooltipBox,
  getAxisTick,
  yAxisTitle,
} from "@/components/dashboardComponents/chartCard";

import {
  ChartColumnBig,
  Trophy,
  ArrowRight,
  LocateFixed,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { useCallback, useEffect, useRef, useState } from "react";

interface WeeklyRevenueChartProps {
  data: DataPoint[];
  peakDay: string;
  dateRangeLabel: string;
}

const BAR_COLOR_DEFAULT = "#8ab4f8";
const BAR_COLOR_PEAK = CHART_PALETTE.blue;

const CHART_HEIGHT = "h-56 md:h-72";
const BAR_SLOT_WIDTH = 64;

const formatChartDate = (value: string, includeYear = false): string => {
  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(new Date(year, month - 1, day));
};

const CustomTooltip = ({
  active,
  payload,
  label,
  currency,
}: CustomTooltipProps) => {
  if (active && payload?.length) {
    return (
      <ChartTooltipBox
        label={formatChartDate(String(label), true)}
        rows={[
          {
            name: "Revenue",
            color: CHART_PALETTE.blue,
            value: formatCurrencySymbol(
              payload[0].value as number,
              currency.symbol,
              currency.locale,
            ),
          },
        ]}
      />
    );
  }

  return null;
};

interface FixedYAxisProps {
  domainMax: number;
  formatYAxis: (value: number) => string;
  isSmallScreen: boolean;
  isDark: boolean;
}

const FixedYAxis = ({
  domainMax,
  formatYAxis,
  isSmallScreen,
  isDark,
}: FixedYAxisProps) => {
  const ticks = Array.from({ length: 5 }, (_, index) =>
    Math.round((domainMax * (4 - index)) / 4),
  );

  return (
    <div className="relative h-56 w-full md:h-72">
      <div className="absolute inset-y-[10px] right-1 flex flex-col justify-between">
        {ticks.map((tick, index) => (
          <span
            key={index}
            className="whitespace-nowrap text-right leading-none"
            style={{
              fontSize: isSmallScreen ? 10 : 12,
              color: isDark ? "#aeb8c8" : "#64748b",
            }}
          >
            {formatYAxis(tick)}
          </span>
        ))}
      </div>

      {!isSmallScreen && (
        <span
          className="absolute -left-3 top-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-[11px] font-medium"
          style={{
            color: isDark ? "#aeb8c8" : "#64748b",
          }}
        >
          Revenue
        </span>
      )}
    </div>
  );
};

const WeeklyRevenueChart = ({
  data,
  peakDay,
  dateRangeLabel,
}: WeeklyRevenueChartProps) => {
  const { currency } = useCurrency();

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const bestDay = data.find((item) => item.day === peakDay);
  const peakIndex = data.findIndex((item) => item.day === peakDay);

  const bestDayRevenue = bestDay?.revenue ?? 0;
  const hasSales = bestDayRevenue > 0;

  const chartWidth = Math.max(640, data.length * BAR_SLOT_WIDTH);

  const updateScrollButtons = useCallback(() => {
    const container = scrollContainerRef.current;

    if (!container) return;

    setCanScrollLeft(container.scrollLeft > 1);
    setCanScrollRight(
      container.scrollLeft + container.clientWidth < container.scrollWidth - 1,
    );
  }, []);

  const scrollToEdge = (edge: "left" | "right") => {
    const container = scrollContainerRef.current;

    if (!container) return;

    container.scrollTo({
      left: edge === "left" ? 0 : container.scrollWidth,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const container = scrollContainerRef.current;

    if (!container) return;

    updateScrollButtons();

    const resizeObserver = new ResizeObserver(updateScrollButtons);
    resizeObserver.observe(container);
    if (container.firstElementChild) {
      resizeObserver.observe(container.firstElementChild);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [chartWidth, updateScrollButtons]);

  const [isDark, setIsDark] = useState(false);
  const [isSmallScreen, setIsSmallScreen] = useState(false);

  // Keep the chart theme synchronized with the application theme.
  useEffect(() => {
    const updateTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };

    updateTheme();

    const observer = new MutationObserver(updateTheme);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  // Detect smaller screens for responsive axis labels.
  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");

    const updateScreenSize = () => {
      setIsSmallScreen(mediaQuery.matches);
    };

    updateScreenSize();

    mediaQuery.addEventListener("change", updateScreenSize);

    return () => {
      mediaQuery.removeEventListener("change", updateScreenSize);
    };
  }, []);

  const AXIS_TICK = getAxisTick(isDark);

  const yAxisWidth = isSmallScreen ? 55 : 80;
  const yAxisPaneWidth = yAxisWidth + 10 + (isSmallScreen ? 0 : 12);

  const maxRevenue = Math.max(0, ...data.map((item) => item.revenue));

  const domainMax = Math.ceil(maxRevenue / 1000) * 1000 + 2000;

  const formatYAxis = (value: number): string =>
    formatCompactCurrency(value, currency.symbol, currency.locale);

  // Highlight the best-performing day.
  const CustomBar = (props: BarShapeProps) => {
    const barData = data[props.index ?? 0];
    const isPeak = barData?.day === peakDay;

    return (
      <Rectangle
        {...props}
        className={isPeak ? "rz-bar-peak" : "rz-bar"}
        fill={isPeak ? BAR_COLOR_PEAK : BAR_COLOR_DEFAULT}
        radius={BAR_RADIUS}
      />
    );
  };

  // Find the actual rendered peak bar and center it in the viewport.
  // Using its DOM position avoids relying on estimated bar spacing.
  const scrollToBestDay = useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      const container = scrollContainerRef.current;

      if (!container || peakIndex < 0) return;

      const peakBar = container.querySelector<SVGElement>(".rz-bar-peak");

      if (!peakBar) return;

      const barRect = peakBar.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();

      const barCenter =
        barRect.left -
        containerRect.left +
        container.scrollLeft +
        barRect.width / 2;

      const targetScroll = barCenter - container.clientWidth / 2;

      const maxScroll = container.scrollWidth - container.clientWidth;

      container.scrollTo({
        left: Math.max(0, Math.min(targetScroll, maxScroll)),
        behavior,
      });
    },
    [peakIndex],
  );

  // Automatically focus the best-performing day when the chart loads
  // or when the selected date range changes.
  useEffect(() => {
    if (!hasSales || peakIndex < 0) return;

    const frame = requestAnimationFrame(() => {
      scrollToBestDay("smooth");
    });

    return () => cancelAnimationFrame(frame);
  }, [hasSales, peakIndex, data, dateRangeLabel, scrollToBestDay]);

  return (
    <ChartCard
      icon={ChartColumnBig}
      title="Revenue Trend"
      info={{
        heading: "Reading this chart",
        body: `Each bar represents daily revenue during ${dateRangeLabel}. The highlighted bar represents the highest-revenue day in the selected period. Scroll horizontally to explore the full timeline.`,
      }}
      subtitle={`Revenue performance – ${dateRangeLabel}`}
      buttons={
        <button
          type="button"
          onClick={() => scrollToBestDay("smooth")}
          disabled={!hasSales}
          aria-label={`Go to best performing day: ${
            hasSales
              ? `${formatChartDate(peakDay, true)}, ${formatCurrencySymbol(
                  bestDayRevenue,
                  currency.symbol,
                  currency.locale,
                )} revenue`
              : "No sales recorded"
          }`}
          className="group inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 transition-colors hover:border-blue-300 hover:bg-blue-50/60 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-400/30 dark:hover:bg-blue-400/[0.06] cursor-pointer"
        >
          <LocateFixed
            size={14}
            className="shrink-0 text-blue-600 transition-transform group-hover:translate-x-0.5 dark:text-blue-400"
          />
          <span className="hidden text-[11px] font-medium text-slate-500 sm:inline dark:text-slate-400">
            Best day
          </span>

          <span className="hidden h-3 w-px shrink-0 bg-slate-200 sm:block dark:bg-white/10" />

          <span className="truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            {hasSales ? formatChartDate(peakDay, true) : "No sales"}
          </span>

          {/* <span className="hidden shrink-0 text-[11px] font-bold tabular-nums text-slate-900 sm:inline dark:text-white">
            {hasSales
              ? formatCurrencySymbol(
                  bestDayRevenue,
                  currency.symbol,
                  currency.locale,
                )
              : ""}
          </span> */}
        </button>
      }
    >
      <div className="space-y-5">
        <div>
          <div className="flex min-w-0 pb-3 dark:[&_.rz-bar]:fill-[#3a5d91] dark:[&_.rz-bar-peak]:fill-[#8ab4f8]">
            {/* Fixed Y-axis: does not move when the chart scrolls */}
            <div
              className="shrink-0"
              style={{
                width: isSmallScreen ? 60 : 80,
              }}
            >
              <FixedYAxis
                domainMax={domainMax}
                formatYAxis={formatYAxis}
                isSmallScreen={isSmallScreen}
                isDark={isDark}
              />
            </div>

            {/* Horizontally scrollable chart area */}
            <div className="relative min-w-0 flex-1">
              <div
                ref={scrollContainerRef}
                onScroll={updateScrollButtons}
                className="min-w-0 overflow-x-auto overflow-y-hidden scrollbar-hide"
              >
                <div
                  className={CHART_HEIGHT}
                  style={{
                    width: `${chartWidth}px`,
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data}
                      margin={{
                        top: 10,
                        right: 15,
                        left: 0,
                        bottom: 0,
                      }}
                      barCategoryGap="15%"
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke={CHART_PALETTE.grid}
                      />

                      <XAxis
                        dataKey="day"
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                        tickFormatter={(value: string) =>
                          formatChartDate(value)
                        }
                        tick={{
                          ...AXIS_TICK,
                          fontSize: 11,
                        }}
                      />

                      <YAxis hide domain={[0, domainMax]} width={0} />

                      <Tooltip
                        content={<CustomTooltip currency={currency} />}
                        cursor={{
                          fill: CHART_PALETTE.hover,
                        }}
                      />

                      <Bar
                        dataKey="revenue"
                        shape={CustomBar}
                        barSize={36}
                        maxBarSize={42}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {canScrollLeft && (
                <button
                  type="button"
                  onClick={() => scrollToEdge("left")}
                  aria-label="Go to start of revenue chart"
                  className="absolute left-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-white/15 dark:bg-[#1b2436]/95 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <ChevronLeft size={17} />
                </button>
              )}

              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scrollToEdge("right")}
                  aria-label="Go to end of revenue chart"
                  className="absolute right-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-white/15 dark:bg-[#1b2436]/95 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <ChevronRight size={17} />
                </button>
              )}
            </div>
          </div>

          {/* <div className="mt-1 flex justify-end px-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-400 dark:bg-white/[0.03] dark:text-slate-500">
              <span>Scroll horizontally to explore</span>
              <ArrowRight size={12} />
            </div>
          </div> */}
        </div>
      </div>
    </ChartCard>
  );
};

export default WeeklyRevenueChart;
