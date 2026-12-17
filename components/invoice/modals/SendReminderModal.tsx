"use client";

import { Bell, Loader2 } from "lucide-react";
import { formatCurrencySymbol } from "@/utils/helper";
import type { Credit } from "@/services/apiCredit.client";
import type { CurrencyConfig } from "@/providers/CurrencyContext";
import ModalShell, { modalGhostButton } from "@/components/ui/ModalShell";

interface SendReminderModalProps {
  open: boolean;
  onClose: () => void;
  credit: Credit | null;
  currency: CurrencyConfig;
  reminderMessage: string;
  onMessageChange: (message: string) => void;
  sendingReminder: boolean;
  onSubmit: () => void;
}

export default function SendReminderModal({
  open,
  onClose,
  credit,
  currency,
  reminderMessage,
  onMessageChange,
  sendingReminder,
  onSubmit,
}: SendReminderModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      busy={sendingReminder}
      title="Send reminder"
      subtitle={
        credit
          ? `${credit.user?.name || "Customer"} · Due ${formatCurrencySymbol(credit.dueAmount ?? 0, currency.symbol, currency.locale)}`
          : "Send a reminder to the customer"
      }
      icon={Bell}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      variant="drawer"
      maxWidth="max-w-lg"
      footer={
        <div className="flex shrink-0 items-center gap-2.5 ">
          <button
            onClick={onClose}
            disabled={sendingReminder}
            className={modalGhostButton}
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={sendingReminder || !reminderMessage.trim()}
            className="w-full bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 text-[12px] sm:text-sm"
          >
            {sendingReminder ? (
              <span className="flex items-center justify-center gap-1.5">
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </span>
            ) : (
              "Send reminder"
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-2 dark:text-[#9aa6bd]">
            Reminder message
          </label>
          <textarea
            rows={3}
            value={reminderMessage}
            onChange={(e) => onMessageChange(e.target.value)}
            placeholder="Write a reminder message..."
            className="w-full rounded-lg border border-gray-200 dark:bg-white/5 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none dark:border-white/15"
          />
        </div>
      </div>
    </ModalShell>
  );
}
