"use client";

import {
  ChartNoAxesCombined,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Info,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

import type { AiSectionState } from "@/hooks/useAiSection";
import {
  useWindowPhrase,
  useComparisonPhrase,
} from "@/components/aiInsights/periodLabel";
import {
  SALES_WINDOW_DAYS,
  type RecommendationKind,
  type SalesRecommendation,
} from "@/lib/ai-insights/sections/salesRecommendations";
import {
  AiSectionBody,
  DismissButton,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
} from "../parts";
import { useState } from "react";

const KIND = {
  warning: {
    icon: TriangleAlert,
    className: "text-amber-500 dark:text-amber-300",
    label: "Warning",
  },
  info: {
    icon: Info,
    className: "text-blue-500 dark:text-blue-300",
    label: "Suggestion",
  },
  success: {
    icon: CircleCheck,
    className: "text-emerald-500 dark:text-emerald-300",
    label: "Working well",
  },
} satisfies Record<
  RecommendationKind,
  { icon: unknown; className: string; label: string }
>;

export default function SalesRecommendationsSection({
  items,
  state,
  onDismiss,
  explanation,
  recommendations = [],
  resultType,
}: {
  /** The recommendations still on the page, after dismissals. */
  items: SalesRecommendation[];
  state: AiSectionState<SalesRecommendation>;
  onDismiss: (id: string) => void;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  // The period these cards describe, or this section's own rolling window
  // when there is none — see components/aiInsights/periodLabel.tsx.
  const windowText = useWindowPhrase(`the last ${SALES_WINDOW_DAYS} days`);
  const comparisonText = useComparisonPhrase(
    `the last ${SALES_WINDOW_DAYS} days against the ${SALES_WINDOW_DAYS} before them`,
  );

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  return (
    <section>
      <SectionHeader
        icon={ChartNoAxesCombined}
        iconClassName="border-cyan-200 bg-cyan-50 text-cyan-600 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-300"
        title="Sales Recommendations"
        // The window is part of the subtitle so nobody reads these as
        // following a date filter this page does not have.
        subtitle={`Based on ${comparisonText}`}
        info={{
          heading: "What is being compared",
          body: `${comparisonText} — so every claim of a rise or fall is against your own trading rather than an outside benchmark.`,
        }}
        actions={
          <div className="flex flex-row w-full md:w-fit items-end justify-end gap-2">
            <SectionRefreshButton
              state={state}
              textClassName="text-cyan-700 hover:bg-cyan-100 border-cyan-300 hover:border-cyan-400 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-400/20 dark:border-cyan-400/40 dark:text-cyan-300"
            />

            <SectionMoreButton
              state={state}
              textClassName="text-cyan-700 hover:bg-cyan-100 border-cyan-300 hover:border-cyan-400 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-400/20 dark:border-cyan-400/40 dark:text-cyan-300"
            />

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
  hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-600
  dark:border-[#293750] dark:bg-[#182338]
  dark:text-[#aab4c4]
  dark:hover:border-cyan-400/40
  dark:hover:bg-cyan-400/10 dark:hover:text-cyan-300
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

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          isBodyExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {resultType === "empty_state_guidance" && explanation ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-cyan-200/80 bg-gradient-to-br from-cyan-50 via-white to-blue-50 px-4 pt-4 pb-3 dark:border-cyan-400/20 dark:from-cyan-400/[0.09] dark:via-[#161d2e] dark:to-blue-400/[0.07]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-cyan-900 dark:text-cyan-200">
                  Let&rsquo;s build stronger sales insights
                </p>
              </div>

              <p className="mt-3 text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-cyan-200/70 pt-3 dark:border-cyan-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-cyan-800 dark:text-cyan-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[10px] font-bold text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-cyan-200/70 pt-3 dark:border-cyan-400/15">
                <p className="text-[11px] text-cyan-700/80 dark:text-cyan-300/70">
                  Better sales data leads to more meaningful recommendations
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-100 px-2.5 py-1 text-[10px] font-semibold text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300">
                  <ChartNoAxesCombined size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="list"
              noSalesMessage={`No sales in ${windowText}, so there is nothing to analyse.`}
              emptyMessage="No sales alerts right now."
            >
              <ul className="flex flex-col gap-2.5">
                {items.map((item) => {
                  const kind = KIND[item.kind];
                  const Icon = kind.icon;
                  return (
                    <li
                      key={item.id}
                      className="relative flex items-center gap-3 rounded-xl border border-[#e3e3e3] bg-white px-4 py-3 dark:border-white/10 dark:bg-[#161d2e]"
                    >
                      <Icon
                        size={16}
                        className={`shrink-0 ${kind.className}`}
                        aria-hidden
                      />
                      <span className="sr-only">{kind.label}:</span>
                      <p className="flex-1 text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                        {item.text}
                      </p>
                      <DismissButton
                        label="this recommendation"
                        onClick={() => onDismiss(item.id)}
                        className="shrink-0"
                      />
                    </li>
                  );
                })}
              </ul>
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
