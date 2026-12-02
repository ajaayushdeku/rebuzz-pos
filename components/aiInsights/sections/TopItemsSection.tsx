"use client";

import {
  ArrowUpRight,
  BadgePercent,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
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

export default function TopItemsSection({
  items,
  state,
  onDismiss,
}: {
  /** Products still visible after individual dismissals. */
  items: TopItemRecommendation[];
  state: AiSectionState<TopItemRecommendation>;
  onDismiss: (id: string) => void;
}) {
  const money = useMoney();
  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  return (
    <section>
      <SectionHeader
        icon={Trophy}
        iconClassName="border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300"
        title="Top Items"
        subtitle="Your best-performing products and ways to grow their sales"
        info={{
          heading: "How products are ranked",
          body: "Products are ranked using a combined performance score: net profit contributes 45%, units sold 35%, and revenue 20%. ReBuzz IQ then suggests practical ways to build on each product's success.",
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            <SectionRefreshButton
              state={state}
              textClassName="border-emerald-300 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-400/40 dark:text-emerald-300 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-400/20"
            />

            <SectionMoreButton
              state={state}
              textClassName="border-emerald-300 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-400/40 dark:text-emerald-300 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-400/20"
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
                hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-emerald-400/40
                dark:hover:bg-emerald-400/10 dark:hover:text-emerald-300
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
          <AiSectionBody
            state={state}
            visibleCount={items.length}
            layout="list"
            noSalesMessage="There are no sales in this period to rank your products."
            emptyMessage="No top products to display right now."
          >
            <div className="flex flex-col gap-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="
                    overflow-hidden rounded-xl border border-[#e3e7ed]
                    bg-white dark:border-white/10 dark:bg-[#161d2e]
                  "
                >
                  {/* Product heading */}
                  <div className="flex items-start gap-3 px-4 py-4">
                    <div
                      className="
                        flex h-10 w-10 shrink-0 items-center justify-center
                        rounded-xl border border-emerald-200
                        bg-emerald-50 text-emerald-600
                        dark:border-emerald-400/20 dark:bg-emerald-400/10
                        dark:text-emerald-300
                      "
                    >
                      <Trophy size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span
                          className="
                            inline-flex items-center rounded-full
                            bg-emerald-50 px-2 py-0.5
                            text-[10px] font-bold uppercase tracking-wide
                            text-emerald-700
                            dark:bg-emerald-400/10 dark:text-emerald-300
                          "
                        >
                          Rank #{item.rank}
                        </span>

                        {item.category && (
                          <span className="text-[11px] text-[#89909c] dark:text-[#9ca9bc]">
                            {item.category}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-[#252a34] dark:text-[#edf1f8]">
                        {item.name}
                      </h3>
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
                    <div className="min-w-0 px-3 py-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-[#858d9a] dark:text-[#9ca9bc]">
                        <ShoppingBag size={12} />
                        Units sold
                      </div>
                      <p className="truncate text-sm font-semibold tabular-nums text-[#303743] dark:text-[#e8ecf4]">
                        {item.units.toLocaleString()}
                      </p>
                    </div>

                    <div className="min-w-0 px-3 py-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-[#858d9a] dark:text-[#9ca9bc]">
                        <TrendingUp size={12} />
                        Revenue
                      </div>
                      <p className="truncate text-sm font-semibold tabular-nums text-[#303743] dark:text-[#e8ecf4]">
                        {money(item.revenue)}
                      </p>
                    </div>

                    <div className="min-w-0 px-3 py-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-[#858d9a] dark:text-[#9ca9bc]">
                        <Sparkles size={12} />
                        Net profit
                      </div>
                      <p
                        className={`truncate text-sm font-semibold tabular-nums ${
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
                  <div className="px-4 py-4">
                    <div className="mb-3 flex items-center gap-2">
                      <Sparkles
                        size={14}
                        className="text-emerald-500 dark:text-emerald-300"
                      />
                      <h4 className="text-[11px] font-bold uppercase tracking-wide text-[#596273] dark:text-[#b7c1d1]">
                        Ways to grow this product
                      </h4>
                      <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                        {item.strategies.length} strategies
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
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
              ))}
            </div>
          </AiSectionBody>
        </div>
      </div>
    </section>
  );
}
