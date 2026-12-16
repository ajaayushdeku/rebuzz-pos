"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  ChevronDown,
  Clock,
  Cpu,
  RefreshCw,
} from "lucide-react";

import { AI_TROUBLE_SECTION_ID } from "./aiTroubleAnchor";

const REMEDIES = [
  {
    icon: RefreshCw,
    title: "Let automatic fallback handle it",
    body: "When enabled, ReBuzz IQ can automatically try another configured provider if the active provider cannot complete a request. You don't have to switch providers manually.",
  },
  {
    icon: Cpu,
    title: "Choose a different model",
    body: "In the form above. Available models depend on your provider and API key, so choosing another model may help if the current one is unavailable or has reached its limit.",
  },
  {
    icon: ArrowLeftRight,
    title: "Switch to another provider",
    body: "Use the provider cards at the top to switch manually. Each provider keeps its own API key, so you can configure multiple providers and switch between them whenever needed.",
  },
  {
    icon: Clock,
    title: "Or give it a few minutes",
    body: "Some provider limits reset after a short period. If the issue is temporary, the same provider and model may become available again once the limit resets.",
  },
];

const FALLBACK_STEPS = [
  {
    title: "ReBuzz IQ sends the request",
    body: "Your insight generation request is sent to the currently active AI provider using its configured model and API key.",
  },
  {
    title: "The provider request fails",
    body: "If the provider returns an error that qualifies for fallback, ReBuzz IQ detects the failure and moves to the next available configured provider.",
  },
  {
    title: "Another provider is tried",
    body: "ReBuzz IQ automatically attempts the request using another configured provider, without requiring you to change providers manually.",
  },
  {
    title: "The result is returned",
    body: "If another provider successfully completes the request, ReBuzz IQ returns the generated insights as usual.",
  },
  {
    title: "If all attempts fail",
    body: "If no configured provider can complete the request, ReBuzz IQ reports the failure so you can review your provider settings or try again later.",
  },
];

export default function AiTroubleNote() {
  const [showFallbackSteps, setShowFallbackSteps] = useState(false);

  return (
    <section
      id={AI_TROUBLE_SECTION_ID}
      tabIndex={-1}
      className="scroll-mt-4 rounded-2xl border border-[#dadce0] bg-white p-6 focus:outline-none dark:border-white/15 dark:bg-[#161d2e]"
    >
      <h3 className="text-[13px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
        If the AI stops answering
      </h3>

      <p className="mt-1.5 text-[12px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
        An AI provider may fail to complete a request because of temporary
        availability issues, usage limits, or model restrictions. Here are some
        ways to get your ReBuzz IQ insights working again:
      </p>

      <div className="mt-4 space-y-4">
        {REMEDIES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex gap-3">
            <Icon
              className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-300"
              aria-hidden
            />

            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                {title}
              </p>

              <p className="mt-0.5 text-[12px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
                {body}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Automatic fallback explanation */}
      <div className="mt-5 overflow-hidden rounded-xl border border-[#e5e7eb] dark:border-white/10">
        <button
          type="button"
          onClick={() => setShowFallbackSteps((prev) => !prev)}
          aria-expanded={showFallbackSteps}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f8f9fa] dark:hover:bg-white/5"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <RefreshCw
              size={15}
              className="shrink-0 text-blue-600 dark:text-blue-300"
              aria-hidden
            />

            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
                How automatic fallback works
              </p>
              <p className="mt-0.5 text-[11px] text-[#80868b] dark:text-[#9aa6bd]">
                See how ReBuzz IQ handles provider failures
              </p>
            </div>
          </div>

          <ChevronDown
            size={16}
            className={`shrink-0 text-[#80868b] transition-transform duration-200 ${
              showFallbackSteps ? "rotate-180" : ""
            }`}
            aria-hidden
          />
        </button>

        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
            showFallbackSteps ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="overflow-hidden">
            <div className="border-t border-[#e5e7eb] px-4 py-4 dark:border-white/10">
              <div className="space-y-4">
                {FALLBACK_STEPS.map((step, index) => {
                  const isLast = index === FALLBACK_STEPS.length - 1;

                  return (
                    <div key={step.title} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                            isLast
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
                              : "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
                          }`}
                        >
                          {index + 1}
                        </div>

                        {!isLast && (
                          <div className="mt-1 min-h-5 w-px flex-1 bg-[#e5e7eb] dark:bg-white/10" />
                        )}
                      </div>

                      <div className="min-w-0 pb-1">
                        <p className="text-[12px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                          {step.title}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
                          {step.body}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-3 rounded-lg bg-[#f8f9fa] px-3 py-2 text-[11px] leading-relaxed text-[#5f6368] dark:bg-white/5 dark:text-[#a9b4c7]">
                Automatic fallback must be enabled, and alternative providers
                must have valid configurations. Not every provider error is
                eligible for fallback.
              </p>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-[#9aa0a6] dark:text-[#9aa6bd]">
        Provider limits are separate from ReBuzz IQ&rsquo;s own hourly allowance
        shown at the top of this page. ReBuzz IQ&rsquo;s allowance refills
        automatically.
      </p>
    </section>
  );
}
