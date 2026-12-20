"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Eye,
  Minus,
  PackageCheck,
  PackagePlus,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import type { InventoryItem, MergedSalesItem } from "@/services/apiInventory";

import { ChartCard } from "../chartCard";
import { useInventoryRestock } from "@/hooks/useInventoryRestock";
import { useInvalidateInventory } from "@/hooks/useInventory";

import type {
  InventoryRestockSuggestion,
  RestockReceiptProgress,
} from "@/services/apiInventoryRestock.client";

import RestockReceivingModal from "./RestockReceivingModal";

type Priority = "High" | "Medium" | "Low";

const priorityStyles: Record<Priority, string> = {
  High: "border-red-200 bg-red-50 text-red-600 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
  Medium:
    "border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
  Low: "border-gray-200 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400",
};

const progressStyles = {
  pending: {
    label: "Awaiting delivery",
    color: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
  },
  partially_completed: {
    label: "Partially received",
    color: "bg-blue-500",
    text: "text-blue-600 dark:text-blue-400",
  },
  completed: {
    label: "Fully received",
    color: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
  },
};

function formatPriority(
  priority: InventoryRestockSuggestion["priority"],
): Priority {
  return (priority.charAt(0).toUpperCase() + priority.slice(1)) as Priority;
}

function getReceiptProgress(
  stockUnitId: string,
  receiptProgress: RestockReceiptProgress[],
) {
  return receiptProgress.find(
    (progress) => progress.stockUnitId === stockUnitId,
  );
}

function getTrendDetails(trend: InventoryRestockSuggestion["demandTrend"]) {
  switch (trend) {
    case "increasing":
      return {
        label: "Increasing demand",
        icon: TrendingUp,
        color: "text-emerald-600 dark:text-emerald-400",
      };

    case "decreasing":
      return {
        label: "Decreasing demand",
        icon: TrendingDown,
        color: "text-orange-600 dark:text-orange-400",
      };

    case "stable":
      return {
        label: "Stable demand",
        icon: Activity,
        color: "text-blue-600 dark:text-blue-400",
      };

    default:
      return {
        label: "Limited sales data",
        icon: Minus,
        color: "text-gray-500 dark:text-gray-400",
      };
  }
}

function RecommendationRow({
  item,
  receiptProgress,
  onSelect,
}: {
  item: InventoryRestockSuggestion;
  receiptProgress: RestockReceiptProgress[];
  onSelect: (item: InventoryRestockSuggestion) => void;
}) {
  const isWatchlist = item.type === "high_demand_watchlist";
  const priority = formatPriority(item.priority);

  const progress = isWatchlist
    ? undefined
    : getReceiptProgress(item.stockUnitId, receiptProgress);

  const received = progress?.receivedQuantity ?? 0;
  const remaining = progress?.remainingQuantity ?? item.suggestedRestock;
  const status = progress?.status ?? "pending";

  const percentage = isWatchlist
    ? 0
    : Math.min((received / item.suggestedRestock) * 100, 100);

  const statusStyle = progressStyles[status];
  const trend = getTrendDetails(item.demandTrend);
  const TrendIcon = trend.icon;

  return (
    <div className="border-b border-[#edf0f4] py-3 last:border-b-0 dark:border-white/10">
      {/* Desktop and large tablet layout */}
      <div className="hidden lg:flex lg:items-center lg:gap-3.5">
        {/* Product */}
        <div className="flex min-w-0 items-center gap-2.5 lg:w-[25%] lg:shrink-0">
          {/* <div
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
              isWatchlist
                ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-400"
                : "bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300"
            }`}
          >
            {isWatchlist ? <Eye size={15} /> : <Package size={15} />}
          </div> */}
          <div className="flex size-4 shrink-0 items-center justify-center">
            <span
              className={`size-3 rounded-full ${
                isWatchlist
                  ? "bg-indigo-500 dark:bg-indigo-400"
                  : "bg-[#244074] dark:bg-blue-400"
              }`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-[13px] font-semibold text-[#303746] dark:text-[#e8ecf4]">
                {item.name}
              </p>

              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                  isWatchlist
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-400"
                    : priorityStyles[priority]
                }`}
              >
                {isWatchlist ? "Watchlist" : priority}
              </span>
            </div>

            <p className="mt-0.5 text-[10px] text-[#89909c] dark:text-[#8996aa]">
              {isWatchlist ? "Demand monitoring" : "Restock recommendation"}
            </p>
          </div>
        </div>

        {/* Stock metrics */}
        <div className="grid grid-cols-3 gap-3 lg:w-[27%] lg:shrink-0">
          <div>
            <p className="text-[10px] text-[#89909c] dark:text-[#8996aa]">
              In stock
            </p>
            <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-[#303746] dark:text-[#e8ecf4]">
              {item.inStock}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-[#89909c] dark:text-[#8996aa]">
              Minimum
            </p>
            <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-[#303746] dark:text-[#e8ecf4]">
              {item.lowStock}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-[#89909c] dark:text-[#8996aa]">
              {isWatchlist ? "Action" : "Suggested"}
            </p>
            <p
              className={`mt-0.5 text-[12px] font-semibold tabular-nums ${
                isWatchlist
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-[#244074] dark:text-blue-300"
              }`}
            >
              {isWatchlist ? "Monitor" : `+${item.suggestedRestock}`}
            </p>
          </div>
        </div>

        {/* AI insight */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold ${trend.color}`}
            >
              <TrendIcon size={11} />
              {trend.label}
            </span>

            {item.eventImpact.eventName && (
              <span className="truncate text-[10px] text-amber-600 dark:text-amber-400">
                <Sparkles size={10} className="mr-0.5 inline" />
                {item.eventImpact.eventName}
              </span>
            )}
          </div>

          <p className="line-clamp-1 text-[11px] leading-relaxed text-[#697586] dark:text-[#a9b4c7]">
            {item.reason}
          </p>
        </div>

        {/* Progress */}
        {!isWatchlist && (
          <div className="w-[115px] shrink-0">
            <div className="mb-1 flex items-center justify-between gap-1">
              <span
                className={`truncate text-[10px] font-medium ${statusStyle.text}`}
              >
                {statusStyle.label}
              </span>

              <span className="shrink-0 text-[10px] tabular-nums text-[#89909c] dark:text-[#8996aa]">
                {received}/{item.suggestedRestock}
              </span>
            </div>

            <div className="h-1 overflow-hidden rounded-full bg-[#e5e9ef] dark:bg-white/10">
              <div
                className={`h-full rounded-full transition-all ${statusStyle.color}`}
                style={{ width: `${percentage}%` }}
              />
            </div>

            {remaining > 0 && (
              <p className="mt-0.5 text-right text-[10px] text-[#89909c] dark:text-[#8996aa]">
                {remaining} left
              </p>
            )}
          </div>
        )}

        {/* Action */}
        <div className="flex w-[125px] shrink-0 justify-end">
          {!isWatchlist && status === "completed" ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400">
              <Check size={13} strokeWidth={2.5} />
              Completed
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(item)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-all duration-200 active:scale-[0.97] ${
                isWatchlist
                  ? "border border-indigo-200 bg-indigo-50/60 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-400/20 dark:bg-indigo-400/[0.07] dark:text-indigo-300 dark:hover:bg-indigo-400/15"
                  : "bg-[#244074] text-white shadow-sm shadow-[#244074]/15 hover:bg-[#1c345f]"
              }`}
            >
              {isWatchlist ? (
                <Eye size={13} strokeWidth={2} />
              ) : (
                <Plus size={13} strokeWidth={2.5} />
              )}

              {isWatchlist
                ? "Update stock"
                : status === "partially_completed"
                  ? "Receive stock"
                  : "Restock"}
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile and medium layout */}
      <div className="lg:hidden">
        {/* First line: Product + stock information */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1.5">
            {/* <div
              className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                isWatchlist
                  ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-400"
                  : "bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300"
              }`}
            >
              {isWatchlist ? <Eye size={15} /> : <Package size={15} />}
            </div> */}
            <div className="flex size-4 shrink-0 items-center justify-center">
              <span
                className={`size-3 rounded-full ${
                  isWatchlist
                    ? "bg-indigo-500 dark:bg-indigo-400"
                    : "bg-[#244074] dark:bg-blue-400"
                }`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <p className="truncate text-[12px] font-semibold text-[#303746] dark:text-[#e8ecf4]">
                  {item.name}
                </p>

                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                    isWatchlist
                      ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-400"
                      : priorityStyles[priority]
                  }`}
                >
                  {isWatchlist ? "Watchlist" : priority}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <div className="text-right">
              <p className="text-[9px] text-[#89909c] dark:text-[#8996aa]">
                Stock
              </p>
              <p className="text-[12px] font-semibold tabular-nums text-[#303746] dark:text-[#e8ecf4]">
                {item.inStock}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[9px] text-[#89909c] dark:text-[#8996aa]">
                Minimum
              </p>
              <p className="text-[12px] font-semibold tabular-nums text-[#303746] dark:text-[#e8ecf4]">
                {item.lowStock}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[9px] text-[#89909c] dark:text-[#8996aa]">
                {isWatchlist ? "Action" : "Suggested"}
              </p>
              <p
                className={`text-[12px] font-semibold tabular-nums ${
                  isWatchlist
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-[#244074] dark:text-blue-300"
                }`}
              >
                {isWatchlist ? "Monitor" : `+${item.suggestedRestock}`}
              </p>
            </div>
          </div>
        </div>

        {/* Second line: Insight + progress + action */}
        <div className="mt-2 flex items-center justify-between gap-3 pl-0.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold ${trend.color}`}
              >
                <TrendIcon size={10} />
                {trend.label}
              </span>

              <span className="truncate text-[10px] text-[#697586] dark:text-[#a9b4c7]">
                {item.reason}
              </span>
            </div>

            {item.eventImpact.eventName && (
              <p className="mt-0.5 truncate text-[10px] text-amber-600 dark:text-amber-400">
                <Sparkles size={10} className="mr-0.5 inline" />
                {item.eventImpact.eventName}
                {item.eventImpact.explanation
                  ? `: ${item.eventImpact.explanation}`
                  : ""}
              </p>
            )}
          </div>

          {!isWatchlist && (
            <div className="hidden w-[105px] shrink-0 sm:block">
              <div className="mb-1 flex justify-between gap-1">
                <span
                  className={`truncate text-[10px] font-medium ${statusStyle.text}`}
                >
                  {statusStyle.label}
                </span>
                <span className="text-[10px] tabular-nums text-[#89909c] dark:text-[#8996aa]">
                  {received}/{item.suggestedRestock}
                </span>
              </div>

              <div className="h-1 overflow-hidden rounded-full bg-[#e5e9ef] dark:bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${statusStyle.color}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          )}

          <div className="shrink-0">
            {!isWatchlist && status === "completed" ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400">
                <Check size={12} strokeWidth={2.5} />
                Completed
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onSelect(item)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition-all duration-200 active:scale-[0.97] ${
                  isWatchlist
                    ? "border border-indigo-200 bg-indigo-50/60 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-400/20 dark:bg-indigo-400/[0.07] dark:text-indigo-300 dark:hover:bg-indigo-400/15"
                    : "bg-[#244074] text-white shadow-sm shadow-[#244074]/15 hover:bg-[#1c345f]"
                }`}
              >
                {isWatchlist ? (
                  <Eye size={11} strokeWidth={2} />
                ) : (
                  <Plus size={11} strokeWidth={2.5} />
                )}

                {isWatchlist
                  ? "Update stock"
                  : status === "partially_completed"
                    ? "Receive stock"
                    : "Restock"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PredictiveRestockingSuggestions(_: {
  inventory: InventoryItem[];
  sales: MergedSalesItem[];
}) {
  const {
    data,
    isLoading,
    isError,
    error,
    refresh,
    isRefreshing,
    refreshError,
    recordReceiptAsync,
    isRecordingReceipt,
  } = useInventoryRestock();

  const invalidateInventory = useInvalidateInventory();

  const [selectedSuggestion, setSelectedSuggestion] =
    useState<InventoryRestockSuggestion | null>(null);

  const suggestions = data?.suggestions ?? [];
  const receiptProgress = data?.receiptProgress ?? [];

  const restockSuggestions = suggestions.filter(
    (item) => item.type === "restock",
  );

  const watchlistSuggestions = suggestions.filter(
    (item) => item.type === "high_demand_watchlist",
  );

  const PREVIEW_LIMIT = 4;

  const [showAllRestock, setShowAllRestock] = useState(false);
  const [showAllWatchlist, setShowAllWatchlist] = useState(false);

  const closeReceivingModal = () => {
    if (!isRecordingReceipt) {
      setSelectedSuggestion(null);
    }
  };

  return (
    <>
      <ChartCard
        icon={PackagePlus}
        iconColor="#4f46e5"
        iconBorder="#c7d2fe"
        iconBg="#eef2ff"
        title="Predictive Restocking"
        info={{
          heading: "About these recommendations",
          body: "AI analyzes current inventory, recent sales across multiple time windows, and equivalent seasonal sales from the previous year. It identifies products that may need restocking and high-demand products worth monitoring, even when current stock is sufficient.",
        }}
        subtitle="Understand upcoming inventory needs before stock runs low"
        buttons={
          <button
            type="button"
            onClick={() => refresh()}
            disabled={isLoading || isRefreshing}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-[#e4e8ef] bg-white px-3 py-2 text-[11px] font-semibold text-[#44516a] transition-colors hover:border-blue-200 hover:bg-blue-50/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#c0cad9] dark:hover:border-blue-400/30 dark:hover:bg-blue-400/5 sm:w-auto"
          >
            <RefreshCw
              size={12}
              className={isRefreshing ? "animate-spin" : ""}
            />
            {isRefreshing ? "Analyzing inventory..." : "Regenerate"}
          </button>
        }
      >
        {/* Loading */}
        {isLoading ? (
          <div className="rounded-2xl border border-[#e8ebf1] bg-[#fafbfc] px-5 py-12 text-center dark:border-white/10 dark:bg-white/[0.02]">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-400/10">
              <RefreshCw
                size={21}
                className="animate-spin text-indigo-600 dark:text-indigo-400"
              />
            </div>

            <p className="text-sm font-semibold text-[#303746] dark:text-[#e8ecf4]">
              Analyzing your inventory
            </p>

            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#89909c] dark:text-[#9aa6bd]">
              Reviewing stock levels, sales patterns and seasonal demand to
              prepare your recommendations.
            </p>
          </div>
        ) : isError ? (
          /* Error */
          <div className="rounded-2xl border border-red-200 bg-red-50/50 px-5 py-10 text-center dark:border-red-400/20 dark:bg-red-400/[0.04]">
            <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-red-100 text-red-500 dark:bg-red-400/10 dark:text-red-400">
              <AlertTriangle size={20} />
            </div>

            <p className="text-sm font-semibold text-red-600 dark:text-red-400">
              Couldn&rsquo;t load recommendations
            </p>

            <p className="mx-auto mt-1 max-w-sm text-xs text-[#89909c] dark:text-[#9aa6bd]">
              {error instanceof Error
                ? error.message
                : "Something went wrong while loading the inventory analysis."}
            </p>

            <button
              type="button"
              onClick={() => refresh()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#244074] px-4 py-2 text-xs font-medium text-white hover:bg-[#1c345f]"
            >
              <RefreshCw size={12} />
              Try again
            </button>
          </div>
        ) : suggestions.length === 0 && data?.batchSummary?.partial ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 px-5 py-10 text-center dark:border-amber-400/20 dark:bg-amber-400/[0.04]">
            <AlertTriangle
              size={22}
              className="mx-auto mb-3 text-amber-600 dark:text-amber-400"
            />

            <p className="text-sm font-semibold text-[#303746] dark:text-[#e8ecf4]">
              Analysis was partially completed
            </p>

            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#89909c] dark:text-[#9aa6bd]">
              Some inventory batches could not be analyzed, so recommendations
              may be incomplete. Try regenerating to complete the analysis.
            </p>

            <button
              type="button"
              onClick={() => refresh()}
              disabled={isRefreshing}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#244074] px-4 py-2 text-xs font-medium text-white hover:bg-[#1c345f] disabled:opacity-50"
            >
              <RefreshCw
                size={12}
                className={isRefreshing ? "animate-spin" : ""}
              />
              Try again
            </button>
          </div>
        ) : suggestions.length === 0 ? (
          /* Empty state */
          <div className="rounded-2xl border border-dashed border-[#dfe4ed] bg-[#fafbfc] px-5 py-12 text-center dark:border-white/15 dark:bg-white/[0.02]">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-400/10">
              <PackageCheck
                size={25}
                className="text-emerald-600 dark:text-emerald-400"
              />
            </div>

            <p className="text-sm font-semibold text-[#303746] dark:text-[#e8ecf4]">
              Your inventory looks good!
            </p>

            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#89909c] dark:text-[#9aa6bd]">
              No products currently need restocking or additional monitoring.
              We&rsquo;ll highlight them here when demand patterns change.
            </p>
          </div>
        ) : (
          <>
            {/* Partial generation notice */}
            {data?.batchSummary?.partial && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 dark:border-amber-400/20 dark:bg-amber-400/[0.05]">
                <AlertTriangle
                  size={15}
                  className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                />

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Some recommendations may be missing
                  </p>

                  <p className="mt-0.5 text-[11px] leading-relaxed text-amber-700/80 dark:text-amber-400/80">
                    Successfully analyzed {data.batchSummary.completed} of{" "}
                    {data.batchSummary.total} inventory batches.{" "}
                    {data.batchSummary.failed}{" "}
                    {data.batchSummary.failed === 1
                      ? "batch was"
                      : "batches were"}{" "}
                    unsuccessful. Regenerate to try again.
                  </p>
                </div>
              </div>
            )}

            {/* Summary */}
            <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#edf0f4] pb-3 dark:border-white/10">
              <span className="text-[11px] text-[#89909c] dark:text-[#9aa6bd]">
                <strong className="mr-1.5 text-[#303746] dark:text-[#e8ecf4]">
                  {suggestions.length}
                </strong>
                Total recommendations
              </span>

              <span className="text-[11px] text-[#89909c] dark:text-[#9aa6bd]">
                <strong className="mr-1.5 text-blue-600 dark:text-blue-400">
                  {restockSuggestions.length}
                </strong>
                Need restocking
              </span>

              <span className="text-[11px] text-[#89909c] dark:text-[#9aa6bd]">
                <strong className="mr-1.5 text-indigo-600 dark:text-indigo-400">
                  {watchlistSuggestions.length}
                </strong>
                On watchlist
              </span>
            </div>

            {/* Restock recommendations */}
            {restockSuggestions.length > 0 && (
              <section className="mb-5">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PackagePlus
                      size={14}
                      className="text-blue-600 dark:text-blue-400"
                    />
                    <h3 className="text-xs font-semibold text-[#303746] dark:text-[#e8ecf4]">
                      Restock recommendations
                    </h3>
                  </div>

                  <span className="text-[10px] text-[#89909c] dark:text-[#9aa6bd]">
                    {restockSuggestions.length} items
                  </span>
                </div>

                <div>
                  {/* Initially visible recommendations */}
                  <div className="divide-y divide-[#edf0f4] dark:divide-white/10">
                    {restockSuggestions.slice(0, PREVIEW_LIMIT).map((item) => (
                      <RecommendationRow
                        key={item.stockUnitId}
                        item={item}
                        receiptProgress={receiptProgress}
                        onSelect={setSelectedSuggestion}
                      />
                    ))}
                  </div>

                  {/* Expandable recommendations */}
                  <div
                    className="grid transition-[grid-template-rows,opacity] duration-500 ease-in-out"
                    style={{
                      gridTemplateRows: showAllRestock ? "1fr" : "0fr",
                      opacity: showAllRestock ? 1 : 0,
                    }}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="divide-y divide-[#edf0f4] dark:divide-white/10">
                        {restockSuggestions.slice(PREVIEW_LIMIT).map((item) => (
                          <RecommendationRow
                            key={item.stockUnitId}
                            item={item}
                            receiptProgress={receiptProgress}
                            onSelect={setSelectedSuggestion}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Show more / less */}
                  {restockSuggestions.length > PREVIEW_LIMIT && (
                    <button
                      type="button"
                      onClick={() => setShowAllRestock((prev) => !prev)}
                      aria-expanded={showAllRestock}
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-semibold text-[#244074] transition-colors hover:bg-blue-50/70 dark:text-blue-300 dark:hover:bg-blue-400/[0.07]"
                    >
                      {showAllRestock ? (
                        <>
                          Show less
                          <Minus size={13} />
                        </>
                      ) : (
                        <>
                          Show {restockSuggestions.length - PREVIEW_LIMIT} more
                          <Plus size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* High-demand watchlist */}
            {watchlistSuggestions.length > 0 && (
              <section>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Eye
                      size={14}
                      className="text-indigo-600 dark:text-indigo-400"
                    />
                    <h3 className="text-xs font-semibold text-[#303746] dark:text-[#e8ecf4]">
                      High-demand watchlist
                    </h3>
                  </div>

                  <span className="text-[10px] text-[#89909c] dark:text-[#9aa6bd]">
                    {watchlistSuggestions.length} items
                  </span>
                </div>

                <div>
                  {/* Initially visible recommendations */}
                  <div className="divide-y divide-[#edf0f4] dark:divide-white/10">
                    {watchlistSuggestions
                      .slice(0, PREVIEW_LIMIT)
                      .map((item) => (
                        <RecommendationRow
                          key={item.stockUnitId}
                          item={item}
                          receiptProgress={receiptProgress}
                          onSelect={setSelectedSuggestion}
                        />
                      ))}
                  </div>

                  {/* Expandable recommendations */}
                  <div
                    className="grid transition-[grid-template-rows,opacity] duration-500 ease-in-out"
                    style={{
                      gridTemplateRows: showAllWatchlist ? "1fr" : "0fr",
                      opacity: showAllWatchlist ? 1 : 0,
                    }}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="divide-y divide-[#edf0f4] dark:divide-white/10">
                        {watchlistSuggestions
                          .slice(PREVIEW_LIMIT)
                          .map((item) => (
                            <RecommendationRow
                              key={item.stockUnitId}
                              item={item}
                              receiptProgress={receiptProgress}
                              onSelect={setSelectedSuggestion}
                            />
                          ))}
                      </div>
                    </div>
                  </div>

                  {/* Show more / less */}
                  {watchlistSuggestions.length > PREVIEW_LIMIT && (
                    <button
                      type="button"
                      onClick={() => setShowAllWatchlist((prev) => !prev)}
                      aria-expanded={showAllWatchlist}
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-semibold text-indigo-600 transition-colors hover:bg-indigo-50/70 dark:text-indigo-300 dark:hover:bg-indigo-400/[0.07]"
                    >
                      {showAllWatchlist ? (
                        <>
                          Show less
                          <Minus size={13} />
                        </>
                      ) : (
                        <>
                          Show {watchlistSuggestions.length - PREVIEW_LIMIT}{" "}
                          more
                          <Plus size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </section>
            )}

            {refreshError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 dark:border-red-400/20 dark:bg-red-400/[0.05]">
                <AlertTriangle
                  size={14}
                  className="mt-0.5 shrink-0 text-red-500"
                />
                <p className="text-xs text-red-600 dark:text-red-400">
                  Regeneration failed: {refreshError.message}
                </p>
              </div>
            )}
          </>
        )}

        {/* Last analyzed */}
        {!isLoading && !isError && data?.generatedAt && (
          <div className="mt-3 flex justify-end border-t border-[#edf0f4] pt-2.5 dark:border-white/10">
            <span className="text-[10px] text-[#89909c] dark:text-[#9aa6bd]">
              Last analyzed {new Date(data.generatedAt).toLocaleString()}
            </span>
          </div>
        )}
      </ChartCard>

      {selectedSuggestion && (
        <RestockReceivingModal
          suggestion={selectedSuggestion}
          onClose={closeReceivingModal}
          onRecordReceipt={recordReceiptAsync}
          onStockUpdated={invalidateInventory}
          onSuccess={() => setSelectedSuggestion(null)}
        />
      )}
    </>
  );
}
