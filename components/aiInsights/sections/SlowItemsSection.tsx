"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  PackageSearch,
  CheckCircle2,
  Sparkles,
  Lightbulb,
  X,
  TrendingDown,
  Activity,
  Gift,
  Percent,
  Tags,
} from "lucide-react";
import type { PeriodKind } from "@/services/apiPeriodInsights.client";

import type { AiSectionState } from "@/hooks/useAiSection";
import { SECTION_WINDOW_DAYS } from "@/lib/ai-insights/sections/shared";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";
import type {
  SlowItemInsight,
  SlowItemMove,
  SlowKind,
} from "@/lib/ai-insights/sections/slowItems";

import {
  AiSectionBody,
  CardAction,
  CardGrid,
  SectionHeader,
  type AccentName,
  SectionRefreshButton,
} from "../parts";

import { CreateDiscountDialog } from "@/components/invoice/CreateDiscount";
import CreateSlowItemOfferDialog from "../CreateSlowItemOfferDialog";
import ApplySlowItemDiscountDialog from "../ApplySlowItemDiscountDialog";
import { useDiscounts } from "@/hooks/useDiscounts";

/** Each kind of slow item: its label and the card's accent. */
const KIND: Record<
  SlowKind,
  {
    label: string;
    accent: AccentName;
    gradient: string;
    tile: string;
    badge: string;
  }
> = {
  drop: {
    label: "Sales falling",
    accent: "red",
    gradient: [
      "bg-gradient-to-b from-red-500/[0.15] via-red-500/[0.035] to-transparent",
      "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-red-200/80 text-red-600 dark:bg-red-400/10 dark:text-red-300",
    badge:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300",
  },

  "no-sales": {
    label: "No sales",
    accent: "rose",
    gradient: [
      "bg-gradient-to-b from-rose-500/[0.15] via-rose-500/[0.035] to-transparent",
      "dark:from-rose-400/[0.13] dark:via-rose-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-rose-200/80 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300",
    badge:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300",
  },

  low: {
    label: "Low seller",
    accent: "amber",
    gradient: [
      "bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.035] to-transparent",
      "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-amber-200/80 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },
};

/** Where each recommended action is carried out. */
const MOVE_HREF: Record<
  Exclude<SlowItemMove, "discount" | "freebie">,
  string
> = {
  reprice: "/records/products",
  rework: "/records/products",
  remove: "/records/products",
};

type DiscountItem = {
  productId: string;
  productName: string;
  discountRate: number | null;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  suggestionId: string;
};

export default function SlowItemsSection({
  items,
  state,
  onDismiss,
  kind,
  periodId,
  promptVersion,
  explanation,
  recommendations = [],
  resultType,
}: {
  items: SlowItemInsight[];
  state: AiSectionState<SlowItemInsight>;
  onDismiss: (id: string) => void;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(`the last ${SECTION_WINDOW_DAYS} days`);

  const { refetch: refetchDiscounts } = useDiscounts();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  // Existing discount flow.
  const [selectedDiscountItem, setSelectedDiscountItem] = useState<
    (DiscountItem & { discountId: string }) | null
  >(null);

  const [itemForDiscount, setItemForDiscount] = useState<DiscountItem | null>(
    null,
  );

  // Freebie offer modal.
  const [freebieItem, setFreebieItem] = useState<SlowItemInsight | null>(null);

  const [isFreebieDialogOpen, setIsFreebieDialogOpen] = useState(false);

  // Retain created offer IDs so completion can be retried without
  // creating another offer.
  const [pendingFreebieOffers, setPendingFreebieOffers] = useState<
    Record<string, string>
  >({});

  // Track successful completions immediately in the UI.
  const [completedFreebieIds, setCompletedFreebieIds] = useState<Set<string>>(
    () => new Set(),
  );
  // Track successfully applied discounts immediately in the UI.
  const [completedDiscountIds, setCompletedDiscountIds] = useState<Set<string>>(
    () => new Set(),
  );

  const handleFreebieSuggestion = (item: SlowItemInsight) => {
    setFreebieItem(item);
    setIsFreebieDialogOpen(true);
  };

  /** Extracts a valid percentage from text such as "Offer 15% off". */
  const extractDiscountRate = (action: string): number | null => {
    const match = action.match(/(\d+(?:\.\d+)?)\s*%\s*off/i);

    if (!match) return null;

    const rate = Number(match[1]);

    return rate > 0 && rate <= 100 ? rate : null;
  };

  const handleDiscountSuggestion = async (item: SlowItemInsight) => {
    if (!periodId || !promptVersion) {
      return;
    }

    const discountName = `${item.name} - Slow Item Discount`;

    // Fetch the latest discounts before checking for duplicates.
    const { data: discounts, error } = await refetchDiscounts();

    // Don't create a duplicate if we couldn't verify existing discounts.
    if (error || !discounts) {
      return;
    }

    const existingDiscount = discounts.find(
      (discount) =>
        discount.name.trim().toLowerCase() ===
        discountName.trim().toLowerCase(),
    );

    console.log("Existing Discount Name:", discountName);
    console.log("Existing Discount id:", existingDiscount);

    if (existingDiscount) {
      // Reuse the existing discount directly.
      setItemForDiscount(null);

      setSelectedDiscountItem({
        productId: item.productId,
        productName: item.name,
        discountRate: extractDiscountRate(item.action),
        discountId: existingDiscount._id,
        kind,
        periodId,
        promptVersion,
        suggestionId: item.id,
      });

      return;
    }

    // No existing discount: open the creation dialog.
    setSelectedDiscountItem(null);

    setItemForDiscount({
      productId: item.productId,
      productName: item.name,
      discountRate: extractDiscountRate(item.action),
      kind,
      periodId,
      promptVersion,
      suggestionId: item.id,
    });
  };

  return (
    <section>
      <SectionHeader
        icon={PackageSearch}
        iconClassName="bg-red-50 text-red-500 dark:text-red-300 dark:bg-red-400/10"
        title="Slow-Moving Items Insights"
        subtitle={`Items selling slowly in ${windowText}, and how to fix them`}
        info={{
          heading: "What counts as slow",
          body: `An item is flagged when its sales in ${windowText} fall well behind the rest of your menu. A new item with little history can appear here simply because it has not had time to sell.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end md:w-fit gap-2">
            {isBodyExpanded && (
              <SectionRefreshButton
                state={state}
                textClassName="text-rose-600 hover:bg-rose-100 border-rose-300 hover:border-rose-400 dark:hover:border-rose-400/60 dark:hover:bg-rose-400/20 dark:border-rose-400/40 dark:text-rose-300"
              />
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
                hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-rose-400/40
                dark:hover:bg-rose-400/10 dark:hover:text-rose-300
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
            <div className="mt-4 overflow-hidden rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-red-50 px-4 pt-4 pb-3 dark:border-rose-400/20 dark:from-rose-400/[0.08] dark:via-[#182338] dark:to-red-400/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Let&rsquo;s improve your inventory insights
                </p>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-rose-200/70 pt-3 dark:border-rose-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 text-[10px] font-bold text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rose-200/70 pt-3 dark:border-rose-400/15">
                <p className="text-[11px] text-rose-700/80 dark:text-rose-300/70">
                  Better sales data leads to clearer inventory decisions
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-semibold text-rose-700 dark:bg-rose-400/10 dark:text-rose-300">
                  <PackageSearch size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`No sales in ${windowText}, so there is nothing to compare.`}
              nothingFlaggedMessage="Every item on your menu is selling steadily. Nothing to fix right now."
              emptyMessage="No slow items flagged right now."
            >
              <CardGrid>
                {items.map((item) => {
                  const move = item.move;
                  const isDismissed = item.status === "dismissed";

                  const isApplied =
                    item.status === "applied" ||
                    completedFreebieIds.has(item.id) ||
                    completedDiscountIds.has(item.id);

                  return (
                    <article
                      key={item.id}
                      className={`
    flex h-full flex-col overflow-hidden rounded-2xl
    border border-gray-200/80 dark:border-white/[0.08]
    bg-white dark:bg-[#1b2432]
    ${KIND[item.kind].gradient}
  `}
                    >
                      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                        {/* Header */}
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[25px] ${KIND[item.kind].tile}`}
                          >
                            {item.icon}
                          </div>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${KIND[item.kind].badge}`}
                              >
                                {KIND[item.kind].label}
                              </span>

                              {isApplied && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                                  <CheckCircle2 size={10} />
                                  Completed
                                </span>
                              )}

                              {isDismissed && (
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                                  Dismissed
                                </span>
                              )}
                            </div>

                            <h3 className="text-[16px] font-bold leading-snug tracking-[-0.35px] text-[#202938] dark:text-[#edf2fa]">
                              {item.name}
                            </h3>
                          </div>

                          {!isApplied && !isDismissed && (
                            <button
                              type="button"
                              onClick={() => onDismiss(item.id)}
                              aria-label={`Dismiss ${item.name}`}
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

                        {/* Performance snapshot */}
                        <div className="overflow-hidden rounded-xl border border-[#e7eaf0] bg-white/55 dark:border-white/[0.07] dark:bg-white/[0.025]">
                          <div className="grid grid-cols-2 divide-x divide-[#e7eaf0] dark:divide-white/[0.08]">
                            {/* Sales signal */}
                            <div className="min-w-0 px-3.5 py-3">
                              <div className="mb-2 flex items-center gap-1.5">
                                <TrendingDown
                                  size={12}
                                  className="shrink-0 text-red-500 dark:text-red-300"
                                />
                                <p className="truncate text-[9px] font-bold uppercase tracking-[0.08em] text-[#8994a3] dark:text-[#9ba9bc]">
                                  {item.kind === "drop"
                                    ? "Sales change"
                                    : "Sales status"}
                                </p>
                              </div>

                              <p className="truncate text-[16px] font-extrabold tracking-[-0.4px] text-[#344054] dark:text-[#edf2fa]">
                                {item.signal}
                              </p>
                            </div>

                            {/* Sales pace */}
                            <div className="min-w-0 px-3.5 py-3">
                              <div className="mb-2 flex items-center gap-1.5">
                                <Activity
                                  size={12}
                                  className="shrink-0 text-[#8994a3] dark:text-[#9ba9bc]"
                                />
                                <p className="truncate text-[9px] font-bold uppercase tracking-[0.08em] text-[#8994a3] dark:text-[#9ba9bc]">
                                  Sales pace
                                </p>
                              </div>

                              <p className="truncate text-[13px] font-bold text-[#344054] dark:text-[#dce3ed]">
                                {item.context}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Problem */}
                        <div className="rounded-xl border border-red-100 bg-red-50/60 p-3.5 dark:border-red-400/15 dark:bg-red-400/[0.045]">
                          <div className="mb-2 flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-red-100 text-red-600 dark:bg-red-400/10 dark:text-red-300">
                              <PackageSearch size={13} />
                            </div>

                            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-red-700 dark:text-red-300">
                              Needs attention
                            </p>
                          </div>

                          <p className="text-[13px] leading-[1.7] text-[#5f6368] dark:text-[#c0cad8]">
                            {item.description}
                          </p>
                        </div>

                        {/* Recommended solution */}
                        <div className="overflow-hidden rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-white dark:border-emerald-400/20 dark:from-emerald-400/[0.09] dark:via-[#1b2432] dark:to-[#1b2432]">
                          <div className="p-3.5">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                                  <Sparkles size={13} />
                                </div>

                                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-800 dark:text-emerald-300">
                                  Recommended solution
                                </p>
                              </div>
                            </div>

                            <p className="text-[13px] font-semibold leading-[1.7] text-[#344054] dark:text-[#dce8e2]">
                              {item.solution}
                            </p>
                          </div>
                        </div>

                        {/* Supporting tips */}
                        {item.tips.length > 0 && (
                          <div className="rounded-xl border border-[#edf0f4] bg-[#fafbfd]/70 px-3.5 py-3 dark:border-white/[0.07] dark:bg-white/[0.025]">
                            <div className="mb-3 flex items-center gap-2">
                              <Lightbulb
                                size={13}
                                className="shrink-0 text-blue-600 dark:text-blue-300"
                              />

                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
                                Supporting tips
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

                        {/* Action */}
                        <div className="mt-auto border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
                          {isApplied ? (
                            <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                              <CheckCircle2 size={15} aria-hidden />
                              {item.actionType === "discount-applied" ||
                              completedDiscountIds.has(item.id)
                                ? "Discount applied"
                                : item.actionType === "freebie-created" ||
                                    completedFreebieIds.has(item.id)
                                  ? "Free-item offer created"
                                  : "Action completed"}
                            </div>
                          ) : isDismissed ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5 text-[12px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                              <CheckCircle2 size={15} aria-hidden />
                              Suggestion dismissed
                            </div>
                          ) : move === "freebie" ? (
                            <CardAction
                              icon={Gift}
                              onClick={() => handleFreebieSuggestion(item)}
                            >
                              {pendingFreebieOffers[item.id]
                                ? "Finish offer setup"
                                : item.action}
                            </CardAction>
                          ) : move === "discount" ? (
                            <CardAction
                              icon={Percent}
                              onClick={() => handleDiscountSuggestion(item)}
                            >
                              {item.action}
                            </CardAction>
                          ) : (
                            <CardAction
                              icon={move === "reprice" ? Tags : Lightbulb}
                              href={MOVE_HREF[move]}
                            >
                              {item.action}
                            </CardAction>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>

      {/* Inline free-item offer creation. */}
      {freebieItem && (
        <CreateSlowItemOfferDialog
          key={freebieItem.id}
          open={isFreebieDialogOpen}
          onClose={() => setIsFreebieDialogOpen(false)}
          item={freebieItem}
          kind={kind}
          periodId={periodId}
          promptVersion={promptVersion}
          pendingOfferId={pendingFreebieOffers[freebieItem.id] ?? null}
          onOfferCreated={(offerId) => {
            setPendingFreebieOffers((previous) => ({
              ...previous,
              [freebieItem.id]: offerId,
            }));
          }}
          onCompleted={() => {
            setCompletedFreebieIds((previous) => {
              const next = new Set(previous);
              next.add(freebieItem.id);
              return next;
            });

            setPendingFreebieOffers((previous) => {
              const next = { ...previous };
              delete next[freebieItem.id];
              return next;
            });

            setIsFreebieDialogOpen(false);
            setFreebieItem(null);
          }}
        />
      )}

      {/* Existing discount creation dialog. */}
      {itemForDiscount && (
        <CreateDiscountDialog
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setItemForDiscount(null);
          }}
          initialName={`${itemForDiscount.productName} - Slow Item Discount`}
          initialRate={itemForDiscount.discountRate ?? 0}
          initialType="percentage"
          onCreated={(discountId) => {
            console.log("ID received from CreateDiscountDialog:", discountId);

            setSelectedDiscountItem({
              ...itemForDiscount,
              discountId,
            });

            setItemForDiscount(null);
          }}
        />
      )}

      {/* Existing discount application dialog. */}
      {selectedDiscountItem && (
        <ApplySlowItemDiscountDialog
          open={true}
          onClose={() => setSelectedDiscountItem(null)}
          onApplied={() => {
            setCompletedDiscountIds((previous) => {
              const next = new Set(previous);
              next.add(selectedDiscountItem.suggestionId);
              return next;
            });
          }}
          productId={selectedDiscountItem.productId}
          productName={selectedDiscountItem.productName}
          discountId={selectedDiscountItem.discountId}
          kind={selectedDiscountItem.kind}
          periodId={selectedDiscountItem.periodId}
          promptVersion={selectedDiscountItem.promptVersion}
          suggestionId={selectedDiscountItem.suggestionId}
        />
      )}
    </section>
  );
}
