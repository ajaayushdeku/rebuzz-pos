"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Loader2, Star } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import type { Customer } from "./customer-columns";
import ModalShell, {
  SectionLabel,
  modalInput,
  modalInputIdle,
  modalGhostButton,
  modalPrimaryButton,
} from "@/components/ui/ModalShell";
import { formatAmount } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";

/**
 * Update a customer's loyalty points. Shared by the customers table and the
 * customer detail page.
 */
export default function LoyaltyPointModal({
  customer,
  open,
  onClose,
}: {
  customer: Customer | null;
  open: boolean;
  onClose: () => void;
}) {
  const { currency } = useCurrency();
  const queryClient = useQueryClient();
  const [points, setPoints] = useState(String(customer?.loyaltyPoint ?? 0));
  const [saving, setSaving] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && customer) setPoints(String(customer.loyaltyPoint ?? 0));
    if (!nextOpen) onClose();
  };

  const handleSave = async () => {
    if (!customer?.id) return;
    const value = parseFloat(points);
    if (isNaN(value) || value < 0) {
      toast.error("Enter a valid point value");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/customers/${customer.id}/loyalty-point`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loyaltyPoint: value }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Loyalty points updated");
      queryClient.invalidateQueries({ queryKey: ["customers-list"] });
      onClose();
    } catch {
      toast.error("Failed to update loyalty points");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      variant="drawer"
      open={open}
      onClose={() => handleOpenChange(false)}
      busy={saving}
      title="Update loyalty points"
      subtitle={
        customer?.name
          ? `Adjust the points balance for ${customer.name}`
          : "Adjust the customer's points balance"
      }
      icon={Star}
      iconColor="text-blue-600 dark:text-blue-300"
      iconBgColor="bg-blue-50 dark:bg-blue-400/15"
      maxWidth="max-w-lg"
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={modalGhostButton}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`${modalPrimaryButton} bg-blue-600/80 hover:bg-blue-700`}
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Star className="h-4 w-4" />
                Update points
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Current balance */}
        {customer && (
          <div className="flex  flex-col sm:flex-row items-start gap-3 sm:items-center justify-between rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 dark:border-blue-400/20 dark:bg-blue-400/10">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-400/15">
                <Star size={15} className="text-blue-500 dark:text-blue-300" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-medium leading-tight text-gray-900 dark:text-[#e8ecf4]">
                  Current balance
                </p>
                <p className="mt-0.5 truncate text-[11px] text-gray-400 dark:text-[#7b869b]">
                  {customer.name}
                </p>
              </div>
            </div>
            <p className="text-xl w-full sm:w-fit font-bold flex flex-wrap items-end gap-1 justify-end text-blue-700/80 tabular-nums tracking-wide dark:text-blue-200">
              {formatAmount(customer.loyaltyPoint ?? 0, currency.locale)}{" "}
              <span className=" text-[11px] text-blue-600/80 dark:text-blue-300/80">
                pts
              </span>
            </p>
          </div>
        )}

        <div>
          <SectionLabel>Loyalty points</SectionLabel>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-blue-400 dark:text-blue-300">
              ★
            </span>
            <input
              type="number"
              min={0}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              placeholder="0"
              className={`h-10 sm:h-11 w-full rounded-lg sm:rounded-xl border border-gray-300 bg-white tracking-[0.05em] px-3.5 text-[13px] outline-none transition focus:ring-2 dark:bg-white/5 dark:text-[#e8ecf4] dark:border-white/15 dark:placeholder:text-[#7b869b] appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield] ${modalInputIdle} pl-9 tabular-nums appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]`}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                }

                if (e.key === "Enter") {
                  handleSave();
                }
              }}
              onWheelCapture={(e) => {
                e.currentTarget.blur();
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-gray-400 dark:text-[#7b869b]">
            Enter the new total points balance for this customer.
          </p>
        </div>
      </div>
    </ModalShell>
  );
}
