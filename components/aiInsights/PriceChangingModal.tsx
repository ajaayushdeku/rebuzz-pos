"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { ArrowRight, Loader2, Tags, X } from "lucide-react";

import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";

export interface PriceChangingModalProps {
  open: boolean;

  productName: string;
  variantName?: string | null;

  currentPrice: number;
  suggestedPrice: number;

  value: string;
  onChange: (value: string) => void;

  onApply: () => void;
  onClose: () => void;

  isLoading?: boolean;
  pendingCompletion?: boolean;

  title?: string;
  description?: string;
  inputLabel?: string;
  applyLabel?: string;
  loadingLabel?: string;
  retryLabel?: string;
  retryNotice?: string;
  footnote?: string;
}

export default function PriceChangingModal({
  open,
  productName,
  variantName,
  currentPrice,
  suggestedPrice,
  value,
  onChange,
  onApply,
  onClose,
  isLoading = false,
  pendingCompletion = false,
  title = "Update selling price",
  description,
  inputLabel = "New selling price",
  applyLabel = "Update price",
  loadingLabel = "Updating...",
  retryLabel = "Record Action",
  retryNotice = "The selling price has already been updated, but this recommendation hasn't been recorded yet. Record the action below. The price will not be updated again.",
  footnote = "Only the selling price will be updated. Your cost price, stock, discounts and other product details will remain unchanged.",
}: PriceChangingModalProps) {
  const inputId = useId();

  // Get the currently active business currency.
  const { currency } = useCurrency();

  const formatPrice = (amount: number) =>
    formatCurrencySymbol(amount, currency.symbol, currency.locale);

  // Keep the drawer mounted briefly for its exit animation.
  const [shouldRender, setShouldRender] = useState(open);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      return;
    }

    if (!shouldRender) return;

    const timeout = window.setTimeout(() => {
      setShouldRender(false);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [open, shouldRender]);

  // Escape key handling.
  useEffect(() => {
    if (!open || isLoading) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isLoading, onClose]);

  if (!shouldRender) return null;

  const newPrice = Number(value);

  const isValid =
    value.trim() !== "" && Number.isFinite(newPrice) && newPrice > 0;

  const hasCurrentPrice = Number.isFinite(currentPrice);

  const difference = hasCurrentPrice ? newPrice - currentPrice : 0;

  const differencePct =
    hasCurrentPrice && currentPrice > 0 ? (difference / currentPrice) * 100 : 0;

  const hasDifference =
    isValid && hasCurrentPrice && Math.abs(difference) > 0.000001;

  // When action recording is pending, allow retrying without requiring
  // another price change. The parent must handle this as recording only.
  const canApply =
    isValid &&
    !isLoading &&
    (pendingCompletion || !hasCurrentPrice || Math.abs(difference) > 0.000001);

  const formatPercentage = (amount: number) => amount.toFixed(1);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canApply) return;

    onApply();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex justify-end">
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby={`${inputId}-title`}
        className={`
          pointer-events-auto relative flex h-full w-full flex-col
          overflow-hidden border-l border-gray-200 bg-white shadow-2xl
          dark:border-white/10 dark:bg-[#171e2c]
          sm:w-[min(88vw,34rem)] lg:w-[min(42vw,36rem)]
          ${
            open
              ? "animate-in slide-in-from-right duration-300"
              : "animate-out slide-out-to-right fill-mode-forwards duration-300"
          }
        `}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-gray-100 px-5 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
              <Tags size={19} />
            </div>

            <div className="min-w-0">
              <h3
                id={`${inputId}-title`}
                className="text-sm font-bold text-gray-900 dark:text-[#e8ecf4]"
              >
                {title}
              </h3>

              <p className="mt-1 truncate text-xs text-gray-500 dark:text-[#9aa6bd]">
                {productName}
                {variantName ? ` · ${variantName}` : ""}
              </p>

              {description && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500 dark:text-[#9aa6bd]">
                  {description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close modal"
            className="
              rounded-lg p-1.5 text-gray-400
              transition-colors hover:bg-gray-100 hover:text-gray-700
              disabled:cursor-not-allowed disabled:opacity-50
              dark:hover:bg-white/10 dark:hover:text-white
            "
          >
            <X size={17} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Scrollable body */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* Current price → Suggested price */}
            <div className="relative overflow-hidden rounded-xl bg-white dark:bg-white/[0.025]">
              <div className="border-b border-gray-100 px-2 pb-3 dark:border-white/[0.07]">
                <p className="text-xs font-bold text-gray-800 dark:text-[#e8ecf4]">
                  Price recommendation
                </p>

                <p className="mt-0.5 text-[10px] text-gray-500 dark:text-[#9aa6bd]">
                  Compare your current price with the AI recommendation.
                </p>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-4">
                {/* Current price */}
                <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-white/[0.08] dark:bg-white/[0.035]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />

                    <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-[#9aa6bd]">
                      Current
                    </p>
                  </div>

                  <p className="mt-2 truncate text-lg font-bold tabular-nums text-gray-800 dark:text-[#e8ecf4]">
                    {formatPrice(currentPrice)}
                  </p>

                  <p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500">
                    Existing price
                  </p>
                </div>

                {/* Direction */}
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[#244074] shadow-sm dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300">
                  <ArrowRight size={17} />
                </div>

                {/* Suggested price */}
                <div className="relative min-w-0 overflow-hidden rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50 to-blue-100/70 p-3 dark:border-blue-400/20 dark:from-blue-500/[0.13] dark:via-indigo-500/[0.10] dark:to-blue-400/[0.06]">
                  <div className="absolute -right-5 -top-5 h-16 w-16 rounded-full bg-blue-400/10 blur-xl" />

                  <div className="relative flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />

                    <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                      Suggested
                    </p>
                  </div>

                  <p className="relative mt-2 truncate text-lg font-bold tabular-nums text-blue-900 dark:text-blue-200">
                    {formatPrice(suggestedPrice)}
                  </p>

                  <p className="relative mt-1 text-[10px] text-blue-600/80 dark:text-blue-300/70">
                    AI recommended price
                  </p>
                </div>
              </div>
            </div>

            {/* New price input */}
            <div>
              <label
                htmlFor={inputId}
                className="mb-2 block text-xs font-semibold text-gray-700 dark:text-[#cbd5e1]"
              >
                {inputLabel}
              </label>

              <div className="flex h-11 items-center overflow-hidden rounded-xl border border-gray-200 bg-white transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10 dark:border-white/15 dark:bg-white/[0.04]">
                <span className="flex h-full shrink-0 items-center border-r border-gray-100 bg-gray-50 px-3 text-xs font-semibold text-gray-500 dark:border-white/10 dark:bg-white/[0.035] dark:text-[#9aa6bd]">
                  {currency.symbol}
                </span>

                <input
                  id={inputId}
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  autoFocus
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                  placeholder="Enter new selling price"
                  disabled={isLoading}
                  className="
                    h-full min-w-0 flex-1 bg-transparent px-3
                    text-sm font-semibold tabular-nums
                    text-gray-900 outline-none
                    placeholder:font-normal placeholder:text-gray-400
                    disabled:opacity-60
                    dark:text-[#e8ecf4]
                  "
                />
              </div>

              {value.trim() !== "" && !isValid && (
                <p className="mt-1.5 text-[11px] text-red-500">
                  Enter a valid price greater than zero.
                </p>
              )}
            </div>

            {/* Live price difference */}
            {hasDifference && (
              <div className="overflow-hidden rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/15 dark:bg-blue-400/[0.055]">
                <div className="flex items-center justify-between border-b border-blue-100/80 px-4 py-2.5 dark:border-blue-400/10">
                  <div>
                    <p className="text-xs font-bold text-gray-800 dark:text-[#e8ecf4]">
                      Price difference
                    </p>

                    <p className="mt-0.5 text-[10px] text-gray-500 dark:text-[#9aa6bd]">
                      Compared with the current selling price
                    </p>
                  </div>

                  <span className="rounded-md bg-white/80 px-2 py-1 text-[10px] font-semibold text-gray-500 dark:bg-white/[0.06] dark:text-gray-400">
                    Live preview
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-[#9aa6bd]">
                      {difference > 0
                        ? "Selling price increase"
                        : "Selling price decrease"}
                    </p>

                    <p
                      className={`mt-1 text-xl font-bold tabular-nums ${
                        difference > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {difference > 0 ? "+" : "-"}
                      {formatPrice(Math.abs(difference))}
                    </p>
                  </div>

                  <div
                    className={`flex shrink-0 flex-col items-center justify-center rounded-lg px-3.5 py-2 ${
                      difference > 0
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                        : "bg-red-100 text-red-700 dark:bg-red-400/10 dark:text-red-300"
                    }`}
                  >
                    <p className="text-[9px] font-semibold uppercase tracking-wide opacity-70">
                      Change
                    </p>

                    <p className="mt-0.5 text-sm font-bold tabular-nums">
                      {difference > 0 ? "+" : ""}
                      {formatPercentage(differencePct)}%
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Action recording notice */}
            {pendingCompletion && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-3 dark:border-amber-400/20 dark:bg-amber-400/[0.06]">
                <div className="flex items-center gap-2">
                  <Tags
                    size={14}
                    className="shrink-0 text-amber-700 dark:text-amber-300"
                  />

                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Price updated · Action not recorded
                  </p>
                </div>

                <p className="mt-1 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200/80">
                  {retryNotice}
                </p>
              </div>
            )}

            {/* Informational note */}
            <p className="text-[11px] leading-relaxed text-gray-500 dark:text-[#9aa6bd]">
              {pendingCompletion
                ? "Recording this action will not change the product's selling price again."
                : footnote}
            </p>
          </div>

          {/* Fixed footer */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-gray-100 px-5 py-4 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="
                h-9 rounded-lg border border-gray-200 px-4
                text-xs font-semibold text-gray-600
                transition-colors hover:bg-gray-50
                disabled:cursor-not-allowed disabled:opacity-50
                dark:border-white/10 dark:text-[#cbd5e1]
                dark:hover:bg-white/[0.06]
              "
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!canApply}
              className="
                inline-flex h-9 items-center justify-center gap-2
                rounded-lg bg-[#244074] px-4
                text-xs font-semibold text-white
                transition-colors hover:bg-[#1d3561]
                disabled:cursor-not-allowed disabled:opacity-50
              "
            >
              {isLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {pendingCompletion ? "Recording..." : loadingLabel}
                </>
              ) : pendingCompletion ? (
                <>
                  <Tags size={14} />
                  {retryLabel}
                </>
              ) : (
                applyLabel
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
