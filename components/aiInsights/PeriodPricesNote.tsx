"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Info, X } from "lucide-react";

import {
  PeriodLabelProvider,
  useCurrentPricesNote,
} from "@/components/aiInsights/periodLabel";

const DISMISS_DURATION_DAYS = 30;
const STORAGE_KEY = "rebuzz-period-prices-note-dismissed-until";

const DISMISS_DURATION_MS = DISMISS_DURATION_DAYS * 24 * 60 * 60 * 1000;

function Note() {
  const note = useCurrentPricesNote();

  const [isExpanded, setIsExpanded] = useState(true);
  const [isVisible, setIsVisible] = useState(false);
  const [isReady, setIsReady] = useState(false);

  // Check whether the note is still within its dismissal period.
  useEffect(() => {
    try {
      const dismissedUntil = Number(localStorage.getItem(STORAGE_KEY));

      if (dismissedUntil && dismissedUntil > Date.now()) {
        setIsVisible(false);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        setIsVisible(true);
      }
    } catch {
      // If localStorage is unavailable, show the note normally.
      setIsVisible(true);
    } finally {
      setIsReady(true);
    }
  }, []);

  const handleDismiss = () => {
    try {
      const dismissedUntil = Date.now() + DISMISS_DURATION_MS;

      localStorage.setItem(STORAGE_KEY, String(dismissedUntil));
    } catch {
      // Still hide the note for the current session.
    }

    setIsVisible(false);
  };

  if (!note || !isReady || !isVisible) return null;

  return (
    <div className="relative overflow-hidden mb-2 rounded-xl border border-blue-200/60 bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-white shadow-sm shadow-blue-500/[0.025] dark:border-blue-400/15 dark:from-blue-400/[0.08] dark:via-indigo-400/[0.055] dark:to-[#111827]">
      {/* Accent */}
      <div className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-gradient-to-b from-blue-400 to-indigo-400 dark:from-blue-400/70 dark:to-indigo-400/60" />

      {/* Header */}
      <div className="flex items-center gap-1 pr-2">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-blue-100/30 dark:hover:bg-blue-400/[0.04] sm:px-4"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center text-blue-600 dark:text-blue-300">
            <Info className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold tracking-[0.025em] text-blue-800 dark:text-blue-300">
              Pricing context
            </p>
            <p className="text-[10px] text-blue-700/70 dark:text-blue-300/60">
              How pricing insights are interpreted
            </p>
          </div>

          <ChevronDown
            size={16}
            className={`shrink-0 text-blue-600/70 transition-transform duration-300 dark:text-blue-300/70 ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dismiss */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss pricing context"
          title={`Hide for ${DISMISS_DURATION_DAYS} days`}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-blue-500/60 transition-colors hover:bg-blue-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:text-blue-300/50 dark:hover:bg-blue-400/10 dark:hover:text-blue-200"
        >
          <X size={15} strokeWidth={2} />
        </button>
      </div>

      {/* Collapsible content */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${
          isExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-blue-200/50 px-3.5 py-3 dark:border-blue-400/10 sm:px-4">
            <p className="pl-8 text-[11px] leading-[1.7] text-slate-600 dark:text-slate-300 sm:text-xs">
              {note}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PeriodPricesNote({
  period,
}: {
  period?: { label: string } | null;
}) {
  return (
    <PeriodLabelProvider value={period ? { label: period.label } : null}>
      <Note />
    </PeriodLabelProvider>
  );
}
