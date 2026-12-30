"use client";

import { Children, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  WandSparkles,
  X,
  type LucideIcon,
} from "lucide-react";

import AiInsightsErrorState from "@/components/aiInsights/AiInsightsErrorState";
import RefreshConfirmModal from "@/components/aiInsights/RefreshConfirmModal";
import { CardInfo } from "@/components/dashboardComponents/chartCard";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAiProviderLabel } from "@/hooks/useAiKey";
import type { AiSectionState } from "@/hooks/useAiSection";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatNumber } from "@/utils/helper";
import {
  STAT_ROW_AI_INSIGHTS,
  STAT_ROW_ITEM_AI_INSIGHTS,
} from "../dashboardComponents/overviewDash/statRow";
import { cn } from "@/lib/utils";

/**
 * Pieces shared by every AI Insights section.
 *
 * Eight sections repeat the same header, card, dismiss button, tip box and
 * action button. Written once here so they cannot drift apart visually — one
 * section with a slightly different tip box reads as a different kind of
 * advice.
 */

/**
 * Money in the business's currency: "Rs 1,200", and "-Rs 40" for a loss.
 *
 * The sign goes before the symbol, as `formatCurrencySymbol` does elsewhere in
 * the app. "Rs -40" read as a price of minus forty.
 */
export function useMoney() {
  const { currency } = useCurrency();
  return (value: number) => {
    const text = `${currency.symbol} ${formatNumber(Math.abs(value), currency.locale)}`;
    return value < 0 && /[1-9]/.test(text) ? `-${text}` : text;
  };
}

/**
 * Stand-in for actions that are not wired up yet.
 *
 * Says so plainly rather than doing nothing: a button that silently ignores a
 * click reads as broken, and one that pretends to succeed would be worse.
 */
export function comingSoon(action: string) {
  toast(`${action} is coming soon.`, { icon: "✨" });
}

/**
 * Marks a section that still shows sample content instead of an AI answer.
 *
 * The connected sections and the sample ones look the same, and the sample
 * cards name items, customers and prices that read as real. Without a mark, a
 * merchant could act on advice about a customer they do not have. It goes
 * once a section is generated from the business's own data.
 */
export function SampleDataBadge() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* tabIndex so the explanation is reachable by keyboard, as on
            RangeBadge: a native `title` never shows for anyone tabbing. */}
        <span
          tabIndex={0}
          className="inline-flex shrink-0 cursor-help items-center gap-1 rounded-full border border-dashed border-[#dadce0] bg-[#f8f9fa] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#5f6368] outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-white/15 dark:text-[#a9b4c7] dark:bg-white/5"
        >
          <FlaskConical size={10} aria-hidden />
          Sample data
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} className="max-w-64">
        <p className="font-semibold">Not connected to AI yet</p>
        <p className="mt-1 leading-relaxed opacity-80">
          These cards are examples of what this section will show. They are not
          about your business, and its buttons are not wired up yet.
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * A section's header, built to ChartCard's: the same tile, the same title and
 * subtitle, the same ⓘ beside the title, the same row of controls on the
 * right. Sections and dashboard cards are read as the same kind of object, so
 * they are headed the same way.
 */
export function SectionHeader({
  icon: Icon,
  iconClassName,
  title,
  subtitle,
  info,
  actions,
  sample = false,
  align = "flex-row",
  actionWidth = "",
}: {
  icon: LucideIcon;
  /** Tile background and icon colour, e.g. "bg-red-50 text-red-600 dark:text-red-300 dark:bg-red-400/10". */
  iconClassName: string;
  title: string;
  subtitle: ReactNode;
  info?: { heading: string; body: ReactNode };
  actions?: ReactNode;
  sample?: boolean;
  align?: string;
  actionWidth?: string;
}) {
  return (
    <div
      className={`relative mb-4 flex ${align} items-center justify-between gap-3`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-current/15 shadow-sm ${iconClassName}`}
        >
          <Icon size={18} strokeWidth={1.9} />
        </div>

        <div className="min-w-0">
          <h3 className="flex min-w-0 items-center gap-1.5 text-[14px] font-medium tracking-[0.01em] text-[#27364e] sm:text-[15px] dark:text-[#e8edf7]">
            <span className="truncate">{title}</span>
            {info && (
              <CardInfo heading={info.heading} body={info.body} label={title} />
            )}
            {sample && <SampleDataBadge />}
          </h3>

          <p className="mt-1 line-clamp-2 text-[11px] leading-[1.45] tracking-wide text-slate-500 sm:text-xs dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      {actions && (
        <div className={`flex ${actionWidth} shrink-0 items-center gap-2`}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function GenerateMoreButton({
  label = "Generate More",
  icon: Icon = WandSparkles,
  textClassName,
  onClick,
  busy = false,
}: {
  label?: string;
  icon?: LucideIcon;
  /** The section's accent, e.g. "text-red-600 dark:text-red-300". */
  textClassName: string;
  onClick: () => void;
  /** A request is running: the icon spins and further clicks are ignored. */
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
      className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#dadce0] bg-white dark:bg-white/5 px-3 py-2 text-[11px] font-semibold tracking-wide transition-colors hover:bg-[#f8f9fa] disabled:cursor-wait disabled:opacity-70 ${textClassName} dark:hover:bg-white/5 dark:border-white/15`}
    >
      <Icon size={14} className={busy ? "animate-spin" : undefined} />
      <span className="hidden md:block"> {label}</span>
    </button>
  );
}

/** The × in a card's corner. Named for screen readers by what it removes. */
export function DismissButton({
  label,
  onClick,
  className = "absolute right-3 top-3",
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Dismiss ${label}`}
      className={`rounded-md p-1 text-[#9aa0a6] transition-colors hover:bg-[#f1f3f4] hover:text-[#5f6368] ${className} dark:hover:text-[#e8ecf4] dark:hover:bg-white/10 dark:text-[#9aa6bd]`}
    >
      <X size={14} />
    </button>
  );
}

/** Three across on wide screens, the grid every card section uses. */
export function CardGrid({ children }: { children: ReactNode }) {
  const cards = Children.toArray(children);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(1);

  // Responsive cards per page:
  // Mobile: 1 | Tablet: 2 | Large desktop: 3
  useEffect(() => {
    let currentPageSize = 1;

    const updatePageSize = () => {
      const width = window.innerWidth;

      const nextPageSize = width >= 1500 ? 3 : width >= 750 ? 2 : 1;

      if (nextPageSize !== currentPageSize) {
        currentPageSize = nextPageSize;
        setPageSize(nextPageSize);
        setPage(0);
      }
    };

    updatePageSize();
    window.addEventListener("resize", updatePageSize);

    return () => {
      window.removeEventListener("resize", updatePageSize);
    };
  }, []);

  const totalPages = Math.ceil(cards.length / pageSize);

  const pages = Array.from({ length: totalPages }, (_, index) =>
    cards.slice(index * pageSize, (index + 1) * pageSize),
  );

  const canGoPrevious = page > 0;
  const canGoNext = page < totalPages - 1;

  if (!cards.length) return null;

  return (
    <div className="space-y-4">
      {/* Carousel */}
      <div className="relative">
        <div className="overflow-hidden">
          <div
            className="
              flex items-stretch
              transition-transform duration-500
              ease-[cubic-bezier(0.22,1,0.36,1)]
              will-change-transform
            "
            style={{
              transform: `translateX(-${page * 100}%)`,
            }}
          >
            {pages.map((pageCards, pageIndex) => (
              <div key={pageIndex} className="w-full shrink-0">
                <div
                  className="grid h-full items-stretch gap-3"
                  style={{
                    gridTemplateColumns: `repeat(${pageSize}, minmax(0, 1fr))`,
                  }}
                >
                  {pageCards.map((card, cardIndex) => (
                    <div
                      key={pageIndex * pageSize + cardIndex}
                      className="min-w-0"
                    >
                      {card}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Floating previous button */}
        {totalPages > 1 && canGoPrevious && (
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            aria-label="Previous page"
            className="
  group absolute left-1 top-1/2 z-20 cursor-pointer
  flex h-10 w-10 -translate-y-1/2
  items-center justify-center rounded-full
  border border-transparent
  bg-transparent text-[#526078]/70
  shadow-none
  transition-all duration-200 ease-out

  hover:scale-110
  hover:border-[#244074]
  hover:bg-[#244074]
  hover:text-white
  hover:shadow-lg hover:shadow-[#244074]/20

  active:scale-95

  focus-visible:outline-none
  focus-visible:ring-2
  focus-visible:ring-[#244074]/50
  focus-visible:ring-offset-2

  dark:border-white/10
  dark:bg-[#263246]/20
  dark:text-[#c4cede]
  dark:shadow-sm
  dark:hover:border-[#42649e]
  dark:hover:bg-[#244074]
  dark:hover:text-white
  dark:hover:shadow-lg dark:hover:shadow-[#244074]/30

  motion-safe:animate-[carouselHint_2.5s_ease-in-out_infinite]
"
          >
            <ChevronLeft
              size={16}
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
            />
          </button>
        )}

        {/* Floating next button */}
        {totalPages > 1 && canGoNext && (
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(totalPages - 1, current + 1))
            }
            aria-label="Next page"
            className="
  group absolute right-1 top-1/2 z-20 cursor-pointer
  flex h-10 w-10 -translate-y-1/2
  items-center justify-center rounded-full
  border border-transparent
  bg-transparent text-[#526078]/70
  shadow-none
  transition-all duration-200 ease-out

  hover:scale-110
  hover:border-[#244074]
  hover:bg-[#244074]
  hover:text-white
  hover:shadow-lg hover:shadow-[#244074]/20

  active:scale-95

  focus-visible:outline-none
  focus-visible:ring-2
  focus-visible:ring-[#244074]/50
  focus-visible:ring-offset-2

  dark:border-white/10
  dark:bg-[#263246]/20
  dark:text-[#c4cede]
  dark:shadow-sm
  dark:hover:border-[#42649e]
  dark:hover:bg-[#244074]
  dark:hover:text-white
  dark:hover:shadow-lg dark:hover:shadow-[#244074]/30

  motion-safe:animate-[carouselHint_2.5s_ease-in-out_infinite]
"
          >
            <ChevronRight
              size={16}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </button>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
          <span className="text-[10px] font-medium tabular-nums text-[#8994a3] dark:text-[#9ba9bc]">
            {page + 1} / {totalPages}
          </span>

          <div className="flex items-center gap-1.5">
            {pages.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setPage(index)}
                aria-label={`Go to page ${index + 1}`}
                aria-current={page === index ? "page" : undefined}
                className={`
                  h-1.5 rounded-full transition-all duration-300
                  ${
                    page === index
                      ? "w-5 bg-[#244074] dark:bg-blue-400"
                      : "w-1.5 bg-[#d5dbe4] hover:bg-[#aab4c3] dark:bg-white/20 dark:hover:bg-white/40"
                  }
                `}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SingleCardGrid({ children }: { children: ReactNode }) {
  const cards = Children.toArray(children);
  const [page, setPage] = useState(0);

  const totalPages = cards.length;

  const canGoPrevious = page > 0;
  const canGoNext = page < totalPages - 1;

  if (!cards.length) return null;

  return (
    <div className="space-y-4">
      {/* Carousel */}
      <div className="relative">
        <div className="overflow-hidden">
          <div
            className="
              flex items-stretch
              transition-transform duration-500
              ease-[cubic-bezier(0.22,1,0.36,1)]
              will-change-transform
            "
            style={{
              transform: `translateX(-${page * 100}%)`,
            }}
          >
            {cards.map((card, index) => (
              <div key={index} className="w-full shrink-0">
                <div className="min-w-0">{card}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Floating previous button */}
        {totalPages > 1 && canGoPrevious && (
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            aria-label="Previous page"
            className="
              group absolute left-1 top-1/2 z-20
              flex h-10 w-10 -translate-y-1/2
              cursor-pointer items-center justify-center rounded-full
              border border-transparent bg-transparent
              text-[#526078]/70 shadow-none
              transition-all duration-200 ease-out
              hover:scale-110 hover:border-[#244074]
              hover:bg-[#244074] hover:text-white
              hover:shadow-lg hover:shadow-[#244074]/20
              active:scale-95
              focus-visible:outline-none focus-visible:ring-2
              focus-visible:ring-[#244074]/50 focus-visible:ring-offset-2
              dark:border-white/10 dark:bg-[#263246]/20
              dark:text-[#c4cede] dark:shadow-sm
              dark:hover:border-[#42649e] dark:hover:bg-[#244074]
              dark:hover:text-white dark:hover:shadow-lg
              dark:hover:shadow-[#244074]/30
              motion-safe:animate-[carouselHint_2.5s_ease-in-out_infinite]
            "
          >
            <ChevronLeft
              size={16}
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
            />
          </button>
        )}

        {/* Floating next button */}
        {totalPages > 1 && canGoNext && (
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(totalPages - 1, current + 1))
            }
            aria-label="Next page"
            className="
              group absolute right-1 top-1/2 z-20
              flex h-10 w-10 -translate-y-1/2
              cursor-pointer items-center justify-center rounded-full
              border border-transparent bg-transparent
              text-[#526078]/70 shadow-none
              transition-all duration-200 ease-out
              hover:scale-110 hover:border-[#244074]
              hover:bg-[#244074] hover:text-white
              hover:shadow-lg hover:shadow-[#244074]/20
              active:scale-95
              focus-visible:outline-none focus-visible:ring-2
              focus-visible:ring-[#244074]/50 focus-visible:ring-offset-2
              dark:border-white/10 dark:bg-[#263246]/20
              dark:text-[#c4cede] dark:shadow-sm
              dark:hover:border-[#42649e] dark:hover:bg-[#244074]
              dark:hover:text-white dark:hover:shadow-lg
              dark:hover:shadow-[#244074]/30
              motion-safe:animate-[carouselHint_2.5s_ease-in-out_infinite]
            "
          >
            <ChevronRight
              size={16}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </button>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
          <span className="text-[10px] font-medium tabular-nums text-[#8994a3] dark:text-[#9ba9bc]">
            {page + 1} / {totalPages}
          </span>

          <div className="flex items-center gap-1.5">
            {cards.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setPage(index)}
                aria-label={`Go to page ${index + 1}`}
                aria-current={page === index ? "page" : undefined}
                className={`
                  h-1.5 rounded-full transition-all duration-300
                  ${
                    page === index
                      ? "w-5 bg-[#244074] dark:bg-blue-400"
                      : "w-1.5 bg-[#d5dbe4] hover:bg-[#aab4c3] dark:bg-white/20 dark:hover:bg-white/40"
                  }
                `}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Shown when every card in a section has been dismissed. */
export function EmptySection({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-[#e5e7eb] bg-[#fafafa] px-5 py-10 text-center dark:border-white/10 dark:bg-[#171c26] sm:px-8 sm:py-12">
      <div className="mx-auto flex max-w-md flex-col items-center">
        {/* Icon */}
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f0f1f3] dark:bg-white/10">
          <Sparkles
            size={24}
            className="text-gray-500 dark:text-[#9aa6bd]"
            aria-hidden
          />
        </div>

        {/* Heading */}
        <h3 className="text-sm font-semibold text-[#374151] dark:text-[#e5e7eb]">
          Nothing to show just yet
        </h3>

        {/* Description */}
        <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-[#737b89] dark:text-[#9ca6b5]">
          {message}
        </p>

        {/* Status */}
        <div className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#f0f1f3] px-3 py-2 dark:bg-white/[0.05]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span className="text-[10px] font-medium tracking-wide text-[#737b89] dark:text-[#a1a8b5]">
            ALL CAUGHT UP
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Sections generated by AI ──────────────────────────────────────────────

/**
 * "Generate more": a further batch of cards, added after the ones shown.
 * Only for sections whose hook was given `describe`, and only while the AI
 * still has new ones to give.
 */
export function SectionMoreButton<T>({
  state,
  textClassName,
}: {
  state: AiSectionState<T>;
  textClassName: string;
}) {
  if (!state.canGenerateMore) return null;

  return (
    <span title="Adds new cards to the ones shown. Uses one request on your AI key.">
      <GenerateMoreButton
        label={state.isGeneratingMore ? "Generating…" : "Generate more"}
        textClassName={textClassName}
        onClick={state.generateMore}
        busy={state.isGeneratingMore}
      />
    </span>
  );
}

/**
 * The Refresh button, once there is an answer worth replacing.
 *
 * Confirmed before it fires, because this is the one control on the page that
 * spends from the hourly allowance on the merchant's own key — everything else
 * is served from the day's saved answer for nothing. The modal says what is
 * left, when the next request frees up, and which provider and model will
 * answer, so the decision is made with those in view rather than after the fact.
 */
export function SectionRefreshButton<T>({
  state,
  textClassName,
}: {
  state: AiSectionState<T>;
  textClassName: string;
}) {
  const [confirming, setConfirming] = useState(false);

  // Nothing to refresh until something has loaded, and nothing to analyse
  // when there is no data — a new answer would cost a call to say so again.
  if (!state.data || state.data.reason) return null;

  return (
    <>
      <GenerateMoreButton
        label={state.isRefreshing ? "Refreshing…" : "Refresh"}
        icon={RefreshCw}
        textClassName={textClassName}
        onClick={() => setConfirming(true)}
        busy={state.isRefreshing}
      />

      {/* Mounted only while asking. The modal reads the quota and the key
          status, and this button renders on all eight sections — left mounted,
          that would be eight readers of a `staleTime: 0` query refetching on
          every window focus, each a round trip through the proxy to the POS. */}
      {confirming && (
        <RefreshConfirmModal
          open
          onClose={() => setConfirming(false)}
          busy={state.isRefreshing}
          onConfirm={() => {
            setConfirming(false);
            state.refresh();
          }}
        />
      )}
    </>
  );
}

/** "10:42 AM", or "Sep 16, 10:42 AM" when it was not today. */
/**
 * Why there is no fresh answer, in a merchant's words.
 *
 * Each of these is a real difference: a model that answered nothing may work
 * on the next try, while a spent hourly limit needs waiting, and both are
 * worth telling apart from "something went wrong".
 */
function staleWhy(reason?: string): string {
  switch (reason) {
    case "INSIGHTS_RATE_LIMIT":
    case "AI_RATE_LIMIT":
      return "AI requests for this hour are used up.";
    case "AI_QUOTA_EXCEEDED":
      return "Your key's usage limit is reached.";
    case "AI_EMPTY_RESPONSE":
      return "The model in use answered nothing.";
    case "AI_TRUNCATED":
      return "The model in use was cut off before finishing.";
    case "AI_MALFORMED_RESPONSE":
      return "The model in use answered in a format we couldn't read.";
    default:
      return "A fresh answer couldn't be generated.";
  }
}

function updatedLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === new Date().toDateString();
  return date.toLocaleString("en-US", {
    ...(sameDay ? {} : { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Everything around a generated section's content: loading, failure, the two
 * "nothing to show" cases, and the caption saying where the answer came from.
 *
 * `children` renders only when there are items on screen. `visibleCount` is
 * what is left after dismissals and filters, so an emptied section says so
 * instead of showing a blank space.
 */
export function AiSectionBody<T>({
  state,
  visibleCount,
  layout,
  noSalesMessage,
  nothingFlaggedMessage = "Nothing to flag right now.",
  emptyMessage,
  children,
}: {
  state: AiSectionState<T>;
  visibleCount: number;
  layout: "list" | "cards";
  noSalesMessage: string;
  nothingFlaggedMessage?: string;
  emptyMessage: string;
  children: ReactNode;
}) {
  const { data } = state;
  const providerLabel = useAiProviderLabel();

  if (state.isLoading) {
    return layout === "list" ? (
      <ul className="flex flex-col gap-2.5" aria-label="Loading">
        {[0, 1, 2].map((i) => (
          <li
            key={i}
            className="h-12 animate-pulse rounded-xl border border-slate-200/80 bg-slate-100 dark:border-[#293750] dark:bg-[#182338]"
          />
        ))}
      </ul>
    ) : (
      <div
        // className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        className={STAT_ROW_AI_INSIGHTS}
        aria-label="Loading"
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-64 animate-pulse rounded-2xl border border-slate-200/80 bg-slate-100 dark:border-[#293750] dark:bg-[#182338]"
          />
        ))}
      </div>
    );
  }

  if (state.isError) {
    return <AiInsightsErrorState error={state.error} onRetry={state.retry} />;
  }

  if (data?.reason === "NO_SALES") {
    return <EmptySection message={noSalesMessage} />;
  }

  if (data?.reason === "NOTHING_FLAGGED") {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-5 dark:border-emerald-500/20 dark:from-emerald-950/30 dark:via-[#111d2d] dark:to-teal-950/20 sm:p-6">
        {/* Decorative background accent */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-emerald-200/30 blur-3xl dark:bg-emerald-500/10"
        />

        <div className="relative flex items-start gap-4">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <ShieldCheck className="h-6 w-6" />

            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white dark:border-[#111d2d]">
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            </span>
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight text-emerald-950 dark:text-emerald-100">
                Looking good!
              </h3>

              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-100/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                All clear
              </span>
            </div>

            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-emerald-900/75 dark:text-emerald-100/75">
              {nothingFlaggedMessage}
            </p>

            <div className="mt-4 flex items-center gap-2 border-t border-emerald-200/70 pt-3 dark:border-emerald-500/15">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-[11px] font-medium text-emerald-800/75 dark:text-emerald-200/70">
                Keep up the good work. We&rsquo;ll keep an eye on things.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (visibleCount === 0) {
    return <EmptySection message={emptyMessage} />;
  }

  return (
    <>
      <div
        className={`transition-opacity duration-300 ${
          state.isRefreshing ? "opacity-50" : "opacity-100"
        }`}
      >
        {children}
      </div>

      {data?.generatedAt &&
        (data.stale ? (
          <div className="mt-3 flex items-start justify-end gap-2 text-right">
            <TriangleAlert
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden
            />
            <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
              {staleWhy(data.staleReason)} Showing the last answer
              {data.model ? (
                <>
                  {" from "}
                  <span className="font-mono font-medium">{data.model}</span>
                </>
              ) : null}
              , written {updatedLabel(data.generatedAt)}.
            </p>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Generated by</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {providerLabel ?? "AI"}
            </span>

            {data.model && (
              <>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  {data.model}
                </span>
              </>
            )}

            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Generated on {updatedLabel(data.generatedAt)}</span>
          </div>
        ))}
    </>
  );
}

// ── The insight card ──────────────────────────────────────────────────────
//
// One layout for every card on the page, top to bottom:
//   a thin accent strip · a header (tile, small label, title) · a strip of
//   figures · the body · a recommendation · an action.
// Each section only decides what goes in each slot, so a price change, a slow
// item and a festival read as the same kind of object.

/**
 * A card's accent, used three times: the strip across the top, the tile
 * behind its icon and its small label. Written out whole, for Tailwind.
 */
export const ACCENTS = {
  emerald: {
    bar: "bg-emerald-500",
    bg: "bg-emerald-50 dark:bg-emerald-400/10",
    bgIcon: "bg-emerald-200 dark:bg-emerald-400/25",
    tile: "bg-emerald-50 text-emerald-600 dark:text-emerald-300 dark:bg-emerald-400/10",
    text: "text-emerald-700 dark:text-emerald-300",
    gradient:
      "bg-gradient-to-b from-emerald-500/[0.10] via-emerald-500/[0.035] to-transparent dark:from-emerald-400/[0.13] dark:via-emerald-400/[0.045] dark:to-transparent",
  },
  blue: {
    bar: "bg-blue-500",
    bg: "bg-blue-50 dark:bg-blue-400/10",
    bgIcon: "bg-blue-200 dark:bg-blue-400/25",
    tile: "bg-blue-50 text-blue-600 dark:text-blue-300 dark:bg-blue-400/10",
    text: "text-blue-700 dark:text-blue-300",
    gradient:
      "bg-gradient-to-b from-blue-500/[0.10] via-blue-500/[0.035] to-transparent dark:from-blue-400/[0.13] dark:via-blue-400/[0.045] dark:to-transparent",
  },
  red: {
    bar: "bg-red-500",
    bg: "bg-red-50 dark:bg-red-400/10",
    bgIcon: "bg-red-200 dark:bg-red-400/25",
    tile: "bg-red-50 text-red-600 dark:text-red-300 dark:bg-red-400/10",
    text: "text-red-600 dark:text-red-300",
    gradient:
      "bg-gradient-to-b from-red-500/[0.10] via-red-500/[0.035] to-transparent dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
  },
  rose: {
    bar: "bg-rose-400",
    bg: "bg-rose-50 dark:bg-rose-400/10",
    bgIcon: "bg-rose-200 dark:bg-rose-400/25",
    tile: "bg-rose-50 text-rose-600 dark:text-rose-300 dark:bg-rose-400/10",
    text: "text-rose-600 dark:text-rose-300",
    gradient:
      "bg-gradient-to-b from-rose-500/[0.10] via-rose-500/[0.035] to-transparent dark:from-rose-400/[0.13] dark:via-rose-400/[0.045] dark:to-transparent",
  },
  amber: {
    bar: "bg-amber-400",
    bg: "bg-amber-50 dark:bg-amber-400/10",
    bgIcon: "bg-amber-200 dark:bg-amber-400/25",
    tile: "bg-amber-50 text-amber-600 dark:text-amber-300 dark:bg-amber-400/10",
    text: "text-amber-700 dark:text-amber-300",
    gradient:
      "bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.035] to-transparent dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
  },
  orange: {
    bar: "bg-orange-400",
    bg: "bg-orange-50 dark:bg-orange-400/10",
    bgIcon: "bg-orange-200 dark:bg-orange-400/25",
    tile: "bg-orange-50 text-orange-600 dark:text-orange-300 dark:bg-orange-400/10",
    text: "text-orange-700 dark:text-orange-300",
    gradient:
      "bg-gradient-to-b from-orange-500/[0.10] via-orange-500/[0.035] to-transparent dark:from-orange-400/[0.13] dark:via-orange-400/[0.045] dark:to-transparent",
  },
  pink: {
    bar: "bg-pink-500",
    bg: "bg-pink-50 dark:bg-pink-400/10",
    bgIcon: "bg-pink-200 dark:bg-pink-400/25",
    tile: "bg-pink-50 text-pink-600 dark:text-pink-300 dark:bg-pink-400/10",
    text: "text-pink-600 dark:text-pink-300",
    gradient:
      "bg-gradient-to-b from-pink-500/[0.10] via-pink-500/[0.035] to-transparent dark:from-pink-400/[0.13] dark:via-pink-400/[0.045] dark:to-transparent",
  },
  slate: {
    bar: "bg-slate-300 dark:bg-white/20",
    bg: "bg-slate-50 dark:bg-white/5",
    bgIcon: "bg-slate-200 dark:bg-white/15",
    tile: "bg-slate-100 text-slate-500 dark:text-[#9aa6bd] dark:bg-white/10",
    text: "text-slate-500 dark:text-[#9aa6bd]",
    gradient:
      "bg-gradient-to-b from-slate-400/[0.09] via-slate-400/[0.03] to-transparent dark:from-slate-300/[0.08] dark:via-slate-300/[0.025] dark:to-transparent",
  },
} as const;
export type AccentName = keyof typeof ACCENTS;

/** A square in the card's accent, holding an emoji or an icon. */
export function LeadTile({
  accent,
  children,
}: {
  accent: AccentName;
  children: ReactNode;
}) {
  return (
    <span
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[25px] leading-none ${ACCENTS[accent].bgIcon}`}
      aria-hidden
    >
      {children}
    </span>
  );
}

/** The quieter part of a card's label: " · since Aug 7". */
export function LabelNote({ children }: { children: ReactNode }) {
  return (
    <span className="font-medium normal-case tracking-normal text-[#9aa0a6] dark:text-[#9aa6bd]">
      · {children}
    </span>
  );
}

/**
 * "▼ 93%" beside a figure. Coloured only where up or down has a meaning; a
 * price moving is neither good nor bad in itself, so it can be `neutral`.
 */
export function Delta({
  pct,
  neutral = false,
}: {
  pct: number | null;
  neutral?: boolean;
}) {
  if (pct === null || pct === 0) return null;
  const up = pct > 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  const tone = neutral
    ? "bg-[#f1f3f4] text-[#5f6368] dark:text-[#a9b4c7] dark:bg-white/10"
    : up
      ? "bg-emerald-50 text-emerald-700 dark:text-emerald-300 dark:bg-emerald-400/10"
      : "bg-red-50 text-red-600 dark:text-red-300 dark:bg-red-400/10";
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded px-1 py-px text-[10px] font-semibold tabular-nums ${tone}`}
    >
      <Arrow size={10} aria-hidden />
      {Math.abs(pct)}%
    </span>
  );
}

export interface Metric {
  label: string;
  value: ReactNode;
  /** Colour of the value, when it carries meaning (a loss in red). */
  valueClassName?: string;
  /** The comparison under it: "was Rs 55", "of units sold". */
  note?: ReactNode;
  delta?: { pct: number | null; neutral?: boolean };
}

/**
 * A card's figures as one strip across it, divided into columns.
 *
 * Each column reads top to bottom — what it is, where it is now, where it
 * was — so a before-and-after sits in one place.
 */
export function MetricStrip({ metrics }: { metrics: Metric[] }) {
  const cols = metrics.length >= 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <dl
      className={`grid ${cols} divide-x divide-[#e8eaed] border-y border-[#e8eaed] bg-[#f8f9fa] dark:border-white/10 dark:divide-white/10 dark:bg-white/5`}
    >
      {metrics.slice(0, 3).map((m) => (
        <div key={m.label} className="min-w-0 px-4 py-3">
          <dt className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#9aa0a6] dark:text-[#9aa6bd]">
            {m.label}
          </dt>
          <dd
            className={`mt-1 text-[15px] font-semibold leading-tight tabular-nums ${m.valueClassName ?? "text-[#3c4043] dark:text-[#e8ecf4]"}`}
          >
            {m.value}
          </dd>
          {(m.note || m.delta) && (
            <dd className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
              {m.note && <span className="tabular-nums">{m.note}</span>}
              {m.delta && <Delta {...m.delta} />}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/**
 * What the AI recommends, as the card's conclusion.
 *
 * Blue, and the same on every card, so "this is what to do" is recognisable
 * across sections. `details` is a row under the advice for the figure it
 * suggests — a price, a discount.
 */
export function Recommendation({
  title = "Recommendation",
  children,
  details,
}: {
  title?: string;
  children: ReactNode;
  details?: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-blue-100 bg-blue-50/40 dark:border-blue-400/20 dark:bg-blue-400/10">
      <div className="px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
          <Sparkles size={11} aria-hidden />
          {title}
        </p>
        <div className="mt-1.5 text-[13px] leading-relaxed text-[#3c4043] dark:text-[#e8ecf4]">
          {children}
        </div>
      </div>
      {details && (
        <div className="flex flex-col gap-2 border-t border-blue-100 bg-white/70 dark:bg-white/5 px-3.5 py-3 dark:border-blue-400/20">
          {details}
        </div>
      )}
    </div>
  );
}

/**
 * Several pieces of advice inside one Recommendation, best first.
 *
 * Numbered rather than bulleted: these are alternatives ranked by what to
 * try first, and a bullet would read as "do all of these". A single tip is
 * rendered as a plain sentence, so a card with one answer looks no different
 * from how it did when one was all a card could hold.
 */
export function TipList({ tips }: { tips: string[] }) {
  if (tips.length === 0) return null;
  if (tips.length === 1) return <>{tips[0]}</>;

  return (
    <ol className="flex flex-col gap-2">
      {tips.map((tip, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-px text-[11px] font-semibold tabular-nums text-blue-700 dark:text-blue-300">
            {i + 1}
          </span>
          <span>{tip}</span>
        </li>
      ))}
    </ol>
  );
}

/** A small uppercase label over a group of tags inside a card body. */
export function BodyLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#9aa0a6] dark:text-[#9aa6bd]">
      {children}
    </p>
  );
}

/** Items as small bordered tags: "Pizza · Rs 400", "Coke". */
export function TagList({
  tags,
}: {
  tags: { key: string; content: ReactNode }[];
}) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {tags.map((t) => (
        <li
          key={t.key}
          className="rounded-md border border-[#dadce0] bg-white dark:bg-white/5 px-2 py-1 text-[11px] text-[#3c4043] dark:border-white/15 dark:text-[#e8ecf4]"
        >
          {t.content}
        </li>
      ))}
    </ul>
  );
}

/**
 * The card's one action, full width at the bottom. Solid when there is
 * something to do, outlined when it only leads somewhere to look.
 */
export function CardAction({
  href,
  onClick,
  primary = true,
  external = false,
  compactOnMobile = false,
  icon: Icon = Sparkles,
  children,
}: {
  href?: string;
  onClick?: () => void;
  primary?: boolean;
  external?: boolean;
  compactOnMobile?: boolean;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const className = primary
    ? `
        group/button flex w-full items-center
        justify-between gap-3 rounded-xl
        bg-[#244074] px-4 py-3 cursor-pointer
        text-[12px] font-semibold text-white
        transition-all duration-200
        hover:bg-[#1b3158]
        active:scale-[0.99]
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-[#244074]/40
        focus-visible:ring-offset-2
        disabled:cursor-not-allowed
        disabled:opacity-50
        dark:bg-[#244074]
        dark:hover:bg-[#2e5087]
      `
    : `
        group/button flex w-full items-center
        justify-between gap-3 rounded-xl
        border border-[#dadce0]
        bg-white px-4 py-3 cursor-pointer
        text-[12px] font-semibold text-[#3c4043]
        transition-all duration-200
        hover:bg-[#f8f9fa]
        active:scale-[0.99]
        dark:border-white/15
        dark:bg-white/[0.035]
        dark:text-[#e8ecf4]
        dark:hover:bg-white/[0.07]
      `;

  const content = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <Icon size={15} className={`shrink-0 `} aria-hidden />
        <span
          className={`truncate text-left ${
            compactOnMobile ? "hidden sm:block" : ""
          }`}
        >
          {children}
        </span>
      </span>

      <ArrowUpRight
        size={16}
        aria-hidden
        className={`shrink-0 transition-transform duration-200 group-hover/button:-translate-y-0.5 group-hover/button:translate-x-0.5 ${
          compactOnMobile ? "hidden sm:block" : ""
        }`}
      />
    </>
  );

  if (href && external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </a>
    );
  }

  return href ? (
    <Link href={href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}
export function InsightCard({
  accent,
  lead,
  label,
  title,
  onDismiss,
  dismissLabel,
  corner,
  metrics,
  children,
  footer,
  dismissible = true,
}: {
  accent: AccentName;
  lead: ReactNode;
  label: ReactNode;
  title: ReactNode;
  onDismiss: () => void;
  dismissLabel: string;
  corner?: ReactNode;
  metrics?: Metric[];
  children: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
}) {
  const a = ACCENTS[accent];

  return (
    <article
      className={cn(
        `
          overflow-hidden rounded-2xl
          border border-gray-200/80
          bg-white dark:border-white/[0.08] dark:bg-[#1b2432]
          transition-colors duration-200
          hover:border-gray-300 dark:hover:border-white/[0.14]
        `,
        a.gradient,
        STAT_ROW_ITEM_AI_INSIGHTS,
      )}
    >
      <div className="flex h-full flex-col gap-4 p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start gap-3">
          {lead}

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <p
                className={`
                  flex flex-wrap items-center gap-1.5
                  text-[10px] font-bold uppercase tracking-[0.08em]
                  ${a.text}
                `}
              >
                {label}
              </p>
            </div>

            <h3
              className="
                text-[16px] font-bold leading-snug
                tracking-[-0.35px] text-[#202938]
                dark:text-[#edf2fa]
              "
            >
              {title}
            </h3>
          </div>

          {/* Corner content and dismiss */}
          {(corner || dismissible) && (
            <div className="flex shrink-0 items-center gap-1">
              {corner}

              {dismissible && (
                <DismissButton
                  label={dismissLabel}
                  onClick={onDismiss}
                  className="
                    flex h-8 w-8 shrink-0 items-center justify-center
                    rounded-lg text-[#9aa3b1] transition-colors
                    hover:bg-red-50 hover:text-red-500
                    dark:text-[#9ba9bc]
                    dark:hover:bg-red-400/10 dark:hover:text-red-300
                  "
                />
              )}
            </div>
          )}
        </div>

        {/* Metrics */}
        {metrics && metrics.length > 0 && <MetricStrip metrics={metrics} />}

        {/* Main content */}
        <div className="flex flex-1 flex-col gap-4">{children}</div>

        {/* Footer / Action */}
        {footer && (
          <div className="border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
            {footer}
          </div>
        )}
      </div>
    </article>
  );
}
