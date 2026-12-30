"use client";

import { AlertCircle, CheckCircle2, Loader2, Package } from "lucide-react";

import ModalShell from "@/components/ui/ModalShell";

type RecordMenuSuggestionActionModalProps = {
  open: boolean;
  itemName: string;
  entityType: "product" | "addon";
  onClose: () => void;
  onRecord: () => void;
  isPending: boolean;
};

export default function RecordMenuSuggestionActionModal({
  open,
  itemName,
  entityType,
  onClose,
  onRecord,
  isPending,
}: RecordMenuSuggestionActionModalProps) {
  const entityLabel = entityType === "product" ? "product" : "add-on";

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      variant="drawer"
      title="Record Pending Action"
      subtitle="Complete the tracking for your menu suggestion."
      icon={AlertCircle}
      iconColor="#D97706"
      iconBgColor="rgba(245, 158, 11, 0.12)"
      busy={isPending}
      footer={
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-[#171e2b] dark:text-gray-300 dark:hover:bg-white/5"
          >
            Later
          </button>

          <button
            type="button"
            onClick={onRecord}
            disabled={isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#244074] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d3562] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Recording...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Record Action
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Warning */}
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />

          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">
              {entityType === "product"
                ? "Product created successfully"
                : "Add-on created successfully"}
            </p>

            <p className="mt-1 text-sm leading-relaxed text-amber-800 dark:text-amber-400/90">
              The {entityLabel} was created, but its completion could not be
              recorded against this AI suggestion. You can retry recording the
              action below.
            </p>
          </div>
        </div>

        {/* Item information */}
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#171e2b]">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Created {entityLabel}
          </p>

          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#244074]/10 text-[#244074] dark:bg-[#244074]/20 dark:text-blue-300">
              <Package className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                {itemName}
              </p>

              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Already created in your catalogue
              </p>
            </div>
          </div>
        </div>

        {/* Information */}
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
            What happens when you record this action?
          </p>

          <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            The system will retry saving the completion against the original AI
            suggestion. It will not create another {entityLabel}.
          </p>
        </div>
      </div>
    </ModalShell>
  );
}
