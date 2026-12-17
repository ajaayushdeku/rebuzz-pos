"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLockAppScroll } from "@/hooks/useLockAppScroll";

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.09em] text-gray-600  dark:text-[#9aa6bd]">
      {children}
    </span>
  );
}

export const modalInput =
  "h-10 sm:h-11 mt-1 w-full rounded-lg sm:rounded-xl border border-gray-300 bg-white px-3.5 text-[13px] outline-none transition focus:ring-2 dark:bg-white/5 dark:text-[#e8ecf4] dark:border-white/15 dark:placeholder:text-[#7b869b] appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]";
export const modalInputIdle =
  "border-gray-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-white/15";
export const modalInputError =
  "border-red-300 focus:border-red-400 focus:ring-red-500/20 dark:border-red-400/50";

/**
 * Matching treatment for a shadcn <SelectTrigger>. Its base sets height via
 * `data-[size=default]:h-9` — an attribute selector — so the override has to
 * carry the same variant prefix or it loses on specificity and stays 36px.
 */
export const modalSelectTrigger =
  "w-full data-[size=default]:h-11 rounded-xl bg-white px-3.5 text-[13px] shadow-none focus-visible:ring-2 dark:bg-white/5 dark:text-[#e8ecf4]";
export const modalSelectTriggerIdle =
  "border-gray-200 focus-visible:border-blue-500 focus-visible:ring-blue-500/20 dark:border-white/15";
export const modalSelectTriggerError =
  "border-red-300 focus-visible:border-red-400 focus-visible:ring-red-500/20";

export const modalGhostButton =
  "shrink-0 rounded-xl px-5 py-2 sm:py-3 text-[12px] sm:text-[13px] font-semibold text-gray-600 transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 dark:text-[#c3ccdc] dark:hover:bg-white/10 dark:hover:text-white";
export const modalPrimaryButton =
  "flex w-full items-center justify-center gap-2 rounded-xl py-2.5 sm:py-3 text-[12px] sm:text-[13px] font-bold text-white shadow-md transition-all disabled:cursor-not-allowed disabled:opacity-50";

const subscribeToNothing = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Renders children into <body>, parked off-screen. Used for the invoice
 * previews that jsPDF rasterises — they must be painted but never seen.
 */
export function OffscreenLayer({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none absolute -left-[99999px] top-0 print:hidden"
    >
      {children}
    </div>,
    document.body,
  );
}

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  variant?: "modal" | "drawer";
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconColor?: string;
  iconBgColor?: string;
  busy?: boolean;

  maxWidth?: string;
  bodyMaxHeight?: string;
  bodyMinHeight?: string;
  footer?: React.ReactNode;
  hideHeader?: boolean;
  children: React.ReactNode;
}

export default function ModalShell({
  open,
  onClose,
  variant = "modal",
  title,
  subtitle,
  icon: Icon,
  iconColor = "text-blue-600 dark:text-[#7ba2e3]",
  iconBgColor = "bg-blue-50 dark:bg-blue-400/10",
  busy = false,
  maxWidth = "max-w-xl",

  bodyMaxHeight = "max-h-[65vh]",
  bodyMinHeight,
  footer,
  hideHeader = false,
  children,
}: ModalShellProps) {
  const isDrawer = variant === "drawer";
  const mounted = useSyncExternalStore(
    subscribeToNothing,
    getClientSnapshot,
    getServerSnapshot,
  );

  const [isRendered, setIsRendered] = useState(false);

  useEffect(() => {
    if (!isDrawer) return;

    if (open) {
      setIsRendered(true);
      return;
    }

    if (!isRendered) return;

    const timeout = window.setTimeout(() => setIsRendered(false), 300);
    return () => window.clearTimeout(timeout);
  }, [open, isDrawer, isRendered]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  useLockAppScroll(open && !isDrawer);

  if (!mounted || (isDrawer ? !isRendered : !open)) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 print:hidden ${
        isDrawer
          ? "pointer-events-none flex justify-end"
          : "pointer-events-auto flex items-center justify-center bg-gray-900/50 p-4 dark:bg-black/70"
      }`}
      onClick={!isDrawer ? () => !busy && onClose() : undefined}
    >
      <div
        role="dialog"
        aria-modal={!isDrawer}
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`relative overflow-hidden bg-white shadow-2xl dark:bg-[#161d2e] ${
          isDrawer
            ? `pointer-events-auto flex h-full w-[min(88vw,34rem)] flex-col border-l border-slate-200 dark:border-white/10 lg:w-[min(42vw,36rem)] ${
                open
                  ? "animate-in slide-in-from-right duration-300"
                  : "animate-out slide-out-to-right fill-mode-forwards duration-300"
              }`
            : `w-full ${maxWidth} rounded-2xl ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 duration-200 dark:ring-white/10`
        }`}
      >
        {hideHeader && !busy && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-[#9aa6bd] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        )}

        {!hideHeader && (
          <div className="flex items-start justify-between border-b border-gray-100 px-6 py-4 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-3">
              {Icon && (
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconBgColor}`}
                >
                  <Icon size={16} className={`${iconColor}`} />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="flex items-center gap-1.5 text-[13px] sm:text-[15px] font-normal text-[#3c4043] dark:text-[#e8ecf4]">
                  {title}
                </h3>
                {subtitle && (
                  <p className="mt-0.5 text-[11px] sm:text-xs   max-w-xl truncate  tracking-wide text-[#9aa0a6] dark:text-[#9aa6bd]">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => !busy && onClose()}
              aria-label="Close"
              className="-mr-1.5 -mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-[#9aa6bd] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
            >
              <X size={16} strokeWidth={2.2} />
            </button>
          </div>
        )}

        <div
          className={`${
            isDrawer ? "min-h-0 flex-1" : `${bodyMaxHeight} ${bodyMinHeight}`
          } overflow-y-auto px-6 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        >
          {children}
        </div>

        {footer && (
          <div
            className={`shrink-0 border-t border-gray-100 px-6 py-2 z-1 dark:border-white/10 ${
              isDrawer ? "bg-gray-50/60 dark:bg-white/5" : ""
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

interface DocumentRowProps {
  icon: LucideIcon;
  label: string;
  description: string;
  selected?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  trailing?: React.ReactNode;
}

/**
 * One invoice document (proforma / invoice / tax invoice) as a row.
 * Selectable when `onSelect` is given, otherwise a static row with actions.
 */
export function DocumentRow({
  icon: Icon,
  label,
  description,
  selected = false,
  onSelect,
  disabled = false,
  trailing,
}: DocumentRowProps) {
  const selectable = typeof onSelect === "function";

  const body = (
    <div className="flex w-full items-center gap-3">
      {/* Icon */}
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
          selected
            ? "bg-blue-100 text-blue-600 dark:bg-blue-400/15 dark:text-[#a8c4ee]"
            : "bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-[#9aa6bd]"
        }`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </div>

      {/* Details */}
      <div className="min-w-0 flex-1 text-left">
        <p
          className={`text-[12px] font-semibold leading-tight sm:text-[13px] ${
            selected
              ? "text-blue-700 dark:text-[#a8c4ee]"
              : "text-slate-800 dark:text-[#e8ecf4]"
          }`}
        >
          {label}
        </p>

        {description && (
          <p className="mt-1 text-[10px] leading-relaxed text-slate-500 dark:text-[#9aa6bd] sm:text-[11px]">
            {description}
          </p>
        )}
      </div>

      {/* Selection indicator / trailing content */}
      {selectable ? (
        <span
          className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
            selected
              ? "border-blue-500 bg-blue-500"
              : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/[0.03]"
          }`}
        >
          {selected && (
            <Check className="h-3 w-3 text-white" strokeWidth={2.5} />
          )}
        </span>
      ) : (
        trailing && (
          <div className="ml-auto flex shrink-0 items-center justify-end">
            {trailing}
          </div>
        )
      )}
    </div>
  );

  const base =
    "flex w-full items-center rounded-xl border px-3 py-3 transition-all duration-150";

  if (selectable) {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={disabled}
        onClick={onSelect}
        className={`${base} focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${
          selected
            ? "border-blue-300 bg-blue-50/70 hover:border-blue-400 dark:border-blue-400/40 dark:bg-blue-400/[0.08] dark:hover:border-blue-400/60"
            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.02] dark:hover:border-white/20 dark:hover:bg-white/[0.05]"
        }`}
      >
        {body}
      </button>
    );
  }

  return (
    <div
      className={`${base} border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20`}
    >
      {body}
    </div>
  );
}
