"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type {
  NameType,
  Payload,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";
import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";

import {
  CHART_PALETTE,
  ChartCard,
  ChartLegendEmployee,
  ChartTooltipBox,
  getAxisTick,
  yAxisTitle,
} from "../chartCard";

import RangeBadge from "@/components/ui/RangeBadge";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { HOUR_RANGES } from "@/utils/formatHourReportToday";

export interface StaffDataPoint {
  name: string;
  value: number | null;
}

export interface StaffHourlyData {
  hour: string;
  staff: StaffDataPoint[];
}

interface StaffOrdersChartProps {
  data: StaffHourlyData[];
}

const COLOR_PALETTE = [
  "#a78bfa",
  "#9c2a95",
  "#da2747",
  "#8ecd21",
  "#34d399",
  "#f59e0b",
  "#f472b6",
  "#60a5fa",
  "#fb923c",
  "#22d3ee",
  "#4ade80",
];

export const MAX_STAFF = 8;

const clampHour = (value: number): number =>
  Math.max(0, Math.min(23, Math.floor(Number.isNaN(value) ? 0 : value)));

/** Convert a 24-hour time string to 12-hour AM/PM. */
function toAmPm(hour24: string): string {
  const [h, m] = hour24.split(":").map(Number);

  if (isNaN(h) || isNaN(m)) return hour24;

  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;

  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

/**
 * Same options as the hourly sales trend.
 * Custom is only reached by editing the From / To inputs.
 */
const HOUR_RANGE_OPTIONS = [
  { value: "all", label: "All Day (00:00 – 23:59)" },
  ...HOUR_RANGES.filter((r) => !(r.start === 0 && r.end === 23)).map((r) => ({
    value: `${r.start}-${r.end}`,
    label: r.label,
  })),
  { value: "custom", label: "Custom", disabled: true },
];

// ── Tooltip ───────────────────────────────────────────────────────────────

const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  label?: string;
  payload?: Payload<ValueType, NameType>[];
}) => {
  if (!active || !payload?.length) return null;

  const activeEntries = payload.filter((p) => (p.value as number) > 0);

  if (!activeEntries.length) return null;

  return (
    <ChartTooltipBox
      label={label}
      rows={activeEntries.map((entry) => ({
        name: String(entry.name ?? ""),
        color: (entry.color as string) ?? CHART_PALETTE.blue,
        value: String(entry.value as number),
      }))}
    />
  );
};

// ── Main chart ────────────────────────────────────────────────────────────

export default function StaffSalesChart({ data }: StaffOrdersChartProps) {
  const isEmpty = !data || data.length === 0;

  // All unique staff names from data (already limited to 8 by wrapper).
  const allStaffNames = useMemo(
    () => (data[0]?.staff ?? []).map((s) => s.name),
    [data],
  );

  // Stable color map: employee name → color.
  const colorMap = useMemo(
    () =>
      new Map(
        allStaffNames.map((name, i) => [
          name,
          COLOR_PALETTE[i % COLOR_PALETTE.length],
        ]),
      ),
    [allStaffNames],
  );

  // Selected employees — default to all.
  const [selectedStaff, setSelectedStaff] = useState<string[]>(allStaffNames);

  // Reset employee selection when the underlying data changes.
  useEffect(() => {
    setSelectedStaff(allStaffNames);
  }, [allStaffNames]);

  // ── Employee legend interactions ────────────────────────────────────────

  const toggleStaff = (name: string) => {
    setSelectedStaff((prev) => {
      if (prev.includes(name)) {
        // Always keep at least one employee selected.
        if (prev.length === 1) return prev;

        return prev.filter((staff) => staff !== name);
      }

      return [...prev, name];
    });
  };

  const selectAllStaff = () => {
    setSelectedStaff(allStaffNames);
  };

  // Chart lines only include currently selected employees.
  const staffLines = useMemo(
    () =>
      selectedStaff.map((name) => ({
        key: name,
        color: colorMap.get(name) ?? "#6b7280",
        shape: "line" as const,
      })),
    [selectedStaff, colorMap],
  );

  // Legend always includes every employee so hidden employees
  // can be selected again.
  const legendItems = useMemo(
    () =>
      allStaffNames.map((name) => ({
        key: name,
        color: colorMap.get(name) ?? "#6b7280",
        shape: "line" as const,
        selected: selectedStaff.includes(name),
      })),
    [allStaffNames, selectedStaff, colorMap],
  );

  // ── Hour range ─────────────────────────────────────────────────────────

  const [selectedRange, setSelectedRange] = useState<{
    start: number;
    end: number;
  } | null>({ start: 10, end: 17 });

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

  // Which preset corresponds to the active range.
  const presetValue = (() => {
    if (!selectedRange) return "all";

    const match = HOUR_RANGES.find(
      (r) => r.start === selectedRange.start && r.end === selectedRange.end,
    );

    return match ? `${match.start}-${match.end}` : "custom";
  })();

  // ── Filter chart data ──────────────────────────────────────────────────

  const filteredData = useMemo(() => {
    const inRange = selectedRange
      ? data.filter((d) => {
          const hour = parseInt(d.hour.split(":")[0], 10);

          return hour >= selectedRange.start && hour <= selectedRange.end;
        })
      : data;

    return inRange.map((hourSlot) => ({
      ...hourSlot,
      staff: hourSlot.staff.filter((s) => selectedStaff.includes(s.name)),
    }));
  }, [data, selectedStaff, selectedRange]);

  const displayData = isEmpty
    ? [
        {
          hour: "No Data",
          staff: [{ name: "No Staff", value: 0 }],
        },
      ]
    : filteredData;

  const flatData = displayData.map(({ hour, staff }) => ({
    hour,
    ...Object.fromEntries(staff.map((s) => [s.name, s.value])),
  }));

  // ── Dynamic Y-axis ─────────────────────────────────────────────────────

  const allValues = flatData.flatMap((entry) =>
    Object.entries(entry)
      .filter(([key]) => key !== "hour")
      .map(([, val]) => Number(val) || 0),
  );

  const dataMax = Math.max(...allValues, 0);
  const paddedMax = Math.ceil((dataMax * 1.2) / 10) * 10 || 10;
  const tickStep = Math.max(1, Math.ceil(paddedMax / 5 / 5) * 5);

  const yTicks = Array.from(
    { length: Math.floor(paddedMax / tickStep) + 1 },
    (_, i) => i * tickStep,
  );

  // ── Horizontal chart scrolling ──────────────────────────────────────────

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } =
        scrollContainerRef.current;

      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
    }
  };

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -200 : 200,
        behavior: "smooth",
      });

      setTimeout(updateScrollButtons, 300);
    }
  };

  // ── Theme detection ─────────────────────────────────────────────────────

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

  // ── Screen size detection ───────────────────────────────────────────────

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

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <ChartCard
      icon={TrendingUp}
      iconColor="#16a34a"
      iconBorder="#bbf7d0"
      iconBg="#f0fdf4"
      title="Sales Per Hour by Employee"
      rangeBadge={true}
      info={{
        heading: "Reading this chart",
        body: "Bills taken per hour of the day by each employee, across the date range at the top of the page — so an hour's figure is the total for that hour over every day in the range. Use the hour range to narrow the day, and select employees directly from the chart legend to show or hide their lines.",
      }}
      subtitle="Throughput breakdown across the day per team member."
      controls={
        <div className="flex flex-col items-end gap-1.5">
          <div className="relative flex flex-row items-center gap-2">
            <div className="flex flex-row items-center gap-1.5">
              {/* Hour range filter */}
              <FilterSelect
                value={presetValue}
                options={HOUR_RANGE_OPTIONS}
                onChange={handlePresetChange}
                className="w-[90px] sm:w-[150px] md:w-[180px] py-1.5 text-[11px]"
                buttonClassName="py-1.5 md:py-2 px-2 md:px-3 text-[11px] md:text-xs rounded-lg tracking-wide"
                menuClassName="w-48 max-w-[calc(100vw-2rem)]"
              />

              <div className="mx-1 h-6 w-px bg-[#dadce0] dark:bg-white/15" />

              {/* Custom From / To inputs */}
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

            <div className="absolute right-0 bottom-[-22px] hidden md:block">
              <RangeBadge variant="pill" />
            </div>
          </div>

          {rangeError && (
            <p className="text-xs text-[#d93025] dark:text-[#f87171]">
              {rangeError}
            </p>
          )}
        </div>
      }
    >
      {/* Chart — horizontally scrollable */}
      <div className="relative">
        {canScrollLeft && (
          <button
            onClick={() => scroll("left")}
            className="absolute left-0 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full border border-[#dadce0] bg-white/90 p-2 shadow-sm transition-colors hover:bg-white dark:border-white/15 dark:bg-[#1b2436]"
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-4 w-4 text-gray-600 dark:text-[#a9b4c7]" />
          </button>
        )}

        {canScrollRight && (
          <button
            onClick={() => scroll("right")}
            className="absolute right-0 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full border border-[#dadce0] bg-white/90 p-2 shadow-sm transition-colors hover:bg-white dark:border-white/15 dark:bg-[#1b2436]"
            aria-label="Scroll right"
          >
            <ChevronRight className="h-4 w-4 text-gray-600 dark:text-[#a9b4c7]" />
          </button>
        )}

        <div
          ref={scrollContainerRef}
          onScroll={updateScrollButtons}
          className="overflow-x-auto pb-2 scrollbar-hide"
          style={{
            scrollbarWidth: "none",
            msOverflowStyle: "none",
          }}
        >
          <div
            className="h-55 md:h-75"
            style={{
              minWidth: Math.max(flatData.length * 95, 600),
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={flatData}
                margin={{
                  top: 10,
                  right: 20,
                  left: 10,
                  bottom: 10,
                }}
              >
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
                  }) => (
                    <text
                      x={x}
                      y={Number(y) + 8}
                      textAnchor="middle"
                      className="fill-[#5f6368] dark:fill-[#9aa6bd]"
                      fontSize={isSmallScreen ? 10 : 12}
                    >
                      {payload.value}

                      <tspan
                        fontSize={10}
                        className="fill-[#9aa0a6] dark:fill-[#7b869b]"
                      >
                        {" "}
                        [{toAmPm(payload.value)}]
                      </tspan>
                    </text>
                  )}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    ...AXIS_TICK,
                    fontSize: isSmallScreen ? 10 : 12,
                  }}
                  ticks={yTicks}
                  domain={[0, paddedMax]}
                  width={isSmallScreen ? 40 : 60}
                  label={!isSmallScreen ? yAxisTitle("Bills Taken") : undefined}
                />

                <Tooltip content={<CustomTooltip />} />

                {staffLines.map(({ key, color }) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    stroke={color}
                    strokeWidth={2}
                    dot={{
                      r: 3,
                      fill: color,
                      stroke: color,
                    }}
                    activeDot={{
                      r: 5,
                      fill: color,
                      stroke: "#fff",
                      strokeWidth: 2,
                    }}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive employee legend */}
        {!isEmpty && (
          <ChartLegendEmployee
            items={legendItems}
            onToggle={toggleStaff}
            onSelectAll={selectAllStaff}
          />
        )}
      </div>
    </ChartCard>
  );
}
