"use client";

import { useEffect, useRef, useState } from "react";

import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Pencil,
  X,
} from "lucide-react";

import type { AiSectionState } from "@/hooks/useAiSection";

import {
  FESTIVAL_LOOKAHEAD_DAYS,
  type FestivalPrep,
  type FestivalPrepResult,
} from "@/lib/ai-insights/sections/festivalPrep";

import { daysFromNepalToday } from "@/lib/nepalDate";

import {
  AiSectionBody,
  CardAction,
  CardGrid,
  SectionHeader,
  TagList,
} from "../parts";

import type { Product } from "@/lib/types/product";

import FestivalStockUpDialog from "../FestivalStockUpDialog";
import CreateFestivalOfferDialog from "../CreateFestivalOfferDialog";

import {
  getFestivalPrepAction,
  type FestivalPrepAction,
} from "@/services/apiAiInsights.client";

// const INITIAL_VISIBLE_ITEMS = 3;
// const LOAD_MORE_COUNT = 3;

type ActionLookupStatus = "loading" | "loaded" | "error";

function countdown(startDate: string, endDate: string): string | null {
  const days = daysFromNepalToday(startDate);

  if (days === null) return null;

  if (days < 0) {
    const toEnd = daysFromNepalToday(endDate);
    return toEnd !== null && toEnd >= 0 ? "Under way" : null;
  }

  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";

  return `in ${days} days`;
}

function dateRange(start: string, end: string): string {
  const parts = (iso: string) => {
    const date = new Date(`${iso}T12:00:00Z`);

    return {
      month: date.toLocaleDateString("en-US", {
        month: "short",
        timeZone: "UTC",
      }),
      day: date.getUTCDate(),
    };
  };

  const a = parts(start);

  if (start === end) return `${a.month} ${a.day}`;

  const b = parts(end);

  return a.month === b.month
    ? `${a.month} ${a.day} – ${b.day}`
    : `${a.month} ${a.day} – ${b.month} ${b.day}`;
}

function dayCount(start: string, end: string): number {
  const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

  return Math.round((ms(end) - ms(start)) / 86_400_000) + 1;
}

function observedBy(item: FestivalPrep): string {
  if (item.scope === "national") return "Public holiday";
  if (item.scope === "occasion") return "Occasion";

  return item.note ? `Holiday for ${item.note}` : "Holiday for some";
}

function getPreferredOfferIdea(ideas: string[]): string {
  const freeItemIdea = ideas.find((idea) => {
    const text = idea.toLowerCase();

    const mentionsFreeItem =
      /\b(free|complimentary)\b/.test(text) &&
      !/\bfree\s+(delivery|shipping)\b/.test(text);

    const isBogo =
      /\bbogo\b/.test(text) ||
      /\bbuy\s+(one|1)\s+(get|and)\s+(one|1)\b/.test(text);

    return mentionsFreeItem && !isBogo;
  });

  return freeItemIdea ?? ideas[0];
}

export default function FestivalPrepSection({
  items,
  state,
  onDismiss,
  products,
  productsLoading,
  date,
  promptVersion,
}: {
  items: FestivalPrep[];
  state: AiSectionState<FestivalPrep, FestivalPrepResult>;
  onDismiss: (id: string) => void;
  products: Product[];
  productsLoading: boolean;
  date: string;
  promptVersion: string;
}) {
  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  // Stock-up dialog selection.
  const [selectedFestival, setSelectedFestival] = useState<FestivalPrep | null>(
    null,
  );
  const [stockDialogOpen, setStockDialogOpen] = useState(false);
  const stockDialogCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Offer creation selection.
  const [selectedOffer, setSelectedOffer] = useState<{
    item: FestivalPrep;
    offerIdea: string;
  } | null>(null);
  const [offerDialogOpen, setOfferDialogOpen] = useState(false);
  const offerDialogCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (stockDialogCloseTimer.current)
        clearTimeout(stockDialogCloseTimer.current);
      if (offerDialogCloseTimer.current)
        clearTimeout(offerDialogCloseTimer.current);
    },
    [],
  );

  const openStockDialog = (festival: FestivalPrep) => {
    if (stockDialogCloseTimer.current)
      clearTimeout(stockDialogCloseTimer.current);
    setSelectedFestival(festival);
    setStockDialogOpen(true);
  };

  const closeStockDialog = () => {
    setStockDialogOpen(false);
    if (stockDialogCloseTimer.current)
      clearTimeout(stockDialogCloseTimer.current);
    stockDialogCloseTimer.current = setTimeout(() => {
      setSelectedFestival(null);
      stockDialogCloseTimer.current = null;
    }, 350);
  };

  const openFestivalOffer = (item: FestivalPrep, offerIdea: string) => {
    if (offerDialogCloseTimer.current)
      clearTimeout(offerDialogCloseTimer.current);
    setSelectedOffer({ item, offerIdea });
    setOfferDialogOpen(true);
  };

  const closeFestivalOffer = () => {
    setOfferDialogOpen(false);
    if (offerDialogCloseTimer.current)
      clearTimeout(offerDialogCloseTimer.current);
    offerDialogCloseTimer.current = setTimeout(() => {
      setSelectedOffer(null);
      offerDialogCloseTimer.current = null;
    }, 350);
  };

  // Keeps an already-created offer available if completion recording fails.
  const [pendingOfferIds, setPendingOfferIds] = useState<
    Record<string, string>
  >({});

  // Completion records restored from the backend.
  const [savedActions, setSavedActions] = useState<
    Record<string, FestivalPrepAction>
  >({});

  // Tracks whether each recommendation's saved status was retrieved.
  const [actionLookupStatus, setActionLookupStatus] = useState<
    Record<string, ActionLookupStatus>
  >({});

  const recommendationIdsKey = JSON.stringify(items.map((item) => item.id));

  useEffect(() => {
    if (!date || !promptVersion || !recommendationIdsKey) return;

    let cancelled = false;

    const recommendationIds: string[] = JSON.parse(recommendationIdsKey);

    setActionLookupStatus(
      Object.fromEntries(recommendationIds.map((id) => [id, "loading"])),
    );

    setSavedActions({});

    const loadActions = async () => {
      const results = await Promise.all(
        recommendationIds.map(async (recommendationId) => {
          try {
            const result = await getFestivalPrepAction({
              date,
              promptVersion,
              recommendationId,
            });

            return {
              recommendationId,
              action: result.completed ? result.action : null,
              status: "loaded" as const,
            };
          } catch {
            return {
              recommendationId,
              action: null,
              status: "error" as const,
            };
          }
        }),
      );

      if (cancelled) return;

      const actions: Record<string, FestivalPrepAction> = {};
      const statuses: Record<string, ActionLookupStatus> = {};

      for (const result of results) {
        statuses[result.recommendationId] = result.status;

        if (result.action) {
          actions[result.recommendationId] = result.action;
        }
      }

      setSavedActions(actions);
      setActionLookupStatus(statuses);
    };

    void loadActions();

    return () => {
      cancelled = true;
    };
  }, [date, promptVersion, recommendationIdsKey]);

  /**
   * Open the offer dialog.
   *
   * If an offer was already created but its completion record failed,
   * reopen the dialog with its existing ID so only the completion
   * request is retried.
   */
  const createFestivalOffer = (item: FestivalPrep, offerIdea: string) => {
    if (!date || !promptVersion) return;

    // An existing pending offer must be retried, never recreated.
    if (pendingOfferIds[item.id]) {
      openFestivalOffer(item, offerIdea);
      return;
    }

    // Do not create an offer while the saved status is unknown.
    if (actionLookupStatus[item.id] !== "loaded") return;

    // The backend already has a completed offer.
    if (savedActions[item.id]) return;

    openFestivalOffer(item, offerIdea);
  };

  const handleOfferCreated = (recommendationId: string, offerId: string) => {
    setPendingOfferIds((previous) => ({
      ...previous,
      [recommendationId]: offerId,
    }));
  };

  /**
   * Update the UI after the completion PATCH succeeds.
   */
  const handleOfferCompleted = (recommendationId: string) => {
    const offerId =
      pendingOfferIds[recommendationId] ??
      savedActions[recommendationId]?.offerId;

    if (offerId) {
      setSavedActions((previous) => ({
        ...previous,
        [recommendationId]: {
          date,
          promptVersion,
          recommendationId,
          actionType: "offer-created",
          offerId,
          completedAt: new Date().toISOString(),
        },
      }));
    }

    setActionLookupStatus((previous) => ({
      ...previous,
      [recommendationId]: "loaded",
    }));

    setPendingOfferIds((previous) => {
      const next = { ...previous };
      delete next[recommendationId];
      return next;
    });

    closeFestivalOffer();
  };

  /**
   * Retry retrieving the saved completion status.
   */
  const retryActionLookup = async (recommendationId: string) => {
    setActionLookupStatus((previous) => ({
      ...previous,
      [recommendationId]: "loading",
    }));

    try {
      const result = await getFestivalPrepAction({
        date,
        promptVersion,
        recommendationId,
      });

      setSavedActions((previous) => {
        const next = { ...previous };

        if (result.completed && result.action) {
          next[recommendationId] = result.action;
        } else {
          delete next[recommendationId];
        }

        return next;
      });

      setActionLookupStatus((previous) => ({
        ...previous,
        [recommendationId]: "loaded",
      }));
    } catch {
      setActionLookupStatus((previous) => ({
        ...previous,
        [recommendationId]: "error",
      }));
    }
  };

  // Load-more pagination.
  // const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);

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
        icon={CalendarDays}
        iconClassName="bg-amber-50 text-amber-600 dark:text-amber-300 dark:bg-amber-400/10"
        title="Upcoming Festival Prep"
        subtitle={`Festivals and public holidays in the next ${FESTIVAL_LOOKAHEAD_DAYS} days, from Nepal's holiday calendar`}
        info={{
          heading: "Where the dates come from",
          body: `The dates are Nepal's public holiday calendar for the next ${FESTIVAL_LOOKAHEAD_DAYS} days — not your own sales. What to prepare for each one is the AI reading those dates against what you sold around them before.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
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
                hover:border-amber-300 hover:bg-amber-50 hover:text-amber-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-amber-400/40
                dark:hover:bg-amber-400/10 dark:hover:text-amber-300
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
          <AiSectionBody
            state={state}
            visibleCount={items.length}
            layout="cards"
            noSalesMessage="No recent sales to base festival advice on yet."
            nothingFlaggedMessage={`No festivals or public holidays in the next ${FESTIVAL_LOOKAHEAD_DAYS} days.`}
            emptyMessage="No festivals coming up."
          >
            {/* Festival cards */}
            <CardGrid>
              {items.map((item) => {
                const when = countdown(item.startDate, item.endDate);
                const range = dateRange(item.startDate, item.endDate);
                const days = dayCount(item.startDate, item.endDate);

                const isCompleted = Boolean(savedActions[item.id]);
                const hasPendingOffer = Boolean(pendingOfferIds[item.id]);
                const lookupStatus = actionLookupStatus[item.id];

                const offerIdea =
                  item.offerIdeas.length > 0
                    ? getPreferredOfferIdea(item.offerIdeas)
                    : "";

                return (
                  <article
                    key={item.id}
                    className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white dark:border-white/[0.08] dark:bg-[#1b2432]"
                  >
                    {/* Festival accent gradient */}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-amber-500/[0.12] via-amber-500/[0.035] to-transparent dark:from-amber-400/[0.13] dark:via-amber-400/[0.045]" />

                    <div className="relative flex flex-1 flex-col gap-4 p-4 sm:p-5">
                      {/* Header */}
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-200/80 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                          <span className="text-[25px] leading-none">
                            {item.icon}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                            {when && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                                <CalendarClock size={11} aria-hidden />
                                {when}
                              </span>
                            )}

                            <span className="inline-flex items-center rounded-full border border-[#e7eaf0] bg-white/60 px-2 py-1 text-[10px] font-semibold text-[#788497] dark:border-white/[0.08] dark:bg-white/[0.035] dark:text-[#aab6c8]">
                              {observedBy(item)}
                            </span>
                          </div>

                          <h3 className="text-[14px] font-bold leading-snug text-[#263247] dark:text-[#e5ebf4]">
                            {item.label}
                          </h3>
                        </div>

                        {/* Dismiss */}
                        <button
                          type="button"
                          onClick={() => onDismiss(item.id)}
                          aria-label={`Dismiss ${item.label}`}
                          title="Dismiss insight"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9aa3b1] transition-colors hover:bg-red-50 hover:text-red-500 dark:text-[#8997aa] dark:hover:bg-red-400/10 dark:hover:text-red-300"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      {/* Festival metrics */}
                      <div className="grid grid-cols-3 divide-x divide-[#e9edf2] rounded-xl border border-[#e9edf2] bg-white/35 py-3 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-white/[0.025]">
                        <div className="min-w-0 px-2 text-center">
                          <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                            Dates
                          </p>

                          <p className="mt-1 text-[12px] font-bold leading-snug text-[#344156] dark:text-[#e0e7f1]">
                            {range}
                          </p>

                          <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#8997ac]">
                            Festival period
                          </p>
                        </div>

                        <div className="min-w-0 px-2 text-center">
                          <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                            Duration
                          </p>

                          <p className="mt-1 text-[15px] font-extrabold tabular-nums text-[#344156] dark:text-[#e0e7f1]">
                            {days}
                          </p>

                          <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#8997ac]">
                            {days === 1 ? "day" : "days"}
                          </p>
                        </div>

                        <div className="min-w-0 px-2 text-center">
                          <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                            Nepali date
                          </p>

                          <p className="mt-1 truncate text-[12px] font-bold text-emerald-700 dark:text-emerald-300">
                            {item.bsLabel}
                          </p>

                          <p className="mt-0.5 text-[9px] text-[#929baa] dark:text-[#8997ac]">
                            Bikram Sambat
                          </p>
                        </div>
                      </div>

                      {/* Festival insight */}
                      <div className="rounded-xl border border-[#e9edf2] bg-white/35 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
                        <div className="mb-2 flex items-center gap-2">
                          <CalendarDays
                            size={13}
                            className="shrink-0 text-[#8994a3] dark:text-[#9ba9bc]"
                          />

                          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
                            Festival insight
                          </span>
                        </div>

                        <p className="text-[12px] leading-[1.7] text-[#687487] dark:text-[#b0bdcf]">
                          {item.description}
                        </p>
                      </div>

                      {/* Stock-up recommendations */}
                      {item.stockUp.length > 0 && (
                        <div className="rounded-xl border border-teal-200/70 bg-teal-50/40 p-3.5 dark:border-teal-400/[0.12] dark:bg-teal-400/[0.035]">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                                <CheckCircle2 size={14} />
                              </span>

                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-teal-800 dark:text-teal-300">
                                Stock up on
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => openStockDialog(item)}
                              disabled={productsLoading}
                              aria-label={`Edit stock-up for ${item.label}`}
                              className="group inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-teal-200 bg-white/70 px-2.5 py-1.5 text-[10px] font-semibold text-teal-700 transition-all duration-200 hover:border-teal-300 hover:bg-teal-50 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 dark:border-teal-400/20 dark:bg-white/[0.035] dark:text-teal-300 dark:hover:border-teal-400/40 dark:hover:bg-teal-400/10"
                            >
                              <Pencil
                                size={11}
                                className="transition-transform duration-200 group-hover:-rotate-12"
                              />
                              Edit stock
                            </button>
                          </div>

                          <TagList
                            tags={item.stockUp.map((name) => ({
                              key: name,
                              content: name,
                            }))}
                          />
                        </div>
                      )}

                      {/* Offer ideas */}
                      {item.offerIdeas.length > 0 && (
                        <div className="mt-auto rounded-xl border border-[#edf0f4] bg-[#fafbfd]/70 px-3.5 py-3 dark:border-white/[0.07] dark:bg-white/[0.025]">
                          <div className="mb-3 flex items-center gap-2">
                            <Lightbulb
                              size={13}
                              className="shrink-0 text-amber-600 dark:text-amber-300"
                            />

                            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
                              Offer ideas
                            </span>

                            <div className="h-px flex-1 bg-[#e9edf2] dark:bg-white/[0.08]" />
                          </div>

                          <div className="space-y-2">
                            {item.offerIdeas.map((idea, index) => (
                              <div
                                key={`${index}-${idea}`}
                                className="flex items-start gap-2.5"
                              >
                                <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#a0a9b7] dark:bg-[#718096]" />

                                <p className="text-[11px] leading-[1.6] text-[#687487] dark:text-[#b0bdcf]">
                                  {idea}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Footer action */}
                    {(isCompleted ||
                      hasPendingOffer ||
                      lookupStatus === "loading" ||
                      !lookupStatus ||
                      lookupStatus === "error" ||
                      item.offerIdeas.length > 0) && (
                      <div className="relative border-t border-[#e9edf2] p-4 dark:border-white/[0.07] sm:px-5 sm:py-4">
                        {isCompleted ? (
                          <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-xs font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                            <CheckCircle2 size={15} />
                            Offer created
                          </div>
                        ) : hasPendingOffer ? (
                          <CardAction
                            onClick={() => createFestivalOffer(item, offerIdea)}
                          >
                            Finish saving offer
                          </CardAction>
                        ) : lookupStatus === "loading" || !lookupStatus ? (
                          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#e9edf2] bg-white/40 px-3 py-3 text-[11px] text-[#89909c] dark:border-white/[0.07] dark:bg-white/[0.025] dark:text-[#9ca9bc]">
                            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#a0a9b7] border-t-transparent" />
                            Checking offer status...
                          </div>
                        ) : lookupStatus === "error" ? (
                          <button
                            type="button"
                            onClick={() => retryActionLookup(item.id)}
                            className="w-full rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-3 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-400/20 dark:bg-amber-400/[0.06] dark:text-amber-300 dark:hover:bg-amber-400/10"
                          >
                            Couldn&rsquo;t verify offer status · Retry
                          </button>
                        ) : item.offerIdeas.length > 0 ? (
                          <CardAction
                            onClick={() => createFestivalOffer(item, offerIdea)}
                          >
                            Create a {item.label} offer
                          </CardAction>
                        ) : null}
                      </div>
                    )}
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700 transition-all duration-200 hover:border-amber-300 hover:bg-amber-100 disabled:pointer-events-none disabled:opacity-40 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300 dark:hover:bg-amber-400/20"
                  >
                    Load more
                    <ChevronDown size={14} />
                  </button>
                )}
              </div>
            )} */}
          </AiSectionBody>
        </div>
      </div>

      {/* Stock-up dialog */}
      {selectedFestival && (
        <FestivalStockUpDialog
          key={selectedFestival.id}
          festival={selectedFestival}
          products={products}
          productsLoading={productsLoading}
          open={stockDialogOpen}
          onOpenChange={(open) => {
            if (!open) closeStockDialog();
          }}
        />
      )}

      {/* Offer creation dialog */}
      {selectedOffer && (
        <CreateFestivalOfferDialog
          key={selectedOffer.item.id}
          open={offerDialogOpen}
          onClose={closeFestivalOffer}
          item={selectedOffer.item}
          offerIdea={selectedOffer.offerIdea}
          date={date}
          promptVersion={promptVersion}
          products={products}
          productsLoading={productsLoading}
          pendingOfferId={
            pendingOfferIds[selectedOffer.item.id] ??
            savedActions[selectedOffer.item.id]?.offerId ??
            null
          }
          onOfferCreated={(offerId) =>
            handleOfferCreated(selectedOffer.item.id, offerId)
          }
          onCompleted={() => handleOfferCompleted(selectedOffer.item.id)}
        />
      )}
    </section>
  );
}
