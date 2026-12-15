"use client";

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { CustomTooltipProps } from "@/lib/types/chart";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol, formatCompactCurrency } from "@/utils/helper";
import { HOUR_RANGES } from "@/utils/formatHourReportToday";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  CHART_PALETTE,
  ChartCard,
  ChartTooltipBox,
  getAxisTick,
} from "@/components/dashboardComponents/chartCard";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { Clock } from "lucide-react";

export interface HourlyData {
  hour: string;
  revenue: number;
}

interface HourlyDataProps {
  data: HourlyData[];
}

const CustomTooltip = ({
  active,
  payload,
  label,
  currency,
}: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <ChartTooltipBox
        label={label}
        rows={[
          {
            name: "Revenue",
            color: AREA_COLOR,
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
  ticks: number[];
  formatYAxis: (value: number) => string;
  isSmallScreen: boolean;
  isDark: boolean;
}

const FixedYAxis = ({
  ticks,
  formatYAxis,
  isSmallScreen,
  isDark,
}: FixedYAxisProps) => (
  <div className="relative h-[280px] w-full">
    <div className="absolute inset-y-[10px] right-1 flex flex-col justify-between">
      {ticks
        .slice()
        .reverse()
        .map((tick, index) => (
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
        style={{ color: isDark ? "#aeb8c8" : "#64748b" }}
      >
        Revenue
      </span>
    )}
  </div>
);

/** The one violet the area, its dots and the hover box share. */
const AREA_COLOR = "#8b5cf6";

const clampHour = (value: number): number =>
  Math.max(0, Math.min(23, Math.floor(Number.isNaN(value) ? 0 : value)));

/** Convert a 24‑hour time string (e.g. "14:00") to 12‑hour AM/PM (e.g. "2:00 PM"). */
function toAmPm(hour24: string): string {
  const [h, m] = hour24.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return hour24;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

/**
 * Options for the hour-range dropdown. "Custom" is listed but disabled: it is
 * only ever reached by editing the From / To inputs, matching how the native
 * <option disabled> behaved.
 */
const HOUR_RANGE_OPTIONS = [
  { value: "all", label: "All Day (00:00 – 23:59)" },
  ...HOUR_RANGES.filter((r) => !(r.start === 0 && r.end === 23)).map((r) => ({
    value: `${r.start}-${r.end}`,
    label: r.label,
  })),
  { value: "custom", label: "Custom Time Range", disabled: true },
];

export default function HourlySalesChart({ data }: HourlyDataProps) {
  const { currency } = useCurrency();
  const [selectedRange, setSelectedRange] = useState<{
    start: number;
    end: number;
  } | null>({ start: 10, end: 17 });

  // Custom hour-range inputs
  const [fromHour, setFromHour] = useState(10);
  const [toHour, setToHour] = useState(17);
  const [rangeError, setRangeError] = useState("");

  const applyCustomRange = (from: number, to: number) => {
    if (from > to) {
      setRangeError('"From" hour must be less than or equal to "To" hour.');
      return;
    }
    setRangeError("");
    setSelectedRange({ start: from, end: to });
  };

  const handleFromChange = (raw: number) => {
    const from = clampHour(raw);
    setFromHour(from);
    applyCustomRange(from, toHour);
  };

  const handleToChange = (raw: number) => {
    const to = clampHour(raw);
    setToHour(to);
    applyCustomRange(fromHour, to);
  };

  const handlePresetChange = (val: string) => {
    if (val === "custom") return;
    if (val === "all") {
      setSelectedRange(null);
      setFromHour(0);
      setToHour(23);
      setRangeError("");
      return;
    }
    const [start, end] = val.split("-").map(Number);
    setSelectedRange({ start, end });
    setFromHour(start);
    setToHour(end);
    setRangeError("");
  };

  // Which preset (if any) the active range corresponds to.
  const presetValue = (() => {
    if (!selectedRange) return "all";
    const match = HOUR_RANGES.find(
      (r) => r.start === selectedRange.start && r.end === selectedRange.end,
    );
    return match ? `${match.start}-${match.end}` : "custom";
  })();

  const filteredData = useMemo(() => {
    if (!selectedRange) return data;
    return data.filter((d) => {
      const hour = parseInt(d.hour.split(":")[0], 10);
      return hour >= selectedRange.start && hour <= selectedRange.end;
    });
  }, [data, selectedRange]);

  const formatYAxis = (value: number): string =>
    formatCompactCurrency(value, currency.symbol, currency.locale);

  const maxRevenue = Math.max(...filteredData.map((d) => d.revenue), 0);
  const domainMax =
    maxRevenue === 0 ? 500 : Math.ceil(maxRevenue / 100) * 100 + 100;
  const tickCount = 5;
  const tickStep = Math.ceil(domainMax / tickCount / 100) * 100;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * tickStep);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const container = scrollContainerRef.current;

    if (!container) return;

    setCanScrollLeft(container.scrollLeft > 1);
    setCanScrollRight(
      container.scrollLeft + container.clientWidth < container.scrollWidth - 1,
    );
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;

    if (!container) return;

    const frame = requestAnimationFrame(updateScrollButtons);
    const resizeObserver = new ResizeObserver(updateScrollButtons);
    resizeObserver.observe(container);
    if (container.firstElementChild) {
      resizeObserver.observe(container.firstElementChild);
    }

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [filteredData, updateScrollButtons]);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 200;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
      setTimeout(updateScrollButtons, 300);
    }
  };

  const handleScroll = () => {
    updateScrollButtons();
  };

  const [isDark, setIsDark] = useState(false);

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

  const AXIS_TICK = getAxisTick(isDark);

  const [isSmallScreen, setIsSmallScreen] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");

    const updateScreenSize = () => {
      setIsSmallScreen(mediaQuery.matches);
    };

    updateScreenSize();
    mediaQuery.addEventListener("change", updateScreenSize);

    return () => mediaQuery.removeEventListener("change", updateScreenSize);
  }, []);

  return (
    <ChartCard
      icon={Clock}
      // Violet, matching the area: Tailwind's violet-500 / violet-200 / 50.
      iconColor={AREA_COLOR}
      iconBorder="#ddd6fe"
      iconBg="#f5f3ff"
      title="Hourly Sales Trend"
      info={{
        heading: "Reading this chart",
        body: "Revenue is grouped by hour across the selected date range. For multiple days, each hour combines revenue from that hour across all selected days. The hour range is this card's own filter and remains independent of the date filter at the top of the page. Set From and To for a window the presets do not cover.",
      }}
      subtitle="Revenue distribution by hour across the selected date range"
      controls={
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={presetValue}
              options={HOUR_RANGE_OPTIONS}
              onChange={handlePresetChange}
              className="w-[90px] sm:w-[150px] md:w-[180px] py-1.5 text-[13px]"
              buttonClassName="py-1.5 md:py-2 px-2 md:px-3 text-[11px] md:text-xs rounded-lg tracking-wide"
              menuClassName="w-[200px] sm:w-[280px] sm:min-w-full"
            />

            {/* Vertical divider */}
            <div className="mx-1 h-6 w-px bg-[#dadce0] dark:bg-white/15" />

            {/* Custom From / To hour inputs */}
            <div className="flex items-center gap-1.5">
              <label className="whitespace-nowrap text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                From
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={fromHour || ""}
                onChange={(e) => handleFromChange(Number(e.target.value))}
                className="w-12 md:w-14 rounded-lg border border-[#dadce0] bg-white px-2 py-1.5 md:py-2 text-[11px] md:text-xs text-[#3c4043] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-violet-500 dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]"
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                  }
                }}
                onWheelCapture={(e) => {
                  e.currentTarget.blur();
                }}
                placeholder="e.g. 8"
              />
              <label className="whitespace-nowrap text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                To
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={toHour || ""}
                onChange={(e) => handleToChange(Number(e.target.value))}
                className="w-12 md:w-14 rounded-lg border border-[#dadce0] bg-white px-2 py-1.5 md:py-2 text-[11px] md:text-xs text-[#3c4043] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-violet-500 dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]"
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                  }
                }}
                onWheelCapture={(e) => {
                  e.currentTarget.blur();
                }}
                placeholder="e.g. 16"
              />
            </div>
          </div>

          {rangeError && (
            <p className="text-xs text-red-500 dark:text-red-400">
              {rangeError}
            </p>
          )}
        </div>
      }
    >
      {/* Chart with a fixed Y axis and horizontally scrollable plot. */}
      <div className="flex min-w-0">
        <div className="shrink-0" style={{ width: isSmallScreen ? 60 : 80 }}>
          <FixedYAxis
            ticks={ticks}
            formatYAxis={formatYAxis}
            isSmallScreen={isSmallScreen}
            isDark={isDark}
          />
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Left Arrow Button */}
          {canScrollLeft && (
            <button
              onClick={() => scroll("left")}
              className="absolute left-0 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full border border-[#dadce0] bg-white/95 p-2 text-[#5f6368] transition-colors hover:bg-[#f8f9fa] hover:text-[#3c4043] dark:border-white/15 dark:bg-[#1b2436]/95 dark:text-[#a9b4c7] dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Scroll left"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
          )}

          {/* Right Arrow Button */}
          {canScrollRight && (
            <button
              onClick={() => scroll("right")}
              className="absolute right-0 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full border border-[#dadce0] bg-white/95 p-2 text-[#5f6368] transition-colors hover:bg-[#f8f9fa] hover:text-[#3c4043] dark:border-white/15 dark:bg-[#1b2436]/95 dark:text-[#a9b4c7] dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Scroll right"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          )}

          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="overflow-x-auto overflow-y-hidden pb-2 scrollbar-hide"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            <div style={{ minWidth: Math.max(filteredData.length * 95, 600) }}>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart
                  data={filteredData}
                  margin={{
                    top: 10,
                    right: 34,
                    left: 0,
                    bottom: 0,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="revenueGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={AREA_COLOR}
                        stopOpacity={0.18}
                      />
                      <stop
                        offset="100%"
                        stopColor={AREA_COLOR}
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid vertical={false} stroke={CHART_PALETTE.grid} />

                  <XAxis
                    dataKey="hour"
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                    interval="preserveStartEnd"
                    tick={({
                      x,
                      y,
                      payload,
                    }: {
                      x: number | string;
                      y: number | string;
                      payload: { value: string };
                    }) => {
                      const ampm = toAmPm(payload.value);
                      const yNum = Number(y);
                      return (
                        <text
                          x={x}
                          y={yNum + 8}
                          textAnchor="middle"
                          className="fill-[#5f6368] dark:fill-[#9aa6bd]"
                          fontSize={10}
                        >
                          {payload.value}
                          <tspan
                            fontSize={9}
                            className="fill-[#9aa0a6] dark:fill-[#7b869b]"
                          >
                            {" "}
                            [{ampm}]
                          </tspan>
                        </text>
                      );
                    }}
                  />

                  <YAxis hide ticks={ticks} domain={[0, domainMax]} width={0} />

                  <Tooltip
                    content={<CustomTooltip currency={currency} />}
                    cursor={{
                      stroke: AREA_COLOR,
                      strokeWidth: 1,
                      strokeDasharray: "4 4",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke={AREA_COLOR}
                    strokeWidth={2.5}
                    fill="url(#revenueGradient)"
                    dot={{
                      r: 4,
                      fill: AREA_COLOR,
                      stroke: "#fff",
                      strokeWidth: 2,
                    }}
                    activeDot={{
                      r: 6,
                      fill: AREA_COLOR,
                      stroke: "#fff",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </ChartCard>
  );
}
