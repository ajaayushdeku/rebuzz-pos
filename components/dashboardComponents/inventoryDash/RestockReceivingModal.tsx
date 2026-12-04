"use client";

import { useState, type FormEvent } from "react";
import {
  Loader2,
  PackageCheck,
  X,
  ArrowRight,
  CheckCircle2,
  Boxes,
} from "lucide-react";

import {
  bulkUpdateStock,
  type BulkStockUpdateItem,
} from "@/services/product/apiProduct.client";

import type {
  InventoryRestockSuggestion,
  RecordRestockReceiptInput,
  RecordRestockReceiptResponse,
} from "@/services/apiInventoryRestock.client";

type Props = {
  suggestion: InventoryRestockSuggestion;
  onClose: () => void;
  onRecordReceipt: (
    input: RecordRestockReceiptInput,
  ) => Promise<RecordRestockReceiptResponse>;
  onStockUpdated: () => void;
  onSuccess: () => void;
};

export default function RestockReceivingModal({
  suggestion,
  onClose,
  onRecordReceipt,
  onStockUpdated,
  onSuccess,
}: Props) {
  const isWatchlist = suggestion.type === "high_demand_watchlist";

  const [receivedQuantity, setReceivedQuantity] = useState(
    isWatchlist ? "" : String(suggestion.suggestedRestock),
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stockUpdateCompleted, setStockUpdateCompleted] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const quantity = Number(receivedQuantity);
  const isValidQuantity = Number.isSafeInteger(quantity) && quantity > 0;

  const resultingStock = suggestion.inStock + (isValidQuantity ? quantity : 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValidQuantity || isSubmitting) return;

    setIsSubmitting(true);
    setError("");

    try {
      // Step 1: Update POS stock only once.
      if (!stockUpdateCompleted) {
        const newStock = suggestion.inStock + quantity;

        const stockUpdate: BulkStockUpdateItem = suggestion.variantId
          ? {
              isVariant: true,
              variantId: suggestion.variantId,
              inStock: newStock,
              lowStock: suggestion.lowStock,
            }
          : {
              id: suggestion.productId,
              inStock: newStock,
              lowStock: suggestion.lowStock,
            };

        const result = await bulkUpdateStock([stockUpdate]);

        if (result.notFoundCount > 0 || result.totalItemsUpdated !== 1) {
          throw new Error("STOCK_UPDATE_FAILED");
        }

        setStockUpdateCompleted(true);
        onStockUpdated();
      }

      // Step 2: Save receiving progress only for actual restock recommendations.
      if (!isWatchlist) {
        const currentReceiptId = receiptId ?? crypto.randomUUID();

        if (!receiptId) {
          setReceiptId(currentReceiptId);
        }

        await onRecordReceipt({
          stockUnitId: suggestion.stockUnitId,
          receiptId: currentReceiptId,
          receivedQuantity: quantity,
        });
      }

      onSuccess();
      onClose();
    } catch (err) {
      console.error("[RestockReceivingModal]", err);

      setError(
        stockUpdateCompleted
          ? isWatchlist
            ? "Stock was updated, but the operation could not be completed. Please try again."
            : "Stock was updated, but receiving progress could not be saved. Try again to retry progress saving without updating stock again."
          : err instanceof Error
            ? err.message === "STOCK_UPDATE_FAILED"
              ? "The stock update could not be completed. Please check the product and try again."
              : err.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const actionLabel = isWatchlist ? "Update stock" : "Receive stock";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#101828]/55 p-4 "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="restock-modal-title"
        className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_24px_80px_-20px_rgba(0,0,0,0.3)] dark:border-white/10 dark:bg-[#171d2b]"
      >
        {/* Header */}
        <div className="relative border-b border-gray-100 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                  isWatchlist
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300"
                    : "bg-[#244074]/10 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300"
                }`}
              >
                <PackageCheck size={19} strokeWidth={1.9} />
              </div>

              <div className="min-w-0">
                <h2
                  id="restock-modal-title"
                  className="text-[15px] font-bold tracking-tight text-[#20242c] dark:text-white"
                >
                  {actionLabel}
                </h2>

                <p className="mt-0.5 text-xs text-[#89909c] dark:text-[#9ca9bc]">
                  {isWatchlist
                    ? "Update inventory for a high-demand item"
                    : "Record the stock you've received"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Close modal"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-5 py-5">
            {/* Product information */}
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-50 text-gray-400 dark:bg-white/[0.05] dark:text-gray-500">
                <Boxes size={17} />
              </div>

              <div className="min-w-0 pt-0.5">
                <p className="truncate text-sm font-semibold text-[#20242c] dark:text-white">
                  {suggestion.name}
                </p>

                <p className="mt-0.5 text-[11px] leading-relaxed text-[#89909c] dark:text-[#9ca9bc]">
                  {isWatchlist
                    ? "Strong sales activity detected. Update the stock after receiving inventory."
                    : "Enter the actual quantity received to update your inventory."}
                </p>
              </div>
            </div>

            {/* Stock overview */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-gray-200/80 bg-gray-50/80 p-3.5 dark:border-white/[0.07] dark:bg-white/[0.025]">
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Current stock
                </p>

                <p className="mt-1.5 text-[22px] font-bold leading-none tracking-tight tabular-nums text-[#20242c] dark:text-white">
                  {suggestion.inStock}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200/80 bg-gray-50/80 p-3.5 dark:border-white/[0.07] dark:bg-white/[0.025]">
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  {isWatchlist ? "Minimum stock" : "Suggested quantity"}
                </p>

                <p className="mt-1.5 text-[22px] font-bold leading-none tracking-tight tabular-nums text-[#244074] dark:text-blue-300">
                  {isWatchlist
                    ? suggestion.lowStock
                    : suggestion.suggestedRestock}
                </p>
              </div>
            </div>

            {/* Quantity input */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="received-quantity"
                  className="text-xs font-semibold text-[#303744] dark:text-gray-200"
                >
                  Quantity received
                </label>

                {!isWatchlist && (
                  <button
                    type="button"
                    onClick={() =>
                      setReceivedQuantity(String(suggestion.suggestedRestock))
                    }
                    disabled={isSubmitting || stockUpdateCompleted}
                    className="text-[11px] font-semibold text-[#244074] transition-colors hover:text-blue-700 disabled:opacity-50 dark:text-blue-300 dark:hover:text-blue-200"
                  >
                    Use suggested
                  </button>
                )}
              </div>

              <div className="relative">
                <input
                  id="received-quantity"
                  type="number"
                  min="1"
                  step="1"
                  required
                  autoFocus
                  value={receivedQuantity}
                  onChange={(event) => setReceivedQuantity(event.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                  }}
                  onWheelCapture={(e) => {
                    e.currentTarget.blur();
                  }}
                  disabled={isSubmitting || stockUpdateCompleted}
                  className="quantity-input-no-spinner h-[54px] w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 pr-20 text-xl font-bold tabular-nums text-[#20242c] outline-none transition-all placeholder:text-gray-300 hover:border-gray-300 focus:border-[#244074] focus:ring-[3px] focus:ring-[#244074]/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-70 dark:border-white/10 dark:bg-white/[0.035] dark:text-white dark:placeholder:text-gray-600 dark:hover:border-white/20 dark:focus:border-blue-400 dark:focus:ring-blue-400/10 dark:disabled:bg-white/[0.02]
                  appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]"
                  placeholder="0"
                />

                <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs font-medium text-gray-400 dark:text-gray-500">
                  Units
                </span>
              </div>
            </div>

            {/* Resulting stock */}
            <div className="rounded-xl border border-[#244074]/15 bg-[#244074]/[0.035] p-4 dark:border-blue-300/15 dark:bg-blue-300/[0.045]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#4b5b75] dark:text-blue-200/80">
                    Stock after receiving
                  </p>

                  <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                    {suggestion.inStock} current +{" "}
                    {isValidQuantity ? quantity : 0} received
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold tabular-nums tracking-tight text-[#244074] dark:text-blue-300">
                    {resultingStock}
                  </span>

                  <ArrowRight
                    size={15}
                    className="text-[#244074]/50 dark:text-blue-300/50"
                  />
                </div>
              </div>
            </div>

            {/* Already updated notice */}
            {stockUpdateCompleted && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-3 dark:border-amber-400/15 dark:bg-amber-400/[0.07]">
                <CheckCircle2
                  size={15}
                  className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                />

                <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  POS stock has already been updated. Retrying will not update
                  stock again.
                </p>
              </div>
            )}

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200/80 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-700 dark:border-red-400/15 dark:bg-red-400/[0.07] dark:text-red-300"
              >
                {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/70 px-5 py-4 dark:border-white/[0.07] dark:bg-white/[0.015]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg px-3.5 py-2.5 text-xs font-semibold text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-800 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!isValidQuantity || isSubmitting}
              className={`inline-flex min-w-[145px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                isWatchlist
                  ? "bg-indigo-600 shadow-indigo-600/15 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                  : "bg-[#244074] shadow-[#244074]/15 hover:bg-[#1c345f]"
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Saving...
                </>
              ) : stockUpdateCompleted ? (
                <>
                  <CheckCircle2 size={14} />
                  Retry progress
                </>
              ) : (
                <>
                  <PackageCheck size={14} />
                  {isWatchlist ? "Update stock" : "Confirm received"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
