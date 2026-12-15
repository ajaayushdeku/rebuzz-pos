"use client";

import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol, formatNumber } from "@/utils/helper";
import { ChevronDown, ChartPie, ChevronUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useSalesByCategory } from "@/hooks/useSalesByCategory";
import type {
  NameType,
  Payload,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";
import {
  ChartCard,
  ChartTooltipBox,
} from "@/components/dashboardComponents/chartCard";
// import RangeBadge from "@/components/ui/RangeBadge";

export interface CategorySalesData {
  name: string;
  totalSales: number;
  totalRevenue: number;
  netProfit: number;
}

interface CategorySalesDataWithColor extends CategorySalesData {
  color: string;
  percentage: number;
}

interface SalesCategoryChartProps {
  startDate?: string;
  endDate?: string;
}

const COLOR_PALETTE = [
  "#8b5cf6",
  "#60a5fa",
  "#f97316",
  "#14b8a6",
  "#f87171",
  "#06b6d4",
  "#a78bfa",
  "#ec4899",
  "#34d399",
  "#f59e0b",
];

const CustomTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Payload<ValueType, NameType>[];
}) => {
  const { currency } = useCurrency();

  if (active && payload?.length) {
    const entry = payload[0].payload as CategorySalesDataWithColor;

    return (
      <ChartTooltipBox
        label={entry.name}
        rows={[
          {
            name: "Share",
            color: entry.color,
            value: `${entry.percentage.toFixed(1)}%`,
          },
          {
            name: "Revenue",
            color: entry.color,
            value: formatCurrencySymbol(
              entry.totalRevenue,
              currency.symbol,
              currency.locale,
            ),
          },
          {
            name: "Items sold",
            color: entry.color,
            value: formatNumber(entry.totalSales),
          },
        ]}
      />
    );
  }

  return null;
};

const SalesCategoryChart = ({
  startDate,
  endDate,
}: SalesCategoryChartProps) => {
  const { currency } = useCurrency();

  const { data = [] } = useSalesByCategory(startDate, endDate);

  const sorted = useMemo(
    () =>
      [...data]
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .map((entry) => ({
          ...entry,
          name: entry.name === "No Category" ? "Uncategorized" : entry.name,
        })),
    [data],
  );

  const totalRevenue = useMemo(
    () => sorted.reduce((sum, entry) => sum + entry.totalRevenue, 0),
    [sorted],
  );

  const coloredData: CategorySalesDataWithColor[] = useMemo(
    () =>
      sorted.map((entry, index) => ({
        ...entry,
        color: COLOR_PALETTE[index % COLOR_PALETTE.length],
        percentage:
          totalRevenue > 0 ? (entry.totalRevenue / totalRevenue) * 100 : 0,
      })),
    [sorted, totalRevenue],
  );

  const topCategory = coloredData[0];

  const formattedTopRevenue = formatCurrencySymbol(
    topCategory?.totalRevenue ?? 0,
    currency.symbol,
    currency.locale,
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollHint, setShowScrollHint] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateScrollHint = () => {
      const canScroll = el.scrollHeight > el.clientHeight;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;

      setShowScrollHint(canScroll && !atBottom);
    };

    updateScrollHint();

    el.addEventListener("scroll", updateScrollHint);
    window.addEventListener("resize", updateScrollHint);

    return () => {
      el.removeEventListener("scroll", updateScrollHint);
      window.removeEventListener("resize", updateScrollHint);
    };
  }, [coloredData]);

  return (
    <ChartCard
      icon={ChartPie}
      iconColor="#0284c7"
      iconBorder="#bae6fd"
      iconBg="#f0f9ff"
      title="Sales by Category"
      // rangeBadge={true}
      info={{
        heading: "Reading this chart",
        body: "Each slice represents a category's share of total revenue over the selected date range. The center displays total revenue across all categories. The list below shows each category's individual revenue share, largest first.",
      }}
      subtitle="Revenue share across product categories"
      // controls={
      //   <div className="hidden lg:block">
      //     <RangeBadge variant="pill" />
      //   </div>
      // }
    >
      {data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <ChartPie size={24} className="text-gray-500 dark:text-[#9aa6bd]" />
          </div>

          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            No category data found
          </p>

          <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            No sales recorded for the selected date range
          </p>
        </div>
      ) : (
        <div>
          {/* Donut chart with center statistics */}
          <div className="flex items-center justify-center py-2">
            <div className="relative h-[210px] w-full max-w-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={coloredData}
                    cx="50%"
                    cy="50%"
                    innerRadius={66}
                    outerRadius={94}
                    paddingAngle={3}
                    cornerRadius={5}
                    dataKey="totalRevenue"
                    nameKey="name"
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    isAnimationActive={true}
                    animationDuration={800}
                  >
                    {coloredData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>

                  <Tooltip
                    content={<CustomTooltip />}
                    wrapperStyle={{
                      outline: "none",
                      zIndex: 20,
                      pointerEvents: "none",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center content */}
              <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center px-3">
                {topCategory ? (
                  <>
                    <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#9aa0a6] dark:text-[#9aa6bd]">
                      Top Category
                    </span>

                    <span
                      className="mt-1 max-w-[145px] truncate text-center text-[15px] font-bold text-[#202124] dark:text-white"
                      title={topCategory.name}
                    >
                      {topCategory.name}
                    </span>

                    <span
                      className=" text-[21px] font-bold tracking-tight"
                      style={{ color: topCategory.color }}
                    >
                      {topCategory.percentage.toFixed(1)}%
                    </span>

                    <span className=" text-[10px] text-[#80868b] dark:text-[#9aa6bd]">
                      of total revenue
                    </span>

                    {/* <span
                      className="mt-1 max-w-[145px] truncate text-[11px] font-semibold text-[#5f6368] dark:text-[#c3ccdc]"
                      title={formattedTopRevenue}
                    >
                      {formattedTopRevenue}
                    </span> */}
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* Category legend */}
          <div className="relative">
            <div
              ref={scrollRef}
              className="mt-2 h-22 space-y-3 overflow-y-auto px-2 scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {coloredData.map((entry) => (
                <div
                  key={entry.name}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 flex-shrink items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: entry.color,
                      }}
                    />

                    <span className="truncate text-xs text-[#3c4043] dark:text-[#c3ccdc]">
                      {entry.name}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="h-1.5 w-30 overflow-hidden rounded-full bg-[#f1f3f4] dark:bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${entry.percentage}%`,
                          backgroundColor: entry.color,
                          opacity: 0.85,
                        }}
                      />
                    </div>

                    <span className="w-11 shrink-0 text-right text-[11px] tabular-nums text-[#5f6368] dark:text-[#9aa6bd]">
                      {entry.percentage > 0 && entry.percentage < 0.1
                        ? "<0.1"
                        : entry.percentage.toFixed(1)}
                      %
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pointer-events-none absolute bottom-[-15px] left-0 right-0 flex justify-center pb-1 pt-8">
              {showScrollHint ? (
                <ChevronDown className="h-4 w-4 animate-bounce text-[#9aa0a6] dark:text-[#7b869b]" />
              ) : (
                <ChevronUp className="h-4 w-4 animate-bounce text-[#9aa0a6] dark:text-[#7b869b]" />
              )}
            </div>
          </div>
        </div>
      )}
    </ChartCard>
  );
};

export default SalesCategoryChart;
