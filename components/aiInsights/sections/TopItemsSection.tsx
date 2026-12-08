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
  CardGrid,
  DismissButton,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
  useMoney,
} from "../parts";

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
    gradient: string;
    border: string;
  }
> = {
  1: {
    icon: "border-amber-300 bg-amber-200/80 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/15 dark:text-amber-300",
    badge:
      "bg-amber-200/80 text-amber-800 border border-amber-800/50 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/50",
    gradient:
      "from-amber-100/90 via-amber-50/50 to-white dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-[#161d2e]",
    border: "border-amber-200/80 dark:border-amber-400/20",
  },
  2: {
    icon: "border-slate-300 bg-slate-200/80 text-slate-700 dark:border-slate-400/25 dark:bg-slate-400/15 dark:text-slate-300",
    badge:
      "bg-slate-200/80 text-slate-700 border border-slate-700/50 dark:bg-slate-400/15 dark:text-slate-300 dark:border-slate-400/50",
    gradient:
      "from-slate-100/90 via-slate-50/50 to-white dark:from-slate-400/[0.12] dark:via-slate-400/[0.04] dark:to-[#161d2e]",
    border: "border-slate-200/90 dark:border-slate-400/20",
  },
  3: {
    icon: "border-orange-300 bg-orange-200/80 text-orange-700 dark:border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300",
    badge:
      "bg-orange-200/80 text-orange-800 border border-orange-800/50 dark:bg-orange-400/15 dark:text-orange-300 dark:border-orange-400/50",
    gradient:
      "from-orange-100/90 via-orange-50/50 to-white dark:from-orange-400/[0.12] dark:via-orange-400/[0.04] dark:to-[#161d2e]",
    border: "border-orange-200/80 dark:border-orange-400/20",
  },
};

const DEFAULT_RANK_STYLE = {
  icon: "border-indigo-200 bg-indigo-100 text-indigo-600 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-300",
  badge:
    "bg-indigo-100 text-indigo-700 border border-indigo-700/50 dark:bg-indigo-400/10 dark:text-indigo-300 dark:border-indigo-400/50",
  gradient:
    "from-indigo-50/80 via-white to-white dark:from-indigo-400/[0.055] dark:via-[#161d2e] dark:to-[#161d2e]",
  border: "border-indigo-100/80 dark:border-white/[0.09]",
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

// const INITIAL_VISIBLE_ITEMS = 3;
// const LOAD_MORE_COUNT = 3;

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
  // const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);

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
            <div className="mt-4 overflow-hidden rounded-2xl border border-indigo-200/70 bg-gradient-to-b from-indigo-50/70 via-white to-white p-4 dark:border-indigo-400/[0.14] dark:from-indigo-400/[0.08] dark:via-[#161d2e] dark:to-[#161d2e] sm:p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                  {showAiGuidance ? <Sparkles size={20} /> : <Info size={20} />}
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-indigo-600 dark:text-indigo-300">
                    {showAiGuidance ? "AI guidance" : "Data guidance"}
                  </p>
                  <h3 className="mt-0.5 text-[14px] font-semibold text-[#252f40] dark:text-[#edf1f8]">
                    {showAiGuidance
                      ? "Let's discover your best-performing products"
                      : "Let's improve your product data"}
                  </h3>
                </div>
              </div>

              <p className="mt-4 text-[12px] leading-[1.75] text-[#596779] dark:text-[#b8c4d5]">
                {guidance.explanation}
              </p>

              {guidance.recommendations.length > 0 && (
                <div className="mt-4 rounded-xl border border-indigo-200/60 bg-indigo-50/40 p-3.5 dark:border-indigo-400/[0.12] dark:bg-indigo-400/[0.035]">
                  <div className="mb-3 flex items-center gap-2">
                    <CheckCircle2
                      size={14}
                      className="shrink-0 text-indigo-600 dark:text-indigo-300"
                    />
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-800 dark:text-indigo-300">
                      {showAiGuidance
                        ? "Ways to improve future analysis"
                        : "What you can check"}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {guidance.recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400 dark:bg-indigo-300" />
                        <p className="text-[12px] leading-[1.7] text-[#596779] dark:text-[#b8c4d5]">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-indigo-200/60 pt-3 dark:border-indigo-400/[0.12]">
                <p className="text-[10px] text-[#7c8798] dark:text-[#9eacc0]">
                  {showAiGuidance
                    ? "Better product data leads to more meaningful insights"
                    : "Accurate product records help improve future analysis"}
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100/80 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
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
              <CardGrid>
                {items.map((item) => {
                  const rankStyle =
                    RANK_STYLES[item.rank] ?? DEFAULT_RANK_STYLE;

                  return (
                    <article
                      key={item.id}
                      className={`relative isolate flex h-full flex-col overflow-hidden rounded-2xl border bg-gradient-to-b ${rankStyle.border} ${rankStyle.gradient}`}
                    >
                      {/* Product header */}
                      <div className="flex items-start gap-3 p-4 sm:p-5">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${rankStyle.icon}`}
                        >
                          {item.rank <= 3 ? (
                            <Medal size={22} />
                          ) : (
                            <Trophy size={21} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1  ">
                          <span
                            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] ${rankStyle.badge}`}
                          >
                            Rank #{item.rank}
                          </span>

                          <div className="flex flex-wrap items-center gap-2 pt-1 pl-0.5">
                            {" "}
                            <h3 className="text-[16px] font-bold leading-snug tracking-[-0.35px] text-[#202938] dark:text-[#edf2fa]">
                              {item.name}
                            </h3>{" "}
                            {item.category && (
                              <p className="mt-0.5 truncate text-[11px] text-gray-600/80 dark:text-[#9ca9bc]">
                                {item.category}
                              </p>
                            )}
                          </div>
                        </div>

                        <DismissButton
                          label="this product"
                          onClick={() => onDismiss(item.id)}
                          className="shrink-0"
                        />
                      </div>

                      {/* Performance metrics */}
                      <div className="mx-4 grid grid-cols-3 overflow-hidden rounded-xl border border-[#e8ebf1] bg-white/45 dark:border-white/[0.08] dark:bg-white/[0.025] sm:mx-5">
                        <div className="min-w-0 px-2.5 py-3 sm:px-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
                            <ShoppingBag size={12} />
                            <span>Units sold</span>
                          </div>
                          <p className="truncate text-[13px] font-semibold tabular-nums text-[#303947] dark:text-[#e8ecf4]">
                            {item.units.toLocaleString()}
                          </p>
                        </div>

                        <div className="min-w-0 border-x border-[#e8ebf1] px-2.5 py-3 dark:border-white/[0.08] sm:px-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
                            <TrendingUp size={12} />
                            <span>Revenue</span>
                          </div>
                          <p className="truncate text-[13px] font-semibold tabular-nums text-[#303947] dark:text-[#e8ecf4]">
                            {money(item.revenue)}
                          </p>
                        </div>

                        <div className="min-w-0 px-2.5 py-3 sm:px-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-medium text-[#8993a3] dark:text-[#9ca9bc] sm:text-[10px]">
                            <Sparkles size={12} />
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

                      {/* Growth strategies */}
                      <div className="flex flex-1 flex-col p-4 sm:p-5">
                        <div className="mb-3 flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                            <Sparkles size={15} />
                          </span>

                          <div className="min-w-0 flex-1">
                            <h4 className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#596273] dark:text-[#c0cada]">
                              Ways to grow this product
                            </h4>
                            <p className="mt-0.5 text-[10px] text-[#929baa] dark:text-[#8f9db1]">
                              AI-powered growth ideas
                            </p>
                          </div>

                          <span className="shrink-0 rounded-full bg-indigo-100/80 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                            {item.strategies.length}{" "}
                            {item.strategies.length === 1 ? "idea" : "ideas"}
                          </span>
                        </div>

                        <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                          {item.strategies.map((strategy, index) => {
                            const config = STRATEGY_TYPE[strategy.type];
                            const Icon = config.icon;

                            return (
                              <div
                                key={`${item.id}-${strategy.type}-${index}`}
                                className="
                                  rounded-xl border border-[#e9edf2]
                                  bg-white/60 p-3
                                  dark:border-white/[0.07]
                                  dark:bg-white/[0.025]
                                "
                              >
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-semibold ${config.className}`}
                                  >
                                    <Icon size={11} />
                                    {config.label}
                                  </span>
                                </div>

                                <p className="text-[12px] font-semibold leading-[1.55] text-[#343d4b] dark:text-[#e5eaf2]">
                                  {strategy.title}
                                </p>

                                <p className="mt-1.5 text-[11px] leading-[1.7] text-[#737f90] dark:text-[#aab5c6]">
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
              </CardGrid>

              {/* Load more / show less */}
              {/* {items.length > INITIAL_VISIBLE_ITEMS && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  {visibleCount > INITIAL_VISIBLE_ITEMS && (
                    <button
                      type="button"
                      onClick={handleShowLess}
                      className="
                        inline-flex items-center gap-1.5 rounded-lg
                        border border-[#e2e6ed] bg-white
                        px-4 py-2 text-xs font-semibold text-[#737b89]
                        transition-all duration-200
                        hover:border-indigo-300 hover:bg-indigo-50
                        hover:text-indigo-600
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
                      className="
                        inline-flex items-center gap-1.5 rounded-lg
                        border border-indigo-200 bg-indigo-50
                        px-4 py-2 text-xs font-semibold text-indigo-700
                        transition-all duration-200
                        hover:border-indigo-300 hover:bg-indigo-100
                        dark:border-indigo-400/20 dark:bg-indigo-400/10
                        dark:text-indigo-300 dark:hover:bg-indigo-400/20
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
