"use client";

import { useState } from "react";

import {
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Flame,
  Hourglass,
  Lightbulb,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";

import type { AiSectionState } from "@/hooks/useAiSection";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";

import {
  HOUR_WINDOW_DAYS,
  ordersLabel,
  type HourInsight,
  type SlotKind,
} from "@/lib/ai-insights/sections/hourPlaybook";

import {
  AiSectionBody,
  CardGrid,
  SectionHeader,
  SectionRefreshButton,
  useMoney,
} from "../parts";

/**
 * Defines the visual treatment for each busyness level.
 * The same tone is used for the time badge, metrics and card gradient.
 */
function busynessTone(percent: number) {
  if (percent < 34) {
    return {
      pill: "bg-red-100 text-red-600 dark:bg-red-400/10 dark:text-red-300",
      text: "text-red-600 dark:text-red-300",
      tile: "bg-red-200/80 text-red-600 dark:bg-red-400/10 dark:text-red-300",
      gradient: [
        "bg-gradient-to-b from-red-500/[0.12] via-red-500/[0.035] to-transparent",
        "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
      ].join(" "),
    };
  }

  if (percent < 75) {
    return {
      pill: "bg-amber-100 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
      text: "text-amber-600 dark:text-amber-300",
      tile: "bg-amber-200/80 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
      gradient: [
        "bg-gradient-to-b from-amber-500/[0.12] via-amber-500/[0.035] to-transparent",
        "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
      ].join(" "),
    };
  }

  return {
    pill: "bg-emerald-100 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300",
    text: "text-emerald-600 dark:text-emerald-300",
    tile: "bg-emerald-200/80 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    gradient: [
      "bg-gradient-to-b from-emerald-500/[0.12] via-emerald-500/[0.035] to-transparent",
      "dark:from-emerald-400/[0.13] dark:via-emerald-400/[0.045] dark:to-transparent",
    ].join(" "),
  };
}

const KIND_LABEL: Record<SlotKind, string> = {
  peak: "Busiest hour",
  quiet: "Quietest hour",
  "low-spend": "Lowest spend",
};

/**
 * Icon associated with each type of hourly insight.
 */
const KIND_ICON: Record<SlotKind, LucideIcon> = {
  peak: Flame,
  quiet: Hourglass,
  "low-spend": Coins,
};

function KindLabel({ kind }: { kind: SlotKind }) {
  return (
    <span className="flex flex-row items-center gap-0.5">
      {KIND_LABEL[kind]}
    </span>
  );
}

export default function HourPlaybookSection({
  items,
  state,
  onDismiss,
  explanation,
  recommendations = [],
  resultType,
}: {
  items: HourInsight[];
  state: AiSectionState<HourInsight>;
  onDismiss: (id: string) => void;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  // The period these cards describe, or this section's own rolling window.
  const windowText = useWindowPhrase(`the last ${HOUR_WINDOW_DAYS / 7} weeks`);

  const money = useMoney();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  return (
    <section>
      <SectionHeader
        icon={Clock}
        iconClassName="border-violet-200 bg-gradient-to-br from-violet-100 to-violet-100 text-violet-700 dark:border-violet-400/20 dark:bg-gradient-to-br dark:from-violet-400/15 dark:to-violet-400/10 dark:text-violet-300"
        title="Hour-by-Hour Playbook"
        subtitle={`Your busiest and quietest hours in ${windowText}, and what to do in each`}
        info={{
          heading: "How the hours are ranked",
          body: `Every bill from ${windowText} is grouped by the hour it was rung up, then averaged, so one exceptional day does not move an hour on its own.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <SectionRefreshButton
                state={state}
                textClassName="text-violet-600 hover:bg-violet-100 border-violet-300 hover:border-violet-400 dark:hover:border-violet-400/60 dark:hover:bg-violet-400/20 dark:border-violet-400/40 dark:text-violet-300"
              />
            )}

            {/* Collapse / Expand */}
            <button
              type="button"
              onClick={() => setIsBodyExpanded((prev) => !prev)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
              title={isBodyExpanded ? "Collapse section" : "Expand section"}
              className="
                inline-flex shrink-0 items-center justify-center
                rounded-lg border border-[#e2e6ed]
                bg-white p-2 text-[#737b89]
                transition-all duration-200
                hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600
                dark:border-white/10 dark:bg-white/[0.04]
                dark:text-[#aab4c4]
                dark:hover:border-violet-400/40
                dark:hover:bg-violet-400/10 dark:hover:text-violet-300
              "
            >
              {isBodyExpanded ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>
          </div>
        }
      />

      {/* Expandable section body */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          isBodyExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {resultType === "empty_state_guidance" && explanation ? (
            /* Empty-state guidance */
            <div className="mt-4 overflow-hidden rounded-xl border border-violet-200/80 bg-gradient-to-br from-violet-50 via-white to-blue-50 px-4 pt-4 pb-3 dark:border-violet-400/20 dark:from-violet-400/[0.09] dark:via-[#171b27] dark:to-blue-400/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-violet-900 dark:text-violet-200">
                  Let&rsquo;s unlock your hourly trends
                </p>
              </div>

              <p className="mt-3 text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-violet-200/70 pt-3 dark:border-violet-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-violet-800 dark:text-violet-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
                          {index + 1}
                        </span>

                        <p className="text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-violet-200/70 pt-3 dark:border-violet-400/15">
                <p className="text-[11px] text-violet-700/80 dark:text-violet-300/70">
                  Better hourly data leads to clearer staffing decisions
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-2.5 py-1 text-[10px] font-semibold text-violet-700 dark:bg-violet-400/10 dark:text-violet-300">
                  <Clock size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            /* Hourly insight cards */
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`Not enough orders in ${windowText} to read an hourly pattern. It needs at least 20 orders over 7 trading days.`}
              nothingFlaggedMessage="Your hours are evenly busy. No hour stands out right now."
              emptyMessage="No hourly plays right now."
            >
              <CardGrid>
                {items.map((item) => {
                  const tone = busynessTone(item.busynessPct);
                  const Icon = KIND_ICON[item.kind];

                  return (
                    <article
                      key={item.id}
                      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white dark:border-white/[0.08] dark:bg-[#1b2432] ${tone.gradient}`}
                    >
                      <div className="relative flex flex-1 flex-col gap-4 p-4 sm:p-5">
                        {/* Header */}
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tone.tile}`}
                          >
                            <Icon size={24} strokeWidth={2.2} aria-hidden />
                          </div>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${tone.pill}`}
                              >
                                <Clock size={11} aria-hidden />
                                {item.time}
                              </span>

                              <span className="inline-flex items-center rounded-full border border-[#e7eaf0] bg-white/60 px-2 py-1 text-[10px] font-semibold text-[#788497] dark:border-white/[0.08] dark:bg-white/[0.035] dark:text-[#aab6c8]">
                                <KindLabel kind={item.kind} />
                              </span>
                            </div>

                            <h3 className="text-[14px] font-bold leading-snug text-[#263247] dark:text-[#e5ebf4]">
                              {item.title}
                            </h3>
                          </div>

                          {/* Dismiss */}
                          <button
                            type="button"
                            onClick={() => onDismiss(item.id)}
                            aria-label={`Dismiss ${item.time} ${item.title}`}
                            title="Dismiss insight"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9aa3b1] transition-colors hover:bg-red-50 hover:text-red-500 dark:text-[#8997aa] dark:hover:bg-red-400/10 dark:hover:text-red-300"
                          >
                            <X size={15} />
                          </button>
                        </div>

                        {/* Metrics */}
                        <div className="grid grid-cols-3 divide-x divide-[#e9edf2] rounded-xl border border-[#e9edf2] bg-white/35 py-3 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-white/[0.025]">
                          <div className="min-w-0 px-2.5 text-center">
                            <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                              Busyness
                            </p>

                            <p
                              className={`mt-1 text-[15px] font-extrabold tabular-nums ${tone.text}`}
                            >
                              {item.busynessPct}%
                            </p>

                            <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#8997ac]">
                              of busiest hour
                            </p>
                          </div>

                          <div className="min-w-0 px-2.5 text-center">
                            <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                              Orders / day
                            </p>

                            <p className="mt-1 text-[15px] font-extrabold tabular-nums text-[#344156] dark:text-[#e0e7f1]">
                              {ordersLabel(item.ordersPerDay)}
                            </p>

                            <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#8997ac]">
                              daily average
                            </p>
                          </div>

                          <div className="min-w-0 px-2.5 text-center">
                            <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                              Per order
                            </p>

                            <p className="mt-1 truncate text-[15px] font-extrabold tabular-nums text-[#344156] dark:text-[#e0e7f1]">
                              {item.avgOrder === null
                                ? "—"
                                : money(item.avgOrder)}
                            </p>

                            <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#8997ac]">
                              average value
                            </p>
                          </div>
                        </div>

                        {/* What's happening */}
                        <div className="rounded-xl border border-[#e9edf2] bg-white/35 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
                          <div className="mb-2 flex items-center gap-2">
                            <Clock
                              size={13}
                              className="shrink-0 text-[#8994a3] dark:text-[#9ba9bc]"
                            />

                            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
                              What&rsquo;s happening
                            </span>
                          </div>

                          <p className="text-[12px] leading-[1.7] text-[#687487] dark:text-[#b0bdcf]">
                            {item.description}
                          </p>
                        </div>

                        {/* Practical tips */}
                        {item.tips.length > 0 && (
                          <div className="mt-auto rounded-xl border border-[#edf0f4] bg-[#fafbfd]/70 px-3.5 py-3 dark:border-white/[0.07] dark:bg-white/[0.025]">
                            <div className="mb-3 flex items-center gap-2">
                              <Lightbulb
                                size={13}
                                className="shrink-0 text-amber-600 dark:text-amber-300"
                              />

                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
                                Play for this hour
                              </span>

                              <div className="h-px flex-1 bg-[#e9edf2] dark:bg-white/[0.08]" />
                            </div>

                            <div className="space-y-2">
                              {item.tips.map((tip, index) => (
                                <div
                                  key={`${index}-${tip}`}
                                  className="flex items-start gap-2.5"
                                >
                                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#a0a9b7] dark:bg-[#718096]" />

                                  <p className="text-[11px] leading-[1.6] text-[#687487] dark:text-[#b0bdcf]">
                                    {tip}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
