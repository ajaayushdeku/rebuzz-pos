"use client";

import { useEffect, useMemo, useState } from "react";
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
import { ChartColumnBig, Check, Loader2, Search, X } from "lucide-react";

import { CHART_PALETTE, ChartCard, ChartTooltipBox } from "../chartCard";

import type { InventoryItem, MergedSalesItem } from "@/services/apiInventory";

import {
  getStockMovementProducts,
  useStockMovementQueries,
  type StockMovementProduct,
} from "@/hooks/useInventory";

import { classifySalesVelocity, type Velocity } from "@/lib/salesVelocity";

import { formatCompactNumber } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";

const MAX_ITEMS = 8;
const DAY_WIDTH = 60;

const CHART_HEIGHT = 260;
const CHART_HEIGHT_SM = 300;

const CHART_MARGIN_TOP = 14;
const CHART_MARGIN_BOTTOM = 8;
const X_AXIS_HEIGHT = 35;

const LINE_COLORS = [
  "#244074",
  "#a78bfa",
  "#16a34a",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#8b5cf6",
];

const VELOCITY_COLOR: Record<Velocity, string> = {
  fast: "#22c55e",
  normal: "#3b82f6",
  slow: "#f59e0b",
};

interface ChartDataPoint {
  date: string;
  [key: string]: string | number;
}

function getLast30Days(): string[] {
  const dates: string[] = [];
  const today = new Date();

  for (let i = 29; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    dates.push(`${year}-${month}-${day}`);
  }

  return dates;
}

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
  });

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

  const entries = payload.filter((entry) => Number(entry.value ?? 0) > 0);

  if (!entries.length) return null;

  return (
    <ChartTooltipBox
      label={label}
      rows={entries.map((entry) => ({
        name: String(entry.name ?? ""),
        color: String(entry.color ?? CHART_PALETTE.blue),
        value: `${Number(entry.value).toLocaleString()} units`,
      }))}
    />
  );
};

export default function StockMovementChart({
  inventory,
  sales,
}: {
  inventory: InventoryItem[];
  sales: MergedSalesItem[];
}) {
  const { currency } = useCurrency();

  // ── Rank products using existing sales-by-item data ──────────────────

  const { ranked, byName } = classifySalesVelocity(sales);

  const rankedNames = useMemo(() => ranked.map((item) => item.name), [ranked]);

  // ── Flatten parent products and variants ─────────────────────────────

  const allItems = useMemo(() => {
    const flattened = getStockMovementProducts(inventory);

    const inventoryMap = new Map(inventory.map((item) => [item.name, item.id]));

    const rankedProductIds = rankedNames
      .map((name) => inventoryMap.get(name))
      .filter((id): id is string => Boolean(id));

    const rankMap = new Map(rankedProductIds.map((id, index) => [id, index]));

    return [...flattened].sort((a, b) => {
      const rankA = rankMap.get(a.productId);
      const rankB = rankMap.get(b.productId);

      if (rankA !== undefined && rankB !== undefined) {
        return rankA - rankB;
      }

      if (rankA !== undefined) return -1;
      if (rankB !== undefined) return 1;

      return 0;
    });
  }, [inventory, rankedNames]);

  const allItemIds = useMemo(() => allItems.map((item) => item.id), [allItems]);

  // ── Product colors ───────────────────────────────────────────────────

  const colorMap = useMemo(
    () =>
      new Map(
        allItems.map((item, index) => [
          item.id,
          LINE_COLORS[index % LINE_COLORS.length],
        ]),
      ),
    [allItems],
  );

  // ── Product selection ────────────────────────────────────────────────

  const [selectedItems, setSelectedItems] = useState<string[]>(() =>
    allItemIds.slice(0, MAX_ITEMS),
  );

  const [searchQuery, setSearchQuery] = useState("");

  const availableIdsKey = JSON.stringify(allItemIds);

  useEffect(() => {
    setSelectedItems((previous) => {
      const valid = previous
        .filter((id) => allItemIds.includes(id))
        .slice(0, MAX_ITEMS);

      const next = valid.length > 0 ? valid : allItemIds.slice(0, MAX_ITEMS);

      if (
        previous.length === next.length &&
        previous.every((id, index) => id === next[index])
      ) {
        return previous;
      }

      return next;
    });

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableIdsKey]);

  const toggleItem = (id: string) => {
    setSelectedItems((previous) => {
      if (previous.includes(id)) {
        if (previous.length <= 1) return previous;

        return previous.filter((itemId) => itemId !== id);
      }

      if (previous.length >= MAX_ITEMS) return previous;

      return [...previous, id];
    });
  };

  const selectedProducts = useMemo(
    () => allItems.filter((item) => selectedItems.includes(item.id)),
    [allItems, selectedItems],
  );

  // Selected products and variants appear first in the filter row.
  const displayItems = useMemo(
    () => [
      ...selectedProducts,
      ...allItems.filter((item) => !selectedItems.includes(item.id)),
    ],
    [allItems, selectedProducts, selectedItems],
  );

  // ── Search filtering ────────────────────────────────────────────────

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return displayItems;

    return displayItems.filter((item) =>
      item.name.toLowerCase().includes(query),
    );
  }, [displayItems, searchQuery]);

  // ── Fetch history independently for selected products and variants ───

  const historyQueries = useStockMovementQueries(selectedProducts);

  const historyMap = useMemo(
    () =>
      new Map(
        selectedProducts.map((product, index) => [
          product.id,
          historyQueries[index]?.data,
        ]),
      ),
    [selectedProducts, historyQueries],
  );

  const isLoading = historyQueries.some((query) => query.isLoading);
  const isError = historyQueries.some((query) => query.isError);

  const error = historyQueries.find((query) => query.error)?.error;

  // ── Product lines ────────────────────────────────────────────────────

  const productLines = useMemo(
    () =>
      selectedProducts.map((item: StockMovementProduct) => ({
        id: item.id,
        name: item.name,
        color: colorMap.get(item.id) ?? "#64748b",
        velocity: byName.get(item.name) ?? "normal",
      })),
    [selectedProducts, colorMap, byName],
  );

  // ── Chart data ───────────────────────────────────────────────────────

  const dates = useMemo(() => getLast30Days(), []);

  const chartData = useMemo<ChartDataPoint[]>(() => {
    return dates.map((date) => {
      const point: ChartDataPoint = { date };

      for (const product of selectedProducts) {
        const history = historyMap.get(product.id);

        const dailyValue = history?.dailySales?.find(
          (day) => day.date === date,
        )?.quantitySold;

        point[product.id] = Number(dailyValue ?? 0);
      }

      return point;
    });
  }, [dates, selectedProducts, historyMap]);

  // ── Dynamic Y-axis ───────────────────────────────────────────────────

  const maxValue = Math.max(
    1,
    ...chartData.flatMap((point) =>
      selectedProducts.map((item) => Number(point[item.id] ?? 0)),
    ),
  );

  const paddedMax = Math.ceil(maxValue * 1.2);
  const tickStep = Math.max(1, Math.ceil(paddedMax / 5));

  const yTicks = Array.from(
    { length: Math.floor(paddedMax / tickStep) + 1 },
    (_, index) => index * tickStep,
  );

  // ── Fixed Y-axis layout ──────────────────────────────────────────────

  const chartMinWidth = dates.length * DAY_WIDTH;

  const plotHeight =
    CHART_HEIGHT - CHART_MARGIN_TOP - CHART_MARGIN_BOTTOM - X_AXIS_HEIGHT;

  const plotHeightSm =
    CHART_HEIGHT_SM - CHART_MARGIN_TOP - CHART_MARGIN_BOTTOM - X_AXIS_HEIGHT;

  const isEmpty = allItems.length === 0;
  const selectedCount = selectedItems.length;

  return (
    <ChartCard
      icon={ChartColumnBig}
      title="Stock Movement Chart"
      info={{
        heading: "Reading this chart",
        body: "Daily units sold per product or variant over the past 30 days. Each selected item has its own curve. Only selected items have their sales history fetched. You can display up to eight items simultaneously, and at least one item must remain selected.",
      }}
      subtitle="Daily product sales trends · Past 30 days"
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
            Sales trends will appear here once products have been added.
          </p>
        </div>
      ) : (
        <>
          {/* Chart with fixed Y-axis and independently scrollable timeline */}
          <div className="relative w-full">
            <div className="flex w-full">
              {/* Fixed Y-axis */}
              <div className="relative h-[260px] w-[68px] shrink-0 sm:h-[300px]">
                {/* Y-axis title */}
                <span className="absolute left-0 top-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-[#64748b] dark:text-[#9aa6bd]">
                  Sales
                </span>

                {/* Y-axis values */}
                <div
                  className="absolute right-1 top-0 hidden w-[39px] sm:block"
                  style={{
                    top: `${CHART_MARGIN_TOP}px`,
                    height: `${plotHeightSm}px`,
                  }}
                >
                  {yTicks.map((tick) => (
                    <span
                      key={tick}
                      className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-right text-[11px] tabular-nums text-[#5f6368] dark:text-[#9aa6bd]"
                      style={{
                        top: `${((paddedMax - tick) / paddedMax) * 100}%`,
                      }}
                    >
                      {formatCompactNumber(tick, currency.locale)}
                    </span>
                  ))}
                </div>

                <div
                  className="absolute right-1 top-0 w-[39px] sm:hidden"
                  style={{
                    top: `${CHART_MARGIN_TOP}px`,
                    height: `${plotHeight}px`,
                  }}
                >
                  {yTicks.map((tick) => (
                    <span
                      key={tick}
                      className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-right text-[11px] tabular-nums text-[#5f6368] dark:text-[#9aa6bd]"
                      style={{
                        top: `${((paddedMax - tick) / paddedMax) * 100}%`,
                      }}
                    >
                      {formatCompactNumber(tick, currency.locale)}
                    </span>
                  ))}
                </div>
              </div>

              {/* Horizontally scrollable chart */}
              <div className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain  scrollbar-hide [scrollbar-width:thin]">
                <div
                  className="relative h-[260px] sm:h-[300px]"
                  style={{ minWidth: `${chartMinWidth}px` }}
                >
                  {isError ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2">
                      <p className="text-sm text-red-500">
                        Failed to load selected item history.
                      </p>

                      <p className="max-w-full text-center text-xs text-[#9aa0a6]">
                        {error instanceof Error
                          ? error.message
                          : "Please try again."}
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={chartData}
                        margin={{
                          top: CHART_MARGIN_TOP,
                          right: 24,
                          left: 0,
                          bottom: CHART_MARGIN_BOTTOM,
                        }}
                      >
                        <defs>
                          {productLines.map((line) => (
                            <linearGradient
                              key={line.id}
                              id={`stock-line-${line.id}`}
                              x1="0"
                              y1="0"
                              x2="1"
                              y2="0"
                            >
                              <stop
                                offset="0%"
                                stopColor={line.color}
                                stopOpacity={0.55}
                              />
                              <stop
                                offset="50%"
                                stopColor={line.color}
                                stopOpacity={1}
                              />
                              <stop
                                offset="100%"
                                stopColor={line.color}
                                stopOpacity={0.75}
                              />
                            </linearGradient>
                          ))}
                        </defs>

                        <CartesianGrid
                          vertical={false}
                          stroke={CHART_PALETTE.grid}
                          strokeDasharray="3 5"
                        />

                        <XAxis
                          dataKey="date"
                          axisLine={false}
                          tickLine={false}
                          interval={0}
                          minTickGap={0}
                          height={X_AXIS_HEIGHT}
                          tickMargin={8}
                          tickFormatter={formatDate}
                          tick={{
                            fill: "#9aa0a6",
                            fontSize: 10,
                          }}
                        />

                        {/* Hidden Y-axis preserves the chart's scale and grid. */}
                        <YAxis hide domain={[0, paddedMax]} ticks={yTicks} />

                        <Tooltip
                          content={<CustomTooltip />}
                          cursor={{
                            stroke: "#94a3b8",
                            strokeDasharray: "4 4",
                          }}
                        />

                        {productLines.map((line) => (
                          <Line
                            key={line.id}
                            type="monotone"
                            dataKey={line.id}
                            name={line.name}
                            stroke={`url(#stock-line-${line.id})`}
                            strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            connectNulls
                            dot={false}
                            activeDot={{
                              r: 6,
                              fill: line.color,
                              stroke: "#fff",
                              strokeWidth: 2.5,
                              style: {
                                filter: `drop-shadow(0 1px 3px ${line.color}66)`,
                              },
                            }}
                            animationDuration={800}
                            animationEasing="ease-out"
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Loading overlay */}
            {isLoading && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/60 dark:bg-[#111827]/50">
                <div className="flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white px-3 py-2 text-xs text-[#64748b] shadow-sm dark:border-white/10 dark:bg-[#172033] dark:text-[#9aa6bd]">
                  <Loader2 size={15} className="animate-spin" />
                  Loading item history...
                </div>
              </div>
            )}
          </div>

          {/* Product and variant selection footer */}
          <div className="mt-1 border-t border-[#e5e7eb] pt-2 dark:border-white/10">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="min-w-0 flex flex-row items-end">
                {/* Search items */}

                <div className="group relative w-full sm:max-w-[280px]">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-[#9aa0a6] transition-colors group-focus-within:text-[#244074] dark:text-[#8491a8] dark:group-focus-within:text-blue-400"
                  />

                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search products or variants..."
                    aria-label="Search products or variants"
                    className="
        h-9 w-full border-0 border-b border-transparent
        bg-transparent pl-6 pr-7
        text-xs text-[#334155]
        placeholder:text-[#9aa0a6]
        outline-none transition-all duration-200
        focus:border-[#244074]
        focus:ring-0
        dark:text-[#e2e8f0]
        dark:placeholder:text-[#8491a8]
        dark:focus:border-blue-400
      "
                  />

                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="
          absolute right-0 top-1/2
          flex h-5 w-5 -translate-y-1/2
          items-center justify-center rounded-md
          text-[#9aa0a6] transition-colors
          hover:text-gray-600
          dark:hover:text-white
        "
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* {searchQuery.trim() && (
                  <p className=" pl-4  w-full text-[10px] text-[#9aa0a6] dark:text-[#8491a8]">
                    {filteredItems.length}{" "}
                    {filteredItems.length === 1 ? "item" : "items"} found
                  </p>
                )} */}
              </div>

              <div className="flex shrink-0 flex-row items-center gap-2.5">
                <div className="flex items-center gap-1">
                  {Array.from({ length: MAX_ITEMS }).map((_, index) => (
                    <span
                      key={index}
                      className={`h-1.5 w-3 rounded-full transition-colors duration-200 ${
                        index < selectedCount
                          ? "bg-[#244074] dark:bg-blue-400"
                          : "bg-[#e5e7eb] dark:bg-white/10"
                      }`}
                    />
                  ))}
                </div>

                <span className="text-[11px] font-semibold tabular-nums text-[#244074] dark:text-blue-300">
                  {selectedCount} of {MAX_ITEMS}
                </span>
              </div>
            </div>

            {/* Horizontally scrollable item filters */}
            <div className="-mx-1 overflow-x-auto overscroll-x-contain px-1 scrollbar-hide [scrollbar-width:thin]">
              {filteredItems.length > 0 ? (
                <div className="flex w-max min-w-full flex-nowrap gap-2">
                  {filteredItems.map((item) => {
                    const selected = selectedItems.includes(item.id);
                    const velocity = byName.get(item.name) ?? "normal";
                    const color = colorMap.get(item.id) ?? "#64748b";

                    const atLimit = !selected && selectedCount >= MAX_ITEMS;
                    const lastSelected = selected && selectedCount === 1;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        disabled={atLimit || lastSelected}
                        aria-pressed={selected}
                        title={
                          atLimit
                            ? "You can select up to eight items"
                            : lastSelected
                              ? "At least one item must remain selected"
                              : item.name
                        }
                        className={`
                          inline-flex shrink-0 items-center gap-1.5
                          rounded-md px-1.5 py-1
                          text-[11px] font-medium
                          transition-all duration-200
                          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
                          ${
                            selected
                              ? "opacity-100"
                              : "opacity-45 hover:opacity-80"
                          }
                          ${
                            atLimit || lastSelected
                              ? "cursor-not-allowed"
                              : "cursor-pointer hover:bg-gray-100 dark:hover:bg-white/[0.06]"
                          }
                        `}
                      >
                        {/* Selection indicator */}
                        <span
                          className={`
                            flex h-[17px] w-[17px] shrink-0 items-center justify-center
                            rounded-md border transition-all duration-200
                            ${
                              selected
                                ? "border-transparent text-white"
                                : "border-[#d1d5db] bg-white dark:border-white/20 dark:bg-transparent"
                            }
                          `}
                          style={
                            selected ? { backgroundColor: color } : undefined
                          }
                        >
                          {selected && <Check size={11} strokeWidth={3} />}
                        </span>

                        {/* Product or variant name */}
                        <span className="max-w-[150px] truncate">
                          {item.name}
                        </span>

                        {/* Sales velocity */}
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: VELOCITY_COLOR[velocity],
                          }}
                          title={`${velocity} movement`}
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-[72px] w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#e5e7eb] dark:border-white/10">
                  <Search
                    size={17}
                    className="mb-1 text-[#9aa0a6] dark:text-[#8491a8]"
                  />

                  <p className="text-xs font-medium text-[#64748b] dark:text-[#9aa6bd]">
                    No items found
                  </p>

                  <p className="mt-0.5 text-[10px] text-[#9aa0a6] dark:text-[#8491a8]">
                    Try a different product or variant name.
                  </p>
                </div>
              )}
            </div>

            {/* Movement classification legend */}
            <div className="mt-4 flex w-full flex-row items-center justify-between gap-x-4 gap-y-2 border-t border-[#e5e7eb] pt-3 dark:border-white/10">
              <div className="flex flex-row gap-3">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9aa0a6] dark:text-[#7b869b]">
                  Sales velocity
                </span>

                {(
                  [
                    ["Fast", VELOCITY_COLOR.fast],
                    ["Normal", VELOCITY_COLOR.normal],
                    ["Slow", VELOCITY_COLOR.slow],
                  ] as const
                ).map(([label, color]) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: color,
                        boxShadow: `0 0 0 3px ${color}18`,
                      }}
                    />

                    <span className="text-[10px] font-medium text-[#64748b] dark:text-[#9aa6bd]">
                      {label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Selection hint */}
              <p className="mt-1 items-end justify-end text-[10px] text-[#9aa0a6] dark:text-[#7b869b]">
                {selectedCount >= MAX_ITEMS
                  ? "Maximum items selected. Remove one to add another."
                  : `${MAX_ITEMS - selectedCount} more ${
                      MAX_ITEMS - selectedCount === 1 ? "item" : "items"
                    } can be added.`}
              </p>
            </div>
          </div>
        </>
      )}
    </ChartCard>
  );
}
