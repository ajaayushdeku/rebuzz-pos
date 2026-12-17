"use client";

import { Loader2, Percent, Receipt } from "lucide-react";
import { Tax } from "@/services/apiTaxes.client";
import ModalShell, {
  modalGhostButton,
  modalInput,
  SectionLabel,
} from "@/components/ui/ModalShell";

const EditNormalTaxModal = ({
  open,
  onOpenChange,
  tax,
  form,
  onFormChange,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tax: Tax | null;
  form: { name: string; rate: number | undefined };
  onFormChange: (form: { name: string; rate: number | undefined }) => void;
  onSave: () => void;
  isPending: boolean;
}) => {
  return (
    <ModalShell
      open={open}
      onClose={() => onOpenChange(false)}
      variant="drawer"
      busy={isPending}
      title={tax ? "Edit Tax" : "Create New Tax"}
      subtitle="Name the tax and set the rate applied to taxable items"
      icon={Receipt}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            className={modalGhostButton}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isPending || !form.name.trim() || (form.rate ?? 0) <= 0}
            className="w-full bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 text-[12px] sm:text-sm"
          >
            {isPending ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                Saving...
              </>
            ) : (
              "Save Tax"
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* ── Details ── */}
        <div>
          <div className="mb-3">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-[#95A1B8]">
              Details
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 dark:text-[#6b7588]">
              How this tax appears on invoices
            </p>
          </div>

          <SectionLabel>Tax Name</SectionLabel>
          <input
            value={form.name}
            onChange={(e) => onFormChange({ ...form, name: e.target.value })}
            placeholder="e.g. VAT"
            className={modalInput}
          />
        </div>

        {/* ── Rate ── */}
        <div>
          <div className="mb-3">
            <SectionLabel>Rate</SectionLabel>
            <p className="text-xs text-slate-500 mt-0.5 dark:text-[#6b7588]">
              Percentage added to the taxable amount
            </p>
          </div>

          <SectionLabel>Rate (%)</SectionLabel>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#7b869b]">
              <Percent className="h-3.5 w-3.5" />
            </span>
            <input
              type="number"
              min={0}
              max={100}
              value={form.rate}
              onChange={(e) =>
                onFormChange({
                  ...form,
                  rate:
                    e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
              className={`${modalInput} pl-8`}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                }
              }}
              onWheelCapture={(e) => {
                e.currentTarget.blur();
              }}
              placeholder="0"
            />
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export default EditNormalTaxModal;
