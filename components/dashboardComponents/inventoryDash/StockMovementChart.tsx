"use client";

import { useMemo, useState } from "react";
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
import { ChartColumnBig } from "lucide-react";

import { MergedSalesItem } from "@/services/apiInventory";
import { classifySalesVelocity, type Velocity } from "@/lib/salesVelocity";

import {
  CHART_PALETTE,
  ChartCard,
  ChartLegend,
  ChartPager,
  ChartTooltipBox,
} from "../chartCard";

import { formatCompactNumber } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";

const PAGE_SIZE = 8;

const VELOCITY_COLOR: Record<Velocity, string> = {
  fast: "#22c55e",
  normal: "#3b82f6",
  slow: "#f59e0b",
};

interface ChartDataPoint {
  name: string;
  count: number;
  velocity: Velocity;
}

function buildTicks(max: number): number[] {
  const raw = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));

  return Array.from(new Set(raw));
}

// ── Tooltip ──────────────────────────────────────────────────────────────

const CustomTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  label?: string;
  payload?: Payload<ValueType, NameType>[];
}) => {
  if (!active || !payload?.length) return null;

  const point = payload[0]?.payload as ChartDataPoint | undefined;

  if (!point) return null;

  return (
    <ChartTooltipBox
      label={point.name}
      rows={[
        {
          name: "Units sold",
          color: VELOCITY_COLOR[point.velocity],
          value: String(point.count),
        },
        {
          name: "Movement",
          color: VELOCITY_COLOR[point.velocity],
          value:
            point.velocity.charAt(0).toUpperCase() + point.velocity.slice(1),
        },
      ]}
    />
  );
};

// ── Main chart ───────────────────────────────────────────────────────────

export default function StockMovementChart({
  items,
}: {
  items: MergedSalesItem[];
}) {
  const { currency } = useCurrency();
  const [page, setPage] = useState(0);

  const { ranked, byName } = classifySalesVelocity(items);

  // Pagination
  const totalItems = ranked.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);

  const start = currentPage * PAGE_SIZE;

  const chartItems = ranked.slice(start, start + PAGE_SIZE);

  // Keep the same scale across every page.
  const max = Math.max(...ranked.map((item) => item.count), 1);
  const ticks = buildTicks(max);

  // Prepare data for Recharts.
  const chartData = useMemo<ChartDataPoint[]>(
    () =>
      chartItems.map((item) => ({
        name: item.name,
        count: item.count,
        velocity: byName.get(item.name) ?? "normal",
      })),
    [chartItems, byName],
  );

  const isEmpty = chartData.length === 0;

  return (
    <ChartCard
      icon={ChartColumnBig}
      title="Stock Movement Chart"
      info={{
        heading: "Reading this chart",
        body: "Units sold per product over the past 30 days, ranked from highest to lowest. Each point represents a product, and the connecting curve shows how sales volume changes across your product range. Point colors indicate movement velocity: Fast, Normal, or Slow. The chart displays eight products at a time.",
      }}
      subtitle="Product sales distribution · Past 30 days"
      buttons={
        totalPages > 1 && (
          <ChartPager
            first={start + 1}
            last={Math.min(start + PAGE_SIZE, totalItems)}
            total={totalItems}
            onPrev={() => setPage((p) => Math.max(0, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            itemLabel="products"
          />
        )
      }
      className="flex-1"
    >
      {isEmpty ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <ChartColumnBig
              size={24}
              className="text-[#9aa0a6] dark:text-[#9aa6bd]"
            />
          </div>

          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            No stock movement data available
          </p>

          <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            Stock movement data will appear here
          </p>
        </div>
      ) : (
        <>
          <div className="h-[260px] w-full sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{
                  top: 12,
                  right: 16,
                  left: -12,
                  bottom: 8,
                }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke={CHART_PALETTE.grid}
                  strokeDasharray="3 4"
                />

                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  height={45}
                  tick={({ x, y, payload }) => (
                    <text
                      x={x}
                      y={Number(y) + 12}
                      textAnchor="middle"
                      className="fill-[#5f6368] dark:fill-[#9aa6bd]"
                      fontSize={10}
                    >
                      {payload.value.length > 11
                        ? `${payload.value.slice(0, 10)}…`
                        : payload.value}
                    </text>
                  )}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  domain={[0, max]}
                  ticks={ticks}
                  width={48}
                  tick={({ x, y, payload }) => (
                    <text
                      x={Number(x) - 8}
                      y={Number(y) + 4}
                      textAnchor="end"
                      className="fill-[#5f6368] dark:fill-[#9aa6bd]"
                      fontSize={11}
                    >
                      {formatCompactNumber(
                        Number(payload.value),
                        currency.locale,
                      )}
                    </text>
                  )}
                />

                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{
                    stroke: "#94a3b8",
                    strokeDasharray: "4 4",
                  }}
                />

                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#244074"
                  strokeWidth={2.5}
                  connectNulls
                  dot={(props) => {
                    const point = props.payload as ChartDataPoint;
                    const color = VELOCITY_COLOR[point.velocity];

                    return (
                      <circle
                        cx={props.cx}
                        cy={props.cy}
                        r={4}
                        fill={color}
                        stroke="#fff"
                        strokeWidth={2}
                      />
                    );
                  }}
                  activeDot={(props) => {
                    const point = props.payload as ChartDataPoint;
                    const color = VELOCITY_COLOR[point.velocity];

                    return (
                      <circle
                        cx={props.cx}
                        cy={props.cy}
                        r={6}
                        fill={color}
                        stroke="#fff"
                        strokeWidth={2}
                      />
                    );
                  }}
                  animationDuration={700}
                  animationEasing="ease-out"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <ChartLegend
            items={[
              {
                label: "Fast",
                color: VELOCITY_COLOR.fast,
                shape: "dot",
              },
              {
                label: "Normal",
                color: VELOCITY_COLOR.normal,
                shape: "dot",
              },
              {
                label: "Slow",
                color: VELOCITY_COLOR.slow,
                shape: "dot",
              },
            ]}
          />
        </>
      )}
    </ChartCard>
  );
}
