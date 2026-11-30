"use client";

import { Check, Receipt, Sparkles } from "lucide-react";

export default function ReceiptPreviewLoading() {
  return (
    <div className="relative flex h-dvh items-center justify-center overflow-hidden bg-blue-50 px-5 dark:bg-[#0f1420]">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl dark:bg-blue-500/10" />
        <div className="absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-indigo-200/30 blur-3xl dark:bg-indigo-500/10" />
      </div>

      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        {/* Receipt illustration */}
        <div className="relative mb-8 flex h-28 w-28 items-center justify-center">
          <div className="absolute inset-1 rounded-[2rem] bg-[#244074]/10 blur-xl dark:bg-blue-400/10" />

          {/* Receipt document */}
          <div className="relative flex h-24 w-20 -rotate-3 flex-col items-center overflow-hidden rounded-xl border border-[#244074]/15 bg-white px-3 py-3 shadow-[0_8px_30px_rgba(36,64,116,0.10)] dark:border-white/10 dark:bg-[#1b263a]">
            <div className="mb-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#244074]/10 dark:bg-blue-400/15">
              <Receipt
                size={15}
                className="text-[#244074] dark:text-[#8db5f5]"
              />
            </div>

            <div className="mb-2 h-1 w-11 rounded-full bg-gray-300 dark:bg-white/20" />

            <div className="mb-1.5 flex w-full items-center justify-between">
              <div className="h-1 w-5 rounded-full bg-gray-200 dark:bg-white/15" />
              <div className="h-1 w-4 rounded-full bg-gray-200 dark:bg-white/15" />
            </div>

            <div className="mb-1.5 flex w-full items-center justify-between">
              <div className="h-1 w-7 rounded-full bg-gray-200 dark:bg-white/15" />
              <div className="h-1 w-5 rounded-full bg-gray-200 dark:bg-white/15" />
            </div>

            <div className="my-1 w-full border-t border-dashed border-gray-200 dark:border-white/15" />

            <div className="mt-1 flex w-full items-center justify-between">
              <div className="h-1 w-5 rounded-full bg-[#244074]/30 dark:bg-blue-300/30" />
              <div className="h-1 w-6 rounded-full bg-[#244074]/30 dark:bg-blue-300/30" />
            </div>

            {/* Scanning animation */}
            <div className="absolute inset-x-0 top-0 h-full animate-invoice-scan bg-gradient-to-b from-transparent via-blue-400/10 to-transparent" />
          </div>

          {/* Floating sparkle */}
          <div className="absolute -right-1 top-1 flex h-8 w-8 animate-pulse items-center justify-center rounded-xl border border-blue-100 bg-white shadow-sm dark:border-white/10 dark:bg-[#202d43]">
            <Sparkles
              size={15}
              className="text-[#244074] dark:text-[#8db5f5]"
            />
          </div>

          {/* Payment confirmation indicator */}
          <div className="absolute -bottom-1 -left-2 flex h-8 w-8 items-center justify-center rounded-xl border border-blue-100 bg-white shadow-sm dark:border-white/10 dark:bg-[#202d43]">
            <Check size={15} className="text-emerald-500" />
          </div>
        </div>

        {/* Loading message */}
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-white">
            Preparing your receipt
          </h2>

          <p className="text-sm leading-relaxed text-gray-500 dark:text-[#9ca9bc]">
            Retrieving payment details and getting your receipt ready.
          </p>
        </div>

        {/* Indeterminate progress */}
        <div className="mt-8 w-full max-w-[260px]">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wide text-gray-400 dark:text-[#8492a8]">
              PLEASE WAIT
            </span>

            <span className="text-[11px] font-semibold text-[#244074] dark:text-[#8db5f5]">
              Loading...
            </span>
          </div>

          <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
            <div className="h-full w-2/5 animate-invoice-progress rounded-full bg-gradient-to-r from-[#244074] via-[#4776bc] to-[#244074] dark:from-[#5b8bd1] dark:via-[#9bbdf0] dark:to-[#5b8bd1]" />
          </div>
        </div>

        <p className="mt-8 text-[11px] text-gray-400 dark:text-[#718098]">
          Powered by Rebuzz IQ
        </p>
      </div>
    </div>
  );
}
