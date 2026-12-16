"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { HandCoins, X, Banknote, QrCode } from "lucide-react";

import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import type { Credit } from "@/services/apiCredit.client";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "Qr Payment", label: "QR", icon: QrCode },
] as const;

/** Local "YYYY-MM-DD HH:mm:ss.SSS" — the format the credit API expects. */
function formatNow(): string {
  const d = new Date();
  const p = (n: number, l = 2) => String(n).padStart(l, "0");

  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-gray-600 dark:text-[#9aa6bd] sm:text-[11px]">
      {children}
    </span>
  );
}

export default function CreditPaymentModal({
  open,
  onClose,
  credit,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  credit: Credit | null;
  onSuccess?: (fullyPaid: boolean) => void;
}) {
  const { currency } = useCurrency();

  const fmt = (v: number) =>
    formatCurrencySymbol(v, currency.symbol, currency.locale);

  const [mounted, setMounted] = useState(false);
  const [isRendered, setIsRendered] = useState(false);

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep the drawer mounted briefly after closing for the exit animation.
  useEffect(() => {
    if (open) {
      setIsRendered(true);
      return;
    }

    if (!isRendered) return;

    const timeout = window.setTimeout(() => {
      setIsRendered(false);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [open, isRendered]);

  // Reset the form whenever a new credit is opened.
  useEffect(() => {
    if (open && credit) {
      setAmount(String(credit.dueAmount ?? 0));
      setMethod("cash");
    }
  }, [open, credit]);

  // Escape closes the drawer unless a payment is being submitted.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  if (!mounted || !isRendered || !credit) return null;

  const due = credit.dueAmount ?? 0;
  const value = Number(amount);

  const hasValue = amount.trim() !== "" && Number.isFinite(value) && value > 0;

  const isOverDue = hasValue && value > due;
  const isValidValue = hasValue && !isOverDue;
  const remaining = Math.max(0, due - (hasValue ? value : 0));

  const state: "none" | "full" | "partial" | "over" = !hasValue
    ? "none"
    : isOverDue
      ? "over"
      : value >= due
        ? "full"
        : "partial";

  const message =
    state === "over"
      ? `Amount cannot exceed the due of ${fmt(due)}`
      : state === "full"
        ? "This clears the full due"
        : state === "partial"
          ? `${fmt(remaining)} stays due after this payment`
          : "";

  const messageClass =
    state === "over"
      ? "text-red-500 dark:text-red-300"
      : state === "full"
        ? "text-emerald-600 dark:text-emerald-300"
        : "text-amber-600 dark:text-amber-300";

  const inputClass =
    state === "over"
      ? "border-red-300 focus:border-red-400 focus:ring-red-500/20 dark:focus:border-red-400/60 dark:border-red-400/40"
      : state === "full"
        ? "border-emerald-300 focus:border-emerald-400 focus:ring-emerald-500/20 dark:focus:border-emerald-400/60 dark:border-emerald-400/40"
        : "border-gray-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-white/15";

  const handleSubmit = async () => {
    if (saving) return;

    if (!isValidValue) {
      toast.error(
        isOverDue
          ? `Amount cannot exceed the due of ${fmt(due)}`
          : "Enter a valid payment amount",
      );
      return;
    }

    setSaving(true);

    try {
      const res = await fetch(`/api/credit/${credit._id}/add-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentAmount: String(value),
          paidAt: formatNow(),
          paymentMethod: method,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.status === "error") {
        throw new Error(
          data?.data?.message || data?.message || "Failed to record payment",
        );
      }

      toast.success("Payment recorded");
      onSuccess?.(value >= due);
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record payment",
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className={`pointer-events-none fixed inset-0 z-50 flex justify-end ${
        open ? "" : "invisible"
      }`}
      aria-hidden={!open}
    >
      {/* Right-side drawer */}
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Record credit payment"
        className={`pointer-events-auto relative flex h-full w-[min(88vw,34rem)] flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#161d2e] lg:w-[min(42vw,36rem)] ${
          open
            ? "animate-in slide-in-from-right duration-300"
            : "animate-out slide-out-to-right fill-mode-forwards duration-300"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex shrink-0 items-start justify-between border-b border-gray-100 px-6 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">
              <HandCoins size={16} />
            </div>

            <div className="min-w-0">
              <h3 className="text-[13px] font-normal text-[#3c4043] dark:text-[#e8ecf4] sm:text-[15px]">
                Record payment
              </h3>

              <p className="mt-0.5 max-w-xl truncate text-[11px] tracking-wide text-[#9aa0a6] dark:text-[#9aa6bd] sm:text-xs">
                {credit.user?.name || "Customer"}
                {credit.invoiceNo && (
                  <span className="ml-1 tabular-nums">
                    · Invoice #{credit.invoiceNo}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !saving && onClose()}
            disabled={saving}
            aria-label="Close"
            className="-mr-1.5 -mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#9aa6bd] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* Outstanding due */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-4 dark:border-white/10 dark:bg-white/5">
            <SectionLabel>Outstanding due</SectionLabel>

            <p className="mt-1.5 text-[30px] font-semibold leading-none tracking-tight text-gray-900 tabular-nums dark:text-[#e8ecf4]">
              {fmt(due)}
            </p>

            {hasValue && !isOverDue && (
              <div className="mt-4 space-y-1.5 border-t border-gray-200/70 pt-3 dark:border-white/10">
                <div className="flex items-baseline justify-between gap-4 text-[13px]">
                  <span className="text-gray-500 dark:text-[#9aa6bd]">
                    Paying now
                  </span>

                  <span className="font-medium text-gray-700 tabular-nums dark:text-[#c3ccdc]">
                    − {fmt(value)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-4 text-[13px]">
                  <span className="text-gray-500 dark:text-[#9aa6bd]">
                    Remaining after
                  </span>

                  <span
                    className={`font-semibold tabular-nums ${
                      remaining === 0
                        ? "text-emerald-600 dark:text-emerald-300"
                        : "text-amber-600 dark:text-amber-300"
                    }`}
                  >
                    {fmt(remaining)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Amount */}
          <div>
            <div className="flex items-center justify-between">
              <SectionLabel>Amount</SectionLabel>

              <button
                type="button"
                onClick={() => setAmount(String(due))}
                disabled={saving}
                className="text-[11px] font-semibold text-blue-600 transition hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 dark:text-blue-300 dark:hover:text-[#c3d6f4]"
              >
                Pay full due
              </button>
            </div>

            <div className="relative mt-2">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-gray-400 dark:text-[#9aa6bd]">
                {currency.symbol}
              </span>

              <input
                type="number"
                min={0}
                max={due}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                disabled={saving}
                className={`h-11 w-full rounded-xl border bg-white pl-9 pr-3.5 text-[13px] tabular-nums outline-none transition focus:ring-2 disabled:opacity-60 dark:bg-white/5 ${inputClass} appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]`}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                  }
                }}
                onWheelCapture={(e) => {
                  e.currentTarget.blur();
                }}
              />
            </div>

            {message && (
              <p className={`mt-1.5 text-[11px] font-medium ${messageClass}`}>
                {message}
              </p>
            )}
          </div>

          {/* Payment method */}
          <div>
            <SectionLabel>Payment method</SectionLabel>

            <div className="mt-2 grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map(({ value: m, label, icon: Icon }) => {
                const active = method === m;

                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    disabled={saving}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-[13px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 ${
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 dark:border-white/15 dark:bg-transparent dark:text-[#a9b4c7] dark:hover:border-white/25 dark:hover:bg-white/5"
                    }`}
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.8}
                      className={
                        active
                          ? "text-blue-600 dark:text-blue-300"
                          : "text-gray-400 dark:text-[#9aa6bd]"
                      }
                    />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Fixed footer */}
        <footer className="flex shrink-0 items-center gap-2.5 border-t border-gray-100 bg-white px-6 py-4 dark:border-white/10 dark:bg-[#161d2e]">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl px-5 py-3 text-[12px] font-semibold text-gray-600 transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 dark:text-[#a9b4c7] dark:hover:bg-white/10 sm:text-[13px]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || !isValidValue}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            {saving ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Recording Payment...
              </>
            ) : (
              <>
                Record Payment
                {isValidValue && (
                  <span className="tabular-nums">{fmt(value)}</span>
                )}
              </>
            )}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
