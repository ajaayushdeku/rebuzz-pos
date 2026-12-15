"use client";

import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol, formatNumber } from "@/utils/helper";
import { ChevronDown, ChevronUp, CreditCard } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import type {
  NameType,
  Payload,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";

import { PaymentMethodRevenue } from "@/services/paymentMethods.client";
import { usePaymentMethods } from "@/hooks/usePaymentMethods";
import {
  ChartCard,
  ChartTooltipBox,
} from "@/components/dashboardComponents/chartCard";
// import RangeBadge from "@/components/ui/RangeBadge";

interface PaymentMethodDataWithColor extends PaymentMethodRevenue {
  color: string;
  percentage: number;
}

interface PaymentMethodsChartProps {
  /** Global date range — resolved by the wrapper from the dashboard filter. */
  startDate?: string;
  endDate?: string;
}

const COLOR_PALETTE = [
  "#14b8a6",
  "#8b5cf6",
  "#60a5fa",
  "#f97316",
  "#34d399",
  "#f87171",
  "#06b6d4",
  "#a78bfa",
  "#ec4899",
  "#f59e0b",
];

const getPaymentMethodLabel = (paymentMethod: string) =>
  paymentMethod === "Qr payment" ? "QR Payment" : paymentMethod;

const CustomTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Payload<ValueType, NameType>[];
}) => {
  const { currency } = useCurrency();

  if (active && payload?.length) {
    const entry = payload[0].payload as PaymentMethodDataWithColor;

    return (
      <ChartTooltipBox
        label={getPaymentMethodLabel(entry.paymentMethod)}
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
            name: "Sales",
            color: entry.color,
            value: formatNumber(entry.transactionCount),
          },
        ]}
      />
    );
  }

  return null;
};

const PaymentMethodsChart = ({
  startDate,
  endDate,
}: PaymentMethodsChartProps) => {
  const { currency } = useCurrency();

  // Suspense query — loading is handled by the page's <Suspense> fallback
  // and errors by the page's <ChartErrorBoundary>.
  const { data = [] } = usePaymentMethods(startDate, endDate);

  const sortedData = useMemo(
    () => [...data].sort((a, b) => b.totalRevenue - a.totalRevenue),
    [data],
  );

  const totalRevenue = useMemo(
    () => sortedData.reduce((sum, entry) => sum + entry.totalRevenue, 0),
    [sortedData],
  );

  const coloredData: PaymentMethodDataWithColor[] = useMemo(
    () =>
      sortedData.map((entry, index) => ({
        ...entry,
        color: COLOR_PALETTE[index % COLOR_PALETTE.length],
        percentage:
          totalRevenue > 0 ? (entry.totalRevenue / totalRevenue) * 100 : 0,
      })),
    [sortedData, totalRevenue],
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

  const formattedTotal = formatCurrencySymbol(
    totalRevenue,
    currency.symbol,
    currency.locale,
  );

  return (
    <ChartCard
      icon={CreditCard}
      iconColor="#059669"
      iconBorder="#a7f3d0"
      iconBg="#ecfdf5"
      title="Payment Methods"
      // rangeBadge={true}
      info={{
        heading: "Reading this chart",
        body: "Each slice represents a payment method's share of total revenue over the selected date range. The center displays total revenue across all payment methods. The list below shows each payment method's individual revenue share, largest first.",
      }}
      subtitle="Revenue split by payment type"
      // controls={
      //   <div className="hidden lg:block">
      //     <RangeBadge variant="pill" />
      //   </div>
      // }
    >
      {data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <CreditCard
              size={24}
              className="text-gray-500 dark:text-[#9aa6bd]"
            />
          </div>

          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            No payment method data found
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
                    nameKey="paymentMethod"
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    isAnimationActive={true}
                    animationDuration={800}
                  >
                    {coloredData.map((entry) => (
                      <Cell
                        key={entry.paymentMethod}
                        fill={entry.color}
                        stroke="none"
                      />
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
              <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa0a6] dark:text-[#9aa6bd]">
                  Total Revenue
                </span>

                <span
                  className="mt-1 max-w-[145px] truncate text-center text-[19px] font-bold tracking-tight text-[#202124] dark:text-white"
                  title={formattedTotal}
                >
                  {formattedTotal}
                </span>

                <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-600 dark:text-emerald-400">
                  Collected
                </span>
              </div>
            </div>
          </div>

          {/* Payment method legend */}
          <div className="relative">
            <div
              ref={scrollRef}
              className="mt-2 h-22 space-y-3 overflow-y-auto px-2 scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {coloredData.map((entry) => (
                <div
                  key={entry.paymentMethod}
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
                      {getPaymentMethodLabel(entry.paymentMethod)}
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

export default PaymentMethodsChart;
