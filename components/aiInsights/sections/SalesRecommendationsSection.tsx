"use client";

import {
  ChartNoAxesCombined,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Info,
  Sparkles,
  TriangleAlert,
  ThumbsDown,
  ThumbsUp,
  Lightbulb,
  ArrowUpRight,
  Loader2,
  ClipboardList,
  Target,
} from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import type { AiSectionState } from "@/hooks/useAiSection";
import type { useReviewSalesRecommendation } from "@/hooks/usePeriodInsights";

import {
  useWindowPhrase,
  useComparisonPhrase,
} from "@/components/aiInsights/periodLabel";

import {
  SALES_WINDOW_DAYS,
  type RecommendationKind,
  type SalesRecommendation,
} from "@/lib/ai-insights/sections/salesRecommendations";

import type {
  PeriodKind,
  SalesRecommendationDecision,
} from "@/services/apiPeriodInsights.client";

import {
  AiSectionBody,
  CardGrid,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
} from "../parts";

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
  {
    icon: typeof Info;
    className: string;
    label: string;
  }
>;

const PRIORITY = {
  high: {
    label: "High priority",
    className:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300",
  },
  medium: {
    label: "Medium priority",
    className:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },
  low: {
    label: "Low priority",
    className:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  },
} as const;

const TYPE_LABELS = {
  pricing: "Pricing",
  inventory: "Inventory",
  promotion: "Promotion",
  visibility: "Visibility",
  cost: "Cost management",
  product: "Product performance",
} as const;

// const INITIAL_VISIBLE_ITEMS = 3;
// const LOAD_MORE_COUNT = 3;

type ReviewMutation = ReturnType<typeof useReviewSalesRecommendation>;

function formatMetric(value: number, format: string) {
  const formatted = new Intl.NumberFormat("en-NP", {
    maximumFractionDigits: 2,
  }).format(value);

  if (format === "currency") return `Rs. ${formatted}`;
  if (format === "percent") return `${formatted}%`;

  return formatted;
}

export default function SalesRecommendationsSection({
  items,
  state,
  kind: periodKind,
  periodId,
  promptVersion,
  isAdmin,
  reviewMutation,
  explanation,
  recommendations = [],
  resultType,
}: {
  items: SalesRecommendation[];
  state: AiSectionState<SalesRecommendation>;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  isAdmin: boolean;
  reviewMutation: ReviewMutation;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(`the last ${SALES_WINDOW_DAYS} days`);

  const comparisonText = useComparisonPhrase(
    `the last ${SALES_WINDOW_DAYS} days against the ${SALES_WINDOW_DAYS} before them`,
  );

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);
  // const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);
  const [expandedPlans, setExpandedPlans] = useState<string[]>([]);

  // const visibleItems = items.slice(0, visibleCount);
  // const hasMoreVisibleItems = visibleCount < items.length;

  // const handleLoadMore = () => {
  //   setVisibleCount((prev) => Math.min(prev + LOAD_MORE_COUNT, items.length));
  // };

  // const handleShowLess = () => {
  //   setVisibleCount((prev) =>
  //     Math.max(INITIAL_VISIBLE_ITEMS, prev - LOAD_MORE_COUNT),
  //   );
  // };

  const handleReview = async (
    item: SalesRecommendation,
    decision: SalesRecommendationDecision,
  ) => {
    if (!isAdmin) {
      toast.error("Only the business admin can review recommendations.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved recommendation.");
      return;
    }

    try {
      await reviewMutation.mutateAsync({
        kind: periodKind,
        id: periodId,
        promptVersion,
        suggestionId: item.id,
        decision,
      });

      toast.success(
        decision === "approved"
          ? "Recommendation approved. Its action plan is now available."
          : "Recommendation marked as unsuitable.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't save your recommendation review.",
      );
    }
  };

  return (
    <section>
      <SectionHeader
        icon={ChartNoAxesCombined}
        iconClassName="border-cyan-200 bg-cyan-50 text-cyan-600 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-300"
        title="Sales Recommendations"
        subtitle={`Based on ${comparisonText}`}
        info={{
          heading: "What is being compared",
          body: `${comparisonText} — so every claim of a rise or fall is against your own trading rather than an outside benchmark.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <>
                <SectionRefreshButton
                  state={state}
                  textClassName="text-cyan-700 hover:bg-cyan-100 border-cyan-300 hover:border-cyan-400 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-400/20 dark:border-cyan-400/40 dark:text-cyan-300"
                />

                <SectionMoreButton
                  state={state}
                  textClassName="text-cyan-700 hover:bg-cyan-100 border-cyan-300 hover:border-cyan-400 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-400/20 dark:border-cyan-400/40 dark:text-cyan-300"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => setIsBodyExpanded((prev) => !prev)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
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
            <div className="mt-4 overflow-hidden rounded-xl border border-cyan-200/80 bg-gradient-to-br from-cyan-50 via-white to-blue-50 px-4 pb-3 pt-4 dark:border-cyan-400/20 dark:from-cyan-400/[0.09] dark:via-[#161d2e] dark:to-blue-400/[0.07]">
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
              emptyMessage="No sales recommendations right now."
            >
              <CardGrid>
                {items.map((item) => {
                  const kind = KIND[item.kind];
                  const Icon = kind.icon;
                  const priority = PRIORITY[item.recommendation.priority];

                  const isApproved = item.status === "approved";
                  const isDisapproved = item.status === "disapproved";

                  const isReviewing =
                    reviewMutation.isPending &&
                    reviewMutation.variables?.suggestionId === item.id;

                  return (
                    <article
                      key={item.id}
                      className="overflow-hidden rounded-xl border border-[#e2e6ed] bg-white dark:border-white/10 dark:bg-[#161d2e]"
                    >
                      <div className="grid md:grid-cols-2">
                        {/* Analysis */}
                        <div className="min-w-0 border-b border-[#e9ecf1] p-3.5 md:border-b-0 md:border-r dark:border-white/10">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#727b8a] dark:text-[#aab4c4]">
                              <Icon size={14} className={kind.className} />
                              {kind.label}
                            </span>

                            <span className="rounded-md bg-[#f3f5f8] px-2 py-1 text-[10px] font-medium text-[#697386] dark:bg-white/5 dark:text-[#aab4c4]">
                              {item.subject.type === "business"
                                ? "Business"
                                : item.subject.type === "category"
                                  ? "Category"
                                  : "Product"}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-sm font-semibold text-[#273244] dark:text-[#e8ecf4]">
                            {item.analysis.title}
                          </h3>

                          <p className="mt-1.5 break-words text-[12px] leading-[1.7] text-[#657184] dark:text-[#aab4c4]">
                            {item.analysis.summary}
                          </p>

                          {/* Supporting figures */}
                          {item.analysis.metrics.length > 0 && (
                            <div className="mt-3">
                              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#929baa] dark:text-[#8492a9]">
                                Supporting figures
                              </p>

                              <div
                                className="
                      flex gap-2 overflow-x-auto pb-2
                      [scrollbar-width:thin]
                      [scrollbar-color:#cbd5e1_transparent]
                      dark:[scrollbar-color:#475569_transparent]
                    "
                              >
                                {item.analysis.metrics.map((metric, index) => (
                                  <div
                                    key={`${metric.label}-${index}`}
                                    className="
                          min-w-[112px] shrink-0 rounded-lg
                          border border-[#e9ecf1] bg-[#f8f9fb]
                          px-3 py-2
                          dark:border-white/10 dark:bg-white/[0.035]
                        "
                                  >
                                    <p className="truncate text-[10px] text-[#8490a0] dark:text-[#8492a9]">
                                      {metric.label}
                                    </p>

                                    <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#344054] dark:text-[#e8ecf4]">
                                      {formatMetric(
                                        metric.value,
                                        metric.format,
                                      )}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Subject */}
                          <div className="mt-3 flex items-center gap-2 border-t border-[#edf0f4] pt-2.5 dark:border-white/10">
                            <Target
                              size={13}
                              className="shrink-0 text-[#8993a3]"
                            />

                            <p className="min-w-0 break-words text-[11px] text-[#7a8493] dark:text-[#9ca9bc]">
                              Subject:{" "}
                              <span className="font-semibold text-[#465164] dark:text-[#d4dbea]">
                                {item.subject.name}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Recommendation */}
                        <div className="flex min-w-0 flex-col p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                              <Lightbulb size={14} />
                              Recommended action
                            </span>

                            <span
                              className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${priority.className}`}
                            >
                              {priority.label}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-sm font-semibold text-[#273244] dark:text-[#e8ecf4]">
                            {item.recommendation.title}
                          </h3>

                          <p className="mt-1.5 break-words text-[12px] leading-[1.7] text-[#657184] dark:text-[#aab4c4]">
                            {item.recommendation.description}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[10px] font-semibold text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-300">
                              {TYPE_LABELS[item.recommendation.type]}
                            </span>
                          </div>

                          {/* Review status */}
                          <div className="mt-3 border-t border-[#edf0f4] pt-3 dark:border-white/10">
                            {isApproved ? (
                              <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <CircleCheck size={15} />
                                Approved by business owner
                              </div>
                            ) : isDisapproved ? (
                              <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                                <Info size={15} />
                                Marked as unsuitable
                              </div>
                            ) : (
                              <>
                                <p className="mb-2.5 text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                                  Review this recommendation to see its proposed
                                  action plan.
                                </p>

                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleReview(item, "approved")
                                    }
                                    disabled={
                                      !isAdmin || reviewMutation.isPending
                                    }
                                    className="
                          inline-flex items-center justify-center gap-1.5
                          rounded-lg bg-emerald-600 px-3 py-2
                          text-[11px] font-semibold text-white
                          transition hover:bg-emerald-700
                          disabled:cursor-not-allowed disabled:opacity-50
                        "
                                  >
                                    {isReviewing ? (
                                      <Loader2
                                        size={13}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <ThumbsUp size={13} />
                                    )}
                                    Approve
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleReview(item, "disapproved")
                                    }
                                    disabled={
                                      !isAdmin || reviewMutation.isPending
                                    }
                                    className="
                          inline-flex items-center justify-center gap-1.5
                          rounded-lg border border-[#e2e6ed] bg-white
                          px-3 py-2 text-[11px] font-semibold text-[#697386]
                          transition hover:border-rose-200 hover:bg-rose-50
                          hover:text-rose-600
                          disabled:cursor-not-allowed disabled:opacity-50
                          dark:border-white/10 dark:bg-white/5
                          dark:text-[#aab4c4]
                          dark:hover:border-rose-400/30
                          dark:hover:bg-rose-400/10 dark:hover:text-rose-300
                        "
                                  >
                                    <ThumbsDown size={13} />
                                    Disapprove
                                  </button>
                                </div>

                                {!isAdmin && (
                                  <p className="mt-2 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                    Only the business admin can review
                                    recommendations.
                                  </p>
                                )}
                              </>
                            )}
                          </div>

                          {/* Approved action plan */}
                          {isApproved && item.solution && (
                            <div className="mt-3 overflow-hidden rounded-lg border border-emerald-200/70 bg-emerald-50/60 dark:border-emerald-400/15 dark:bg-emerald-400/[0.045]">
                              {/* Expand / Collapse header */}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPlans((prev) =>
                                    prev.includes(item.id)
                                      ? prev.filter((id) => id !== item.id)
                                      : [...prev, item.id],
                                  )
                                }
                                aria-expanded={expandedPlans.includes(item.id)}
                                className="
        flex w-full items-center justify-between gap-3 p-3
        text-left transition-colors
        hover:bg-emerald-100/60
        dark:hover:bg-emerald-400/[0.07]
      "
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                                    <ClipboardList size={14} />
                                  </div>

                                  <div className="min-w-0">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                      Approved action plan
                                    </p>

                                    <h4 className="truncate text-[13px] font-semibold text-[#344054] dark:text-[#e8ecf4]">
                                      {item.solution.title}
                                    </h4>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="hidden text-[10px] font-medium text-emerald-700 sm:inline dark:text-emerald-300">
                                    {expandedPlans.includes(item.id)
                                      ? "Hide details"
                                      : "View plan"}
                                  </span>

                                  <ChevronDown
                                    size={16}
                                    className={`text-emerald-700 transition-transform duration-200 dark:text-emerald-300 ${
                                      expandedPlans.includes(item.id)
                                        ? "rotate-180"
                                        : ""
                                    }`}
                                  />
                                </div>
                              </button>

                              {/* Expandable content */}
                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
                                  expandedPlans.includes(item.id)
                                    ? "grid-rows-[1fr] opacity-100"
                                    : "grid-rows-[0fr] opacity-0"
                                }`}
                              >
                                <div className="min-h-0 overflow-hidden">
                                  <div className="border-t border-emerald-200/70 px-3 pb-3 pt-3 dark:border-emerald-400/15">
                                    {item.solution.steps.length > 0 && (
                                      <div className="space-y-2.5">
                                        {item.solution.steps.map(
                                          (step, index) => (
                                            <div
                                              key={index}
                                              className="flex items-start gap-2"
                                            >
                                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                                                {index + 1}
                                              </span>

                                              <p className="min-w-0 break-words text-[11px] leading-[1.7] text-[#526477] dark:text-[#b2bdce]">
                                                {step}
                                              </p>
                                            </div>
                                          ),
                                        )}
                                      </div>
                                    )}

                                    {item.solution.expectedOutcome && (
                                      <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200/70 bg-white/70 p-2.5 dark:border-emerald-400/15 dark:bg-white/[0.035]">
                                        <ArrowUpRight
                                          size={14}
                                          className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300"
                                        />

                                        <div className="min-w-0">
                                          <p className="text-[9px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                            Expected outcome
                                          </p>

                                          <p className="mt-1 break-words text-[11px] leading-[1.7] text-[#526477] dark:text-[#b2bdce]">
                                            {item.solution.expectedOutcome}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </CardGrid>

              {/* Load more / Show less */}
              {/* {items.length > INITIAL_VISIBLE_ITEMS && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  {visibleCount > INITIAL_VISIBLE_ITEMS && (
                    <button
                      type="button"
                      onClick={handleShowLess}
                      className="
            inline-flex items-center gap-1.5 rounded-lg
            border border-[#e2e6ed] bg-white px-4 py-2
            text-xs font-semibold text-[#737b89]
            transition hover:border-cyan-300 hover:bg-cyan-50
            hover:text-cyan-700
            dark:border-[#293750] dark:bg-[#182338]
            dark:text-[#aab4c4] dark:hover:border-cyan-400/40
            dark:hover:bg-cyan-400/10 dark:hover:text-cyan-300
          "
                    >
                      <ChevronUp size={14} />
                      Show less
                    </button>
                  )}

                  {hasMoreVisibleItems && (
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      className="
            inline-flex items-center gap-1.5 rounded-lg
            border border-cyan-200 bg-cyan-50 px-4 py-2
            text-xs font-semibold text-cyan-700
            transition hover:border-cyan-300 hover:bg-cyan-100
            dark:border-cyan-400/20 dark:bg-cyan-400/10
            dark:text-cyan-300 dark:hover:bg-cyan-400/20
          "
                    >
                      Load more
                      <ChevronDown size={14} />
                    </button>
                  )}
                </div>
              )} */}
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
