"use client";

import { useEffect, useState } from "react";
import { BadgePercent, Loader2, X } from "lucide-react";

import type { Discount } from "@/services/apiDiscounts.client";
import { useMoney } from "./parts";

type ManageDiscountModalProps = {
  open: boolean;
  productName: string;
  discounts: Discount[];
  isLoading: boolean;
  isRemoving: boolean;
  onClose: () => void;
  onRemove: (discountId: string) => void;
};

export default function ManageDiscountModal({
  open,
  productName,
  discounts,
  isLoading,
  isRemoving,
  onClose,
  onRemove,
}: ManageDiscountModalProps) {
  const money = useMoney();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isRemoving) {
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, isRemoving]);

  // Reset the confirmation when a different set of discounts is loaded.
  useEffect(() => {
    setConfirmingId(null);
  }, [discounts]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex justify-end">
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="manage-discount-title"
        className={`pointer-events-auto relative flex h-full w-full flex-col overflow-hidden border-l border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#171e2c] sm:w-[min(88vw,34rem)] lg:w-[min(42vw,36rem)] ${
          open
            ? "animate-in slide-in-from-right duration-300"
            : "animate-out slide-out-to-right fill-mode-forwards duration-300"
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-5 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
              <BadgePercent size={19} />
            </div>

            <div className="min-w-0">
              <h3
                id="manage-discount-title"
                className="text-sm font-bold text-gray-900 dark:text-[#e8ecf4]"
              >
                Update discount
              </h3>

              <p className="mt-1 truncate text-xs text-gray-500 dark:text-[#9aa6bd]">
                {productName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isRemoving}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-5">
          <div>
            <p className="text-xs font-semibold text-gray-800 dark:text-[#e8ecf4]">
              Assigned discounts
            </p>

            <p className="mt-1 text-[11px] text-gray-500 dark:text-[#9aa6bd]">
              Select a discount to remove it from this product.
            </p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-gray-500 dark:text-[#9aa6bd]">
              <Loader2 size={16} className="animate-spin" />
              Loading assigned discounts...
            </div>
          ) : discounts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 px-4 py-8 text-center dark:border-white/10">
              <BadgePercent className="mx-auto h-7 w-7 text-gray-300 dark:text-[#657188]" />

              <p className="mt-2 text-xs font-semibold text-gray-700 dark:text-[#cbd5e1]">
                No discounts assigned
              </p>

              <p className="mt-1 text-[11px] text-gray-500 dark:text-[#9aa6bd]">
                This product has no matching assigned discounts.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {discounts.map((discount) => {
                const confirming = confirmingId === discount._id;

                return (
                  <div
                    key={discount._id}
                    className="rounded-xl border border-gray-200 p-3 dark:border-white/10 dark:bg-white/[0.02]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300">
                          <BadgePercent size={17} />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-gray-800 dark:text-[#e8ecf4]">
                            {discount.name}
                          </p>

                          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-[#9aa6bd]">
                            {discount.type === "percentage"
                              ? `${discount.rate}% off`
                              : `${money(discount.rate)} off`}

                            <span className="mx-1.5">·</span>

                            <span
                              className={
                                discount.isEnabled
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-gray-400"
                              }
                            >
                              {discount.isEnabled ? "Active" : "Disabled"}
                            </span>
                          </p>
                        </div>
                      </div>

                      {!confirming && (
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => setConfirmingId(discount._id)}
                          className="shrink-0 rounded-lg border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-400/20 dark:text-red-300 dark:hover:bg-red-400/10"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    {confirming && (
                      <div className="mt-3 border-t border-gray-100 pt-3 dark:border-white/10">
                        <p className="text-[11px] text-gray-600 dark:text-[#cbd5e1]">
                          Remove <strong>{discount.name}</strong> from this
                          product?
                        </p>

                        <div className="mt-2.5 flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => setConfirmingId(null)}
                            className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:text-[#a9b4c7] dark:hover:bg-white/10"
                          >
                            Cancel
                          </button>

                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => onRemove(discount._id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                          >
                            {isRemoving ? (
                              <>
                                <Loader2 size={12} className="animate-spin" />
                                Removing...
                              </>
                            ) : (
                              "Confirm removal"
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 justify-end border-t border-gray-100 px-5 py-4 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            disabled={isRemoving}
            className="h-9 rounded-lg border border-gray-200 px-4 text-xs font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-[#cbd5e1] dark:hover:bg-white/[0.06]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
