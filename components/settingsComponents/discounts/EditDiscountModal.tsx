"use client";

import { Loader2, Percent, BadgePercent } from "lucide-react";
import { Discount } from "@/app/(app)/settings/discount/page";
import { formatCurrencySymbolOnly } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";
import ModalShell, {
  modalGhostButton,
  modalInput,
  SectionLabel,
} from "@/components/ui/ModalShell";
import SelectMenu from "@/components/ui/SelectMenu";
import { DISCOUNT_TYPES } from "@/components/invoice/CreateDiscount";

type DiscountType = "percentage" | "fixed";

type DiscountForm = {
  name: string;
  type: DiscountType;
  rate: number | undefined;
};

// const inputClass =
//   "w-full h-9 rounded-lg border border-slate-200 px-3 text-[13px] text-slate-800 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:placeholder:text-[#7b869b]";

const EditDiscountModal = ({
  open,
  onOpenChange,
  editTarget,
  form,
  onFormChange,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editTarget: Discount | null;
  form: DiscountForm;
  onFormChange: (form: DiscountForm) => void;
  onSave: () => void;
  isPending: boolean;
}) => {
  const { currency } = useCurrency();

  return (
    <ModalShell
      open={open}
      onClose={() => onOpenChange(false)}
      variant="drawer"
      busy={isPending}
      title={editTarget ? "Edit Discount" : "Create New Discount"}
      subtitle="Set how much comes off and how it's calculated"
      icon={BadgePercent}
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
            ) : editTarget ? (
              "Update Discount"
            ) : (
              "Create Discount"
            )}
          </button>
        </div>
      }
    >
      {/* ── Details ── */}
      <div className="space-y-5">
        <div>
          <div className="mb-3">
            <SectionLabel>Details</SectionLabel>
            <p className="text-xs text-slate-500 mt-0.5 dark:text-[#6b7588]">
              A clear name helps staff pick the right discount
            </p>
          </div>

          <SectionLabel>Discount Name</SectionLabel>
          <input
            value={form.name}
            onChange={(e) => onFormChange({ ...form, name: e.target.value })}
            placeholder="e.g. Seasonal Sale"
            className={modalInput}
          />
        </div>

        {/* ── Amount ── */}
        <div>
          <div className="mb-3">
            <SectionLabel>Amount</SectionLabel>
            <p className="text-xs text-slate-500 mt-0.5 dark:text-[#6b7588]">
              Choose a percentage of the total or a fixed amount
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel>Type</SectionLabel>

              <SelectMenu
                value={form.type}
                options={DISCOUNT_TYPES}
                onChange={(type) =>
                  onFormChange({
                    ...form,
                    type: type as DiscountType,
                  })
                }
                className="w-full"
                capitalize={false}
                aria-label="Discount type"
              />
            </div>

            <div>
              <SectionLabel>Value</SectionLabel>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400 dark:text-[#7b869b]">
                  {form.type === "percentage" ? (
                    <Percent size={11} />
                  ) : (
                    formatCurrencySymbolOnly(currency.symbol)
                  )}
                </span>
                <input
                  type="number"
                  min={0}
                  value={form.rate}
                  onChange={(e) =>
                    onFormChange({
                      ...form,
                      rate:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  className={`${modalInput} pl-7`}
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
        </div>
      </div>
    </ModalShell>
  );
};

export default EditDiscountModal;
