"use client";

import {
  ArrowUpRight,
  BadgePercent,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
  Layers,
  Medal,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import type { AiSectionState } from "@/hooks/useAiSection";
import {
  type TopItemRecommendation,
  type TopItemStrategyType,
} from "@/lib/ai-insights/sections/topItems";

import {
  AiSectionBody,
  DismissButton,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
  useMoney,
} from "../parts";
import { bg } from "date-fns/locale";

interface TopItemsSectionProps {
  items: TopItemRecommendation[];
  state: AiSectionState<TopItemRecommendation>;
  onDismiss: (id: string) => void;
  resultType?: string;
  explanation?: string | null;
  recommendations?: string[];
}

const STRATEGY_TYPE = {
  promotion: {
    icon: BadgePercent,
    label: "Promotion",
    className:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },
  pricing: {
    icon: Tag,
    label: "Pricing",
    className:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  },
  combo: {
    icon: Layers,
    label: "Combo",
    className:
      "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/20 dark:bg-violet-400/10 dark:text-violet-300",
  },
  upsell: {
    icon: ArrowUpRight,
    label: "Upselling",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
  },
  visibility: {
    icon: Eye,
    label: "Visibility",
    className:
      "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-300",
  },
} satisfies Record<
  TopItemStrategyType,
  {
    icon: LucideIcon;
    label: string;
    className: string;
  }
>;

const RANK_STYLES: Record<
  number,
  {
    icon: string;
    badge: string;
    bg: string;
  }
> = {
  1: {
    icon: "border-amber-200 bg-amber-100 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/15 dark:text-amber-300",
    badge:
      "bg-amber-200/80 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
    bg: "bg-amber-50 dark:bg-amber-400/10",
  },
  2: {
    icon: "border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-400/20 dark:bg-slate-400/15 dark:text-slate-300",
    badge:
      "bg-slate-200 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
    bg: "bg-slate-100 dark:bg-slate-400/10",
  },
  3: {
    icon: "border-orange-200 bg-orange-200/60 text-orange-700 dark:border-orange-400/20 dark:bg-orange-400/15 dark:text-orange-300",
    badge:
      "bg-orange-200/80 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300",
    bg: "bg-orange-100/60 dark:bg-orange-400/10",
  },
};

const DEFAULT_RANK_STYLE = {
  icon: "border-indigo-200 bg-indigo-200/60 text-indigo-600 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-300",
  badge:
    "bg-indigo-200/70 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300",
  bg: "bg-indigo-100/80 dark:bg-indigo-400/10",
};

const NOTHING_FLAGGED_GUIDANCE = {
  explanation:
    "Sales were recorded during this period, but ReBuzz IQ couldn't match the sold items with your current menu products. Without reliable product matches, it cannot determine which products performed best.",
  recommendations: [
    "Check that the names of products in your POS sales records match the products listed in your menu.",
    "Review your menu for renamed, duplicated, or inactive products that may affect product matching.",
    "Continue recording sales against your menu products so future analysis has more reliable product-level data.",
  ],
};

const INITIAL_VISIBLE_ITEMS = 3;
const LOAD_MORE_COUNT = 3;

export default function TopItemsSection({
  items,
  state,
  onDismiss,
  resultType,
  explanation,
  recommendations = [],
}: TopItemsSectionProps) {
  const money = useMoney();
  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  const showAiGuidance =
    resultType === "empty_state_guidance" && Boolean(explanation);

  const reason =
    state.data?.reason ??
    (typeof state.data?.extra?.reason === "string"
      ? state.data.extra.reason
      : undefined);

  const showPredefinedGuidance = reason === "NOTHING_FLAGGED";

  const hasGuidance = showAiGuidance || showPredefinedGuidance;

  const guidance = showPredefinedGuidance
    ? NOTHING_FLAGGED_GUIDANCE
    : {
        explanation: explanation ?? "",
        recommendations,
      };

  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);

  const visibleItems = items.slice(0, visibleCount);
  const hasMoreVisibleItems = visibleCount < items.length;

  const handleLoadMore = () => {
    setVisibleCount((prev) => Math.min(prev + LOAD_MORE_COUNT, items.length));
  };

  const handleShowLess = () => {
    setVisibleCount((prev) =>
      Math.max(INITIAL_VISIBLE_ITEMS, prev - LOAD_MORE_COUNT),
    );
  };

  return (
    <section>
      <SectionHeader
        icon={Trophy}
        iconClassName="border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-300"
        title="Top Items"
        subtitle="Your best-performing products and ways to grow their sales"
        info={{
          heading: "How products are ranked",
          body: "Products are ranked using a combined performance score: net profit contributes 45%, units sold 35%, and revenue 20%. ReBuzz IQ then suggests practical ways to build on each product's success.",
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {items.length > 0 && isBodyExpanded && (
              <>
                <SectionRefreshButton
                  state={state}
                  textClassName="border-indigo-300 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-400/20"
                />

                <SectionMoreButton
                  state={state}
                  textClassName="border-indigo-300 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-400/20"
                />
              </>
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
  hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600
  dark:border-[#293750] dark:bg-[#182338]
  dark:text-[#aab4c4]
  dark:hover:border-indigo-400/80
  dark:hover:bg-indigo-400/10 dark:hover:text-indigo-300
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
          {hasGuidance ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50 via-white to-blue-50 px-4 pb-3 pt-4 dark:border-indigo-400/20 dark:from-indigo-400/[0.09] dark:via-[#161d2e] dark:to-blue-400/[0.07]">
              {/* Guidance heading */}
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                  {showAiGuidance ? <Sparkles size={16} /> : <Info size={16} />}
                </div>

                <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                  {showAiGuidance
                    ? "Let's discover your best-performing products"
                    : "Let's improve your product data"}
                </p>
              </div>

              {/* Explanation */}
              <p className="mt-3 text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {guidance.explanation}
              </p>

              {/* Recommendations */}
              {guidance.recommendations.length > 0 && (
                <div className="mt-4 border-t border-indigo-200/70 pt-3 dark:border-indigo-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                    {showAiGuidance
                      ? "Ways to improve future analysis"
                      : "What you can check"}
                  </p>

                  <div className="space-y-3">
                    {guidance.recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                          {showAiGuidance ? (
                            index + 1
                          ) : (
                            <CheckCircle2 size={12} />
                          )}
                        </span>

                        <p className="text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-indigo-200/70 pt-3 dark:border-indigo-400/15">
                <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/70">
                  {showAiGuidance
                    ? "Better product data leads to more meaningful insights"
                    : "Accurate product records help improve future analysis"}
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                  {showAiGuidance ? (
                    <>
                      <Sparkles size={11} />
                      ReBuzz IQ · AI Guidance
                    </>
                  ) : (
                    <>
                      <Info size={11} />
                      ReBuzz IQ · Data Guidance
                    </>
                  )}
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="list"
              noSalesMessage="There are no sales in this period to rank your products."
              emptyMessage="No top products to display right now."
            >
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                {visibleItems.map((item) => {
                  const rankStyle =
                    RANK_STYLES[item.rank] ?? DEFAULT_RANK_STYLE;

                  return (
                    <article
                      key={item.id}
                      className="
    overflow-hidden rounded-xl border border-[#e3e7ed]
    bg-white dark:border-white/10 dark:bg-[#161d2e]
  "
                    >
                      {/* Product heading */}
                      <div
                        className={`
                        flex items-start gap-3 px-5 pb-4 pt-4 ${rankStyle.bg}
                      `}
                      >
                        <div
                          className={`
                            flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl leading-none border ${rankStyle.icon}`}
                        >
                          {item.rank <= 3 ? (
                            <Medal size={17} />
                          ) : (
                            <Trophy size={17} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-row items-start gap-2">
                            <div className="flex flex-col items-start">
                              <h3 className="break-words text-[15px] font-semibold text-[#252a34] dark:text-[#edf1f8]">
                                {item.name}
                              </h3>
                              {item.category && (
                                <span className="truncate text-[11px] text-[#89909c] dark:text-[#9ca9bc]">
                                  {item.category}
                                </span>
                              )}
                            </div>
                            <span
                              className={`
                          inline-flex items-center rounded-full
                          px-2 py-0.5 text-[10px] font-bold uppercase
                          tracking-wide
                          ${rankStyle.badge}
                        `}
                            >
                              Rank #{item.rank}
                            </span>
                          </div>
                        </div>

                        <DismissButton
                          label="this product"
                          onClick={() => onDismiss(item.id)}
                          className="shrink-0"
                        />
                      </div>

                      {/* Product performance metrics */}
                      <div
                        className="
                    grid grid-cols-3 divide-x
                    border-y border-[#e9ecf1] bg-[#f8fafb]
                    dark:divide-white/10 dark:border-white/10
                    dark:bg-white/[0.025]
                  "
                      >
                        <div className="min-w-0 px-2.5 py-3 sm:px-3">
                          <div className="mb-1 flex items-center gap-1 text-[9px] font-medium text-[#858d9a] dark:text-[#9ca9bc] sm:gap-1.5 sm:text-[10px]">
                            <ShoppingBag size={11} />
                            <span>Units sold</span>
                          </div>
                          <p className="truncate text-[13px] font-semibold tabular-nums text-[#303743] dark:text-[#e8ecf4]">
                            {item.units.toLocaleString()}
                          </p>
                        </div>

                        <div className="min-w-0 px-2.5 py-3 sm:px-3">
                          <div className="mb-1 flex items-center gap-1 text-[9px] font-medium text-[#858d9a] dark:text-[#9ca9bc] sm:gap-1.5 sm:text-[10px]">
                            <TrendingUp size={11} />
                            <span>Revenue</span>
                          </div>
                          <p className="truncate text-[13px] font-semibold tabular-nums text-[#303743] dark:text-[#e8ecf4]">
                            {money(item.revenue)}
                          </p>
                        </div>

                        <div className="min-w-0 px-2.5 py-3 sm:px-3">
                          <div className="mb-1 flex items-center gap-1 text-[9px] font-medium text-[#858d9a] dark:text-[#9ca9bc] sm:gap-1.5 sm:text-[10px]">
                            <Sparkles size={11} />
                            <span>Net profit</span>
                          </div>
                          <p
                            className={`truncate text-[13px] font-semibold tabular-nums ${
                              item.netProfit >= 0
                                ? "text-emerald-600 dark:text-emerald-300"
                                : "text-red-500 dark:text-red-300"
                            }`}
                          >
                            {money(item.netProfit)}
                          </p>
                        </div>
                      </div>

                      {/* AI strategies */}
                      <div className="px-3.5 py-3.5 sm:px-4">
                        <div className="mb-3 flex items-center gap-2">
                          <Sparkles
                            size={14}
                            className="text-indigo-500 dark:text-indigo-300"
                          />
                          <h4 className="text-[11px] font-bold uppercase tracking-wide text-[#596273] dark:text-[#b7c1d1]">
                            Ways to grow this product
                          </h4>
                          <span className="ml-auto rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                            {item.strategies.length} strategies
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {item.strategies.map((strategy, index) => {
                            const config = STRATEGY_TYPE[strategy.type];
                            const Icon = config.icon;

                            return (
                              <div
                                key={`${item.id}-${strategy.type}-${index}`}
                                className="
                            rounded-lg border border-[#e9ecf1]
                            bg-[#fcfcfd] p-3
                            dark:border-white/10 dark:bg-white/[0.025]
                          "
                              >
                                <div className="mb-2 flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-semibold ${config.className}`}
                                  >
                                    <Icon size={11} />
                                    {config.label}
                                  </span>
                                </div>

                                <p className="text-[12px] font-semibold leading-5 text-[#343b48] dark:text-[#e5eaf2]">
                                  {strategy.title}
                                </p>

                                <p className="mt-1 text-[12px] leading-[1.7] text-[#737d8c] dark:text-[#aab5c6]">
                                  {strategy.description}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {items.length > INITIAL_VISIBLE_ITEMS && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  {visibleCount > INITIAL_VISIBLE_ITEMS && (
                    <button
                      type="button"
                      onClick={handleShowLess}
                      disabled={visibleCount <= INITIAL_VISIBLE_ITEMS}
                      className="
        inline-flex items-center gap-1.5 rounded-lg
        border border-[#e2e6ed] bg-white
        px-4 py-2 text-xs font-semibold text-[#737b89]
        transition-all duration-200
        hover:border-indigo-300 hover:bg-indigo-50
        hover:text-indigo-600
        disabled:pointer-events-none disabled:opacity-40
        dark:border-[#293750] dark:bg-[#182338]
        dark:text-[#aab4c4]
        dark:hover:border-indigo-400/40
        dark:hover:bg-indigo-400/10 dark:hover:text-indigo-300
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
                      disabled={!hasMoreVisibleItems}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition-all duration-200 hover:border-indigo-300 hover:bg-indigo-100 disabled:pointer-events-none disabled:opacity-40 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-300 dark:hover:bg-indigo-400/20"
                    >
                      Load more
                      <ChevronDown size={14} />
                    </button>
                  )}
                </div>
              )}
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
