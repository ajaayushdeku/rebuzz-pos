"use client";

import { useRef } from "react";
import { Shapes } from "lucide-react";
import ModalShell, { modalGhostButton } from "@/components/ui/ModalShell";
import type { Addon } from "@/lib/types/addons";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 sm:gap-4">
      <span className="shrink-0 text-[11px] font-medium uppercase tracking-[0.06em] text-slate-400 dark:text-[#9aa6bd]">
        {label}
      </span>
      <span className="min-w-0 break-words text-right text-[13px] text-slate-700 dark:text-[#c3ccdc]">
        {children}
      </span>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-[3px] shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">
          {label}
        </p>
        <p className="truncate text-[20px] font-semibold leading-snug tracking-tight text-slate-900 dark:text-[#e8ecf4] sm:text-[22px]">
          {value}
        </p>
      </div>
    </div>
  );
}

export default function AddonDetailModal({
  addon: incomingAddon,
  open,
  onOpenChange,
}: {
  addon: Addon | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { currency } = useCurrency();
  const retainedAddon = useRef<Addon | null>(incomingAddon);
  if (incomingAddon) retainedAddon.current = incomingAddon;
  const addon = incomingAddon ?? retainedAddon.current;

  if (!addon) return null;

  const price = formatCurrencySymbol(
    addon.price,
    currency.symbol,
    currency.locale,
  );
  const hasAvailabilityLimit = addon.maxAvailable !== undefined;

  return (
    <ModalShell
      variant="drawer"
      open={open}
      onClose={() => onOpenChange(false)}
      title="Add-on details"
      subtitle="Configured add-on information"
      icon={Shapes}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      footer={
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className={`${modalGhostButton} w-full rounded-xl border border-gray-200 bg-white py-2.5 text-center text-[12px] hover:bg-gray-50 dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10`}
        >
          Close
        </button>
      }
    >
      <div className="space-y-5 sm:space-y-7">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <Figure label="Price" value={price} />
          <Figure
            label="Maximum available"
            value={hasAvailabilityLimit ? addon.maxAvailable!.toLocaleString() : "No limit"}
          />
        </div>

        <section>
          <h3 className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-[#9aa6bd]">
            Details
          </h3>
          <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/10 dark:border-white/10">
            <DetailRow label="Name">{addon.name}</DetailRow>
            <DetailRow label="Description">
              {addon.description?.trim() || "No description added."}
            </DetailRow>
          </div>
        </section>
      </div>
    </ModalShell>
  );
}
