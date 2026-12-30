"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  ExternalLink,
  Layers3,
  Lightbulb,
  PackagePlus,
  Sparkles,
  Star,
  UtensilsCrossed,
  X,
} from "lucide-react";

import type { AiSectionState } from "@/hooks/useAiSection";
import type {
  MenuIdeaKind,
  MenuSuggestion,
} from "@/lib/ai-insights/sections/menuSuggestions";
import { SECTION_WINDOW_DAYS } from "@/lib/ai-insights/sections/shared";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";
import {
  AiSectionBody,
  CardAction,
  CardGrid,
  EmptySection,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
  useMoney,
} from "../parts";

// type DifficultyFilter = "all" | Difficulty;

const KIND_LABEL: Record<MenuIdeaKind, string> = {
  combo: "Combo",
  "new-item": "New item",
  "add-on": "Add-on",
};

const KIND_THEME: Record<
  MenuIdeaKind,
  {
    accent: string;
    icon: string;
    badge: string;
    price: string;
    priceSurface: string;
  }
> = {
  combo: {
    accent: "bg-blue-500",
    icon: "bg-blue-200 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300",
    badge:
      "border-blue-200/80 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
    price: "text-blue-700 dark:text-blue-300",
    priceSurface:
      "border-blue-200/70 bg-blue-50/70 dark:border-blue-400/15 dark:bg-blue-400/[0.07]",
  },
  "new-item": {
    accent: "bg-emerald-500",
    icon: "bg-emerald-200/80 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
    price: "text-emerald-700 dark:text-emerald-300",
    priceSurface:
      "border-emerald-200/70 bg-emerald-50/70 dark:border-emerald-400/15 dark:bg-emerald-400/[0.07]",
  },
  "add-on": {
    accent: "bg-amber-500",
    icon: "bg-amber-200/80 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
    price: "text-amber-700 dark:text-amber-300",
    priceSurface:
      "border-amber-200/70 bg-amber-50/70 dark:border-amber-400/15 dark:bg-amber-400/[0.07]",
  },
};

const kindGradient: Record<MenuIdeaKind, string> = {
  combo: [
    "bg-gradient-to-b from-blue-500/[0.10] via-blue-500/[0.035] to-transparent",
    "dark:from-blue-400/[0.13] dark:via-blue-400/[0.045] dark:to-transparent",
  ].join(" "),

  "new-item": [
    "bg-gradient-to-b from-emerald-500/[0.10] via-emerald-500/[0.035] to-transparent",
    "dark:from-emerald-400/[0.13] dark:via-emerald-400/[0.045] dark:to-transparent",
  ].join(" "),

  "add-on": [
    "bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.035] to-transparent",
    "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
  ].join(" "),
};

// const INITIAL_VISIBLE_ITEMS = 3;
// const LOAD_MORE_COUNT = 3;

/** Display the suggested price, combo comparison, and effort. */
// function menuMetrics(
//   item: MenuSuggestion,
//   money: (value: number) => string,
// ): Metric[] {
//   const metrics: Metric[] = [];

//   if (item.suggestedPrice !== null) {
//     metrics.push({
//       label: "Try at",
//       value: money(item.suggestedPrice),
//       valueClassName: "text-emerald-700 dark:text-emerald-300",
//     });
//   }

//   if (
//     item.suggestedPrice !== null &&
//     item.separatePrice !== null &&
//     item.separatePrice > item.suggestedPrice
//   ) {
//     metrics.push({
//       label: "Separately",
//       value: money(item.separatePrice),
//       valueClassName: "text-[#9aa0a6] line-through dark:text-[#9aa6bd]",
//       note: `saves ${money(item.separatePrice - item.suggestedPrice)}`,
//     });
//   } else if (item.kind === "add-on") {
//     metrics.push({
//       label: "Type",
//       value: "Independent",
//       note: "separate add-on",
//     });
//   } else {
//     metrics.push({
//       label: "Uses",
//       value: `${item.builtFrom.length} item${item.builtFrom.length === 1 ? "" : "s"}`,
//       note: "from your menu",
//     });
//   }

//   metrics.push({
//     label: "Effort",
//     value: item.difficulty,
//   });

//   return metrics;
// }

function RecommendationPanel({
  type,
  title,
  children,
}: {
  type: "problem" | "solution";
  title: string;
  children: React.ReactNode;
}) {
  const isProblem = type === "problem";

  return (
    <div
      className={`
        rounded-xl border p-3.5
        ${
          isProblem
            ? `
              border-amber-200/70 bg-amber-50/60
              dark:border-amber-400/15 dark:bg-amber-400/[0.055]
            `
            : `
              border-emerald-200/70 bg-emerald-50/60
              dark:border-emerald-400/15 dark:bg-emerald-400/[0.055]
            `
        }
      `}
    >
      <div className="mb-2.5 flex items-center gap-2.5">
        <div
          className={`
            flex h-6 w-6 shrink-0 items-center justify-center
            rounded-md
            ${
              isProblem
                ? `
                  bg-amber-100 text-amber-700
                  dark:bg-amber-400/15 dark:text-amber-300
                `
                : `
                  bg-emerald-100 text-emerald-700
                  dark:bg-emerald-400/15 dark:text-emerald-300
                `
            }
          `}
        >
          {isProblem ? <Lightbulb size={13} /> : <Sparkles size={13} />}
        </div>

        <span
          className={`
            text-[10px] font-bold uppercase tracking-[0.07em]
            ${
              isProblem
                ? "text-amber-800 dark:text-amber-300"
                : "text-emerald-800 dark:text-emerald-300"
            }
          `}
        >
          {title}
        </span>
      </div>

      <p
        className="
        text-[12.5px] leading-[1.75]
        text-[#596273] dark:text-[#b7c1d1]
      "
      >
        {children}
      </p>
    </div>
  );
}

export default function MenuSuggestionsSection({
  items,
  state,
  // shortlisted,
  // onToggleShortlist,
  onDismiss,
  onAddToMenu,
  productLimitLoading,
  onViewProduct,
  explanation,
  recommendations = [],
  resultType,
  pendingSuggestionId,
  onRecordPendingAction,
  isRecordingPendingAction,
  getExistingProductId,
  onRecordExistingProduct,
}: {
  items: MenuSuggestion[];
  state: AiSectionState<MenuSuggestion>;
  shortlisted: ReadonlySet<string>;
  onToggleShortlist: (id: string) => void;
  onDismiss: (id: string) => void;
  onAddToMenu: (item: MenuSuggestion) => void;
  productLimitLoading: boolean;
  onViewProduct: (productId: string) => void;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
  pendingSuggestionId: string | null;
  onRecordPendingAction: (suggestionId: string) => void;
  isRecordingPendingAction: boolean;
  getExistingProductId: (item: MenuSuggestion) => string | null;
  onRecordExistingProduct: (item: MenuSuggestion, productId: string) => void;
}) {
  const windowText = useWindowPhrase(`the last ${SECTION_WINDOW_DAYS} days`);

  const money = useMoney();

  // const [query] = useState("");
  // const [difficulty] = useState<DifficultyFilter>("all");
  const [isBodyExpanded, setIsBodyExpanded] = useState(true);
  // const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);

  // // Filter suggestions before applying the visible-item limit.
  // const needle = query.trim().toLowerCase();

  // const visible = items.filter(
  //   (item) =>
  //     (difficulty === "all" || item.difficulty === difficulty) &&
  //     (!needle ||
  //       [
  //         item.title,
  //         item.problem,
  //         item.solution,
  //         ...item.builtFrom.map((b) => b.name),
  //       ].some((text) => text.toLowerCase().includes(needle))),
  // );

  // const visibleItems = visible.slice(0, visibleCount);
  // const hasMoreVisibleItems = visibleCount < visible.length;

  // const handleLoadMore = () => {
  //   setVisibleCount((prev) => Math.min(prev + LOAD_MORE_COUNT, visible.length));
  // };

  // const handleShowLess = () => {
  //   setVisibleCount((prev) =>
  //     Math.max(INITIAL_VISIBLE_ITEMS, prev - LOAD_MORE_COUNT),
  //   );
  // };

  return (
    <section>
      <SectionHeader
        icon={UtensilsCrossed}
        iconClassName="border-pink-200 bg-pink-50 text-pink-600 dark:border-pink-400/20 dark:bg-pink-400/10 dark:text-pink-300"
        title="AI Menu Suggestions"
        subtitle={`Ideas built from your best sellers in ${windowText}`}
        info={{
          heading: "Where these come from",
          body: `The AI analyzes your menu and sales patterns from ${windowText} to identify opportunities for new items, combos, and independent add-ons. Each suggestion explains the opportunity, recommends a solution, and lets you create it directly in your POS.`,
        }}
        align="flex-wrap"
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <>
                <SectionRefreshButton
                  state={state}
                  textClassName="text-pink-600 hover:bg-pink-100 border-pink-300 hover:border-pink-400 dark:hover:border-pink-400/60 dark:hover:bg-pink-400/20 dark:border-pink-400/40 dark:text-pink-300"
                />

                <SectionMoreButton
                  state={state}
                  textClassName="text-pink-600 hover:bg-pink-100 border-pink-300 hover:border-pink-400 dark:hover:border-pink-400/60 dark:hover:bg-pink-400/20 dark:border-pink-400/40 dark:text-pink-300"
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
                hover:border-pink-300 hover:bg-pink-50 hover:text-pink-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-pink-400/40
                dark:hover:bg-pink-400/10 dark:hover:text-pink-300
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
            <div className="mt-4 overflow-hidden rounded-xl border border-pink-200/80 bg-gradient-to-br from-pink-50 via-white to-rose-50 px-4 pt-4 pb-3 dark:border-pink-400/20 dark:from-pink-400/[0.08] dark:via-[#182338] dark:to-rose-400/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pink-100 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-pink-900 dark:text-pink-200">
                  Let&rsquo;s build better menu suggestions
                </p>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-pink-200/70 pt-3 dark:border-pink-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-pink-800 dark:text-pink-300">
                    Ways to improve future suggestions
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-100 text-[10px] font-bold text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-pink-200/70 pt-3 dark:border-pink-400/15">
                <p className="text-[11px] text-pink-700/80 dark:text-pink-300/70">
                  Better menu data leads to more meaningful suggestions
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-100 px-2.5 py-1 text-[10px] font-semibold text-pink-700 dark:bg-pink-400/10 dark:text-pink-300">
                  <Star size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`No sales in ${windowText}, so there are no best sellers to build ideas on.`}
              emptyMessage="No menu ideas right now."
            >
              {items.length === 0 ? (
                <EmptySection message="No menu ideas match your filters." />
              ) : (
                <CardGrid>
                  {items.map((item) => {
                    return (
                      <article
                        key={item.id}
                        className={`
    overflow-hidden rounded-2xl
    border border-gray-200/80 dark:border-white/[0.08]
    bg-white dark:bg-[#1b2432]
    ${kindGradient[item.kind]}
  `}
                      >
                        {(() => {
                          const theme = KIND_THEME[item.kind];
                          const added = item.status === "added";
                          const dismissed = item.status === "dismissed";
                          const isAddon = item.kind === "add-on";
                          const existingProductId = getExistingProductId(item);
                          const hasComboSavings =
                            item.kind === "combo" &&
                            item.suggestedPrice !== null &&
                            item.separatePrice !== null &&
                            item.separatePrice > item.suggestedPrice;

                          const savings = hasComboSavings
                            ? item.separatePrice! - item.suggestedPrice!
                            : 0;

                          return (
                            <>
                              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                                {/* Header */}
                                <div className="flex items-start gap-3">
                                  <div
                                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[25px] ${theme.icon}`}
                                  >
                                    {item.icon}
                                  </div>

                                  <div className="min-w-0 flex-1 pt-0.5">
                                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${theme.badge}`}
                                      >
                                        {KIND_LABEL[item.kind]}
                                      </span>

                                      {added && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                                          <Check size={10} />
                                          Created
                                        </span>
                                      )}

                                      {dismissed && (
                                        <span
                                          className="
                      rounded-full bg-gray-100 px-2 py-0.5
                      text-[10px] font-semibold text-gray-500
                      dark:bg-white/5 dark:text-gray-400
                    "
                                        >
                                          Dismissed
                                        </span>
                                      )}
                                    </div>

                                    <h3
                                      className="
                  text-[16px] font-bold leading-snug
                  tracking-[-0.35px] text-[#202938]
                  dark:text-[#edf2fa]
                "
                                    >
                                      {item.title}
                                    </h3>
                                  </div>

                                  {!added && !dismissed && (
                                    <button
                                      type="button"
                                      onClick={() => onDismiss(item.id)}
                                      aria-label={`Dismiss ${item.title}`}
                                      title="Dismiss suggestion"
                                      className="
                    flex h-8 w-8 shrink-0 items-center justify-center
                    rounded-lg text-[#9aa3b1] transition-colors
                    hover:bg-red-50 hover:text-red-500
                    dark:hover:bg-red-400/10 dark:hover:text-red-300
                  "
                                    >
                                      <X size={16} />
                                    </button>
                                  )}
                                </div>

                                {/* Opportunity and solution */}
                                <div className="space-y-2.5">
                                  <RecommendationPanel
                                    type="problem"
                                    title="The opportunity"
                                  >
                                    {item.problem}
                                  </RecommendationPanel>

                                  <RecommendationPanel
                                    type="solution"
                                    title="The suggested solution"
                                  >
                                    {item.solution}
                                  </RecommendationPanel>
                                </div>

                                {/* Source menu items */}
                                {item.builtFrom.length > 0 && (
                                  <div
                                    className="
                rounded-xl border border-[#edf0f4]
                bg-[#fafbfd] p-3
                dark:border-white/[0.07] dark:bg-white/[0.025]
              "
                                  >
                                    <div className="mb-2 flex items-center gap-2">
                                      <Layers3
                                        size={13}
                                        className="text-[#7d899b] dark:text-[#9ba9bc]"
                                      />

                                      <span
                                        className="
                    text-[10px] font-bold uppercase
                    tracking-[0.08em] text-[#7d899b]
                    dark:text-[#9ba9bc]
                  "
                                      >
                                        {item.kind === "combo"
                                          ? "What's included"
                                          : "Inspired by your menu"}
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                      {item.builtFrom.map((source) => (
                                        <span
                                          key={source.name}
                                          className="
                        inline-flex max-w-full items-center gap-1.5
                        rounded-lg border border-[#e5e9ef]
                        bg-white px-2.5 py-1.5
                        text-[11px] font-medium text-[#485466]
                        dark:border-white/10 dark:bg-[#202e44]
                        dark:text-[#d0d9e6]
                      "
                                        >
                                          <span className="truncate">
                                            {source.name}
                                          </span>

                                          <span
                                            className="
                        shrink-0 text-[10px] text-[#9aa3b1]
                        dark:text-[#9ba9bc]
                      "
                                          >
                                            {money(source.price)}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Price recommendation */}
                                <div
                                  className={`
              mt-auto flex items-center justify-between gap-3
              rounded-xl border p-3.5
              ${theme.priceSurface}
            `}
                                >
                                  <div className="min-w-0">
                                    <p
                                      className="
                  text-[10px] font-semibold uppercase
                  tracking-[0.08em] text-[#7c8798]
                  dark:text-[#9ba9bc]
                "
                                    >
                                      Suggested selling price
                                    </p>

                                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                                      <span
                                        className={`
                    text-[23px] font-extrabold tracking-[-0.8px]
                    ${theme.price}
                  `}
                                      >
                                        {item.suggestedPrice !== null
                                          ? money(item.suggestedPrice)
                                          : "Not set"}
                                      </span>

                                      {hasComboSavings && (
                                        <span
                                          className="
                      text-[10px] font-medium text-[#8994a3]
                      line-through
                    "
                                        >
                                          {money(item.separatePrice!)}
                                        </span>
                                      )}
                                    </div>

                                    {hasComboSavings ? (
                                      <p
                                        className="
                    mt-1 text-[10px] font-semibold
                    text-emerald-700 dark:text-emerald-300
                  "
                                      >
                                        Save {money(savings)} compared with
                                        separate items
                                      </p>
                                    ) : isAddon ? (
                                      <p
                                        className="
                    mt-1 text-[10px] text-[#8994a3]
                    dark:text-[#9ba9bc]
                  "
                                      >
                                        Independent add-on
                                      </p>
                                    ) : (
                                      <p
                                        className="
                    mt-1 text-[10px] text-[#8994a3]
                    dark:text-[#9ba9bc]
                  "
                                      >
                                        {item.builtFrom.length} source menu item
                                        {item.builtFrom.length === 1 ? "" : "s"}
                                      </p>
                                    )}
                                  </div>

                                  <div
                                    className="
                flex shrink-0 flex-col items-end gap-1
              "
                                  >
                                    <span
                                      className="
                  inline-flex items-center gap-1
                  rounded-full border border-[#e1e6ed]
                  bg-white/80 px-2.5 py-1
                  text-[10px] font-semibold capitalize
                  text-[#687487]
                  dark:border-white/10 dark:bg-white/5
                  dark:text-[#b7c1d1]
                "
                                    >
                                      <Clock3 size={11} />
                                      {item.difficulty}
                                    </span>

                                    {hasComboSavings && (
                                      <span
                                        className="
                    text-[10px] font-bold text-emerald-700
                    dark:text-emerald-300
                  "
                                      >
                                        Combo deal
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Action */}
                                <div className="border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
                                  {pendingSuggestionId === item.id ? (
                                    <div className="space-y-2">
                                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-3 dark:border-amber-400/20 dark:bg-amber-400/[0.06]">
                                        <AlertCircle
                                          size={15}
                                          className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300"
                                        />

                                        <div className="min-w-0">
                                          <p className="text-[12px] font-semibold text-amber-800 dark:text-amber-200">
                                            {isAddon
                                              ? "Add-on created, action not recorded"
                                              : "Product created, action not recorded"}
                                          </p>

                                          <p className="mt-1 text-[11px] leading-5 text-amber-700 dark:text-amber-300/80">
                                            The item was created successfully,
                                            but its AI insight status could not
                                            be saved. Retry tracking without
                                            creating it again.
                                          </p>
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          onRecordPendingAction(item.id)
                                        }
                                        disabled={isRecordingPendingAction}
                                        className="
          group/button flex w-full items-center justify-between gap-3
          rounded-xl border border-amber-300 bg-amber-100/80
          px-4 py-3 text-[12px] font-semibold text-amber-800
          transition-all duration-200
          hover:border-amber-400 hover:bg-amber-100
          active:scale-[0.99]
          focus-visible:outline-none focus-visible:ring-2
          focus-visible:ring-amber-400/40 focus-visible:ring-offset-2
          disabled:cursor-not-allowed disabled:opacity-50
          dark:border-amber-400/25 dark:bg-amber-400/10
          dark:text-amber-200 dark:hover:bg-amber-400/15
        "
                                      >
                                        <span className="flex min-w-0 items-center gap-2">
                                          <AlertCircle
                                            size={15}
                                            className="shrink-0"
                                          />

                                          <span className="truncate">
                                            Record Pending Action
                                          </span>
                                        </span>

                                        <ArrowUpRight
                                          size={16}
                                          className="shrink-0 transition-transform duration-200 group-hover/button:-translate-y-0.5 group-hover/button:translate-x-0.5"
                                        />
                                      </button>
                                    </div>
                                  ) : added ? (
                                    <div className="flex items-center gap-2">
                                      <div className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                                        <Check
                                          size={15}
                                          className="shrink-0"
                                          aria-hidden
                                        />
                                        <span className="truncate">
                                          {isAddon
                                            ? "Add-on successfully created"
                                            : "Successfully added to menu"}
                                        </span>
                                      </div>

                                      {item.addedProductId && (
                                        <div className="shrink-0">
                                          <CardAction
                                            primary={false}
                                            icon={ExternalLink}
                                            compactOnMobile
                                            onClick={() =>
                                              onViewProduct(
                                                item.addedProductId!,
                                              )
                                            }
                                          >
                                            <span className="hidden sm:inline">
                                              View Product
                                            </span>
                                          </CardAction>
                                        </div>
                                      )}
                                    </div>
                                  ) : dismissed ? (
                                    <div className="flex items-center justify-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5 text-[12px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                                      Suggestion dismissed
                                    </div>
                                  ) : existingProductId ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRecordExistingProduct(
                                          item,
                                          existingProductId,
                                        )
                                      }
                                      disabled={isRecordingPendingAction}
                                      className="
      group/button flex w-full items-center justify-between gap-3
      rounded-xl border border-amber-300 bg-amber-100/80
      px-4 py-3 text-[12px] font-semibold text-amber-800
      transition-all duration-200
      hover:border-amber-400 hover:bg-amber-100
      active:scale-[0.99]
      focus-visible:outline-none focus-visible:ring-2
      focus-visible:ring-amber-400/40 focus-visible:ring-offset-2
      disabled:cursor-not-allowed disabled:opacity-50
      dark:border-amber-400/25 dark:bg-amber-400/10
      dark:text-amber-200 dark:hover:bg-amber-400/15
    "
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        <AlertCircle
                                          size={15}
                                          className="shrink-0"
                                        />

                                        <span className="truncate">
                                          Record Existing Product
                                        </span>
                                      </span>

                                      <ArrowUpRight
                                        size={16}
                                        className="
        shrink-0 transition-transform duration-200
        group-hover/button:-translate-y-0.5
        group-hover/button:translate-x-0.5
      "
                                      />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onAddToMenu(item)}
                                      disabled={productLimitLoading && !isAddon}
                                      title={
                                        isAddon
                                          ? "Create this independent add-on"
                                          : productLimitLoading
                                            ? "Checking product limit..."
                                            : item.kind === "combo"
                                              ? "Create this combo as a menu product"
                                              : "Create this menu item as a product"
                                      }
                                      className="group/button flex w-full items-center justify-between gap-3 rounded-xl bg-[#244074] px-4 py-3 text-[12px] font-semibold text-white transition-all duration-200 hover:bg-[#1b3158] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244074]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#244074] dark:hover:bg-[#2e5087]"
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        <PackagePlus
                                          size={16}
                                          className="shrink-0"
                                        />

                                        <span className="truncate">
                                          {isAddon
                                            ? "Create Add-on"
                                            : item.kind === "combo"
                                              ? "Create Combo"
                                              : "Add to Menu"}
                                        </span>
                                      </span>

                                      <ArrowUpRight
                                        size={16}
                                        className="shrink-0 transition-transform duration-200 group-hover/button:-translate-y-0.5 group-hover/button:translate-x-0.5"
                                      />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </>
                          );
                        })()}
                      </article>
                    );
                  })}
                </CardGrid>
              )}

              {/* {visible.length > INITIAL_VISIBLE_ITEMS && (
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
                        border border-pink-200 bg-pink-50
                        px-4 py-2 text-xs font-semibold text-pink-700
                        transition-all duration-200
                        hover:border-pink-300 hover:bg-pink-100
                        dark:border-pink-400/20 dark:bg-pink-400/10
                        dark:text-pink-300 dark:hover:bg-pink-400/20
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
