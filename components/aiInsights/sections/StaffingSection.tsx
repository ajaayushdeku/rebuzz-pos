"use client";

import { useState } from "react";

import {
  Award,
  ChevronDown,
  ChevronUp,
  Coffee,
  Gauge,
  Lightbulb,
  Sparkles,
  Target,
  TrendingDown,
  UserRoundCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import type { AiSectionState } from "@/hooks/useAiSection";
import { hourLabel } from "@/lib/ai-insights/sections/hourPlaybook";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";

import {
  STAFFING_WINDOW_DAYS,
  type StaffingInsight,
  type StaffingKind,
} from "@/lib/ai-insights/sections/staffing";

import {
  AiSectionBody,
  CardAction,
  CardGrid,
  SectionHeader,
  SectionRefreshButton,
  useMoney,
  type Metric,
} from "../parts";

/** Card labels and icons for each staffing insight. */
const KIND: Record<StaffingKind, { label: string; icon: LucideIcon }> = {
  "stretched-hour": {
    label: "Stretched at the till",
    icon: Gauge,
  },
  "spare-hour": {
    label: "Spare hands",
    icon: Coffee,
  },
  "key-person": {
    label: "Relied on",
    icon: UserRoundCheck,
  },
  "top-performer": {
    label: "Top order-taker",
    icon: Award,
  },
  "low-spend": {
    label: "Smaller orders",
    icon: TrendingDown,
  },
};

/** Visual styling for each staffing insight type. */
const STAFFING_STYLE: Record<
  StaffingKind,
  {
    gradient: string;
    tile: string;
    badge: string;
  }
> = {
  "stretched-hour": {
    gradient: [
      "bg-gradient-to-b from-red-500/[0.11] via-red-500/[0.035] to-transparent",
      "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-red-200/80 text-red-700 dark:bg-red-400/10 dark:text-red-300",
    badge:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300",
  },

  "spare-hour": {
    gradient: [
      "bg-gradient-to-b from-amber-500/[0.11] via-amber-500/[0.035] to-transparent",
      "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-amber-200/80 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },

  "key-person": {
    gradient: [
      "bg-gradient-to-b from-orange-500/[0.11] via-orange-500/[0.035] to-transparent",
      "dark:from-orange-400/[0.13] dark:via-orange-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-orange-200/80 text-orange-700 dark:bg-orange-400/10 dark:text-orange-300",
    badge:
      "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-400/20 dark:bg-orange-400/10 dark:text-orange-300",
  },

  "top-performer": {
    gradient: [
      "bg-gradient-to-b from-emerald-500/[0.11] via-emerald-500/[0.035] to-transparent",
      "dark:from-emerald-400/[0.13] dark:via-emerald-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-emerald-200/80 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
  },

  "low-spend": {
    gradient: [
      "bg-gradient-to-b from-blue-500/[0.11] via-blue-500/[0.035] to-transparent",
      "dark:from-blue-400/[0.13] dark:via-blue-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-blue-100/80 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300",
    badge:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  },
};

/** The figures for each kind of card, all worked out by the app. */
function useMetrics(item: StaffingInsight): Metric[] {
  const money = useMoney();
  const h = item.hour;
  const p = item.person;

  if (h) {
    return [
      {
        label: "Orders / day",
        value: String(h.ordersPerDay),
        note: `up to ${h.busiestDay} in one day`,
      },
      {
        label: "At the till",
        value: `${h.staffTaking} ${h.staffTaking === 1 ? "person" : "people"}`,
        note: h.mainTakerName
          ? `mostly ${h.mainTakerName.split(" ")[0]}`
          : undefined,
      },
      {
        label: "Per person",
        value: String(h.ordersPerPerson),
        valueClassName:
          item.kind === "stretched-hour"
            ? "text-red-600 dark:text-red-300"
            : undefined,
        note: "orders",
      },
    ];
  }

  if (p) {
    const typical = p.typicalOrder === null ? "—" : money(p.typicalOrder);

    return [
      {
        label: "Orders",
        value: String(p.orders),
        note: `${p.sharePct}% of all`,
      },
      {
        label: "Per order",
        value: typical,
        valueClassName:
          item.kind === "low-spend"
            ? "text-blue-700 dark:text-blue-300"
            : undefined,
        note:
          item.teamTypicalOrder !== null
            ? `team ${money(item.teamTypicalOrder)}`
            : undefined,
      },
      {
        label: "Busiest hour",
        value: p.busiestHour === null ? "—" : hourLabel(p.busiestHour),
        note: `${p.ordersPerActiveHour} orders an hour`,
      },
    ];
  }

  return [];
}

function StaffingCard({
  item,
  onDismiss,
}: {
  item: StaffingInsight;
  onDismiss: (id: string) => void;
}) {
  const kind = KIND[item.kind];
  const style = STAFFING_STYLE[item.kind];

  const metrics = useMetrics(item);
  const person = item.person;

  const subject = item.hour ? item.hour.label : (person?.name ?? "");

  const KindIcon = kind.icon;

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white dark:border-white/[0.08] dark:bg-[#1b2432] ${style.gradient}`}
    >
      <div className="relative flex flex-1 flex-col gap-4 p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start gap-3">
          {/* Hour or employee tile */}
          {item.hour ? (
            <div
              className={`flex h-12 min-w-[48px] shrink-0 items-center justify-center rounded-2xl px-2.5 ${style.tile}`}
            >
              <span className="text-[13px] font-extrabold tabular-nums">
                {item.hour.label}
              </span>
            </div>
          ) : (
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${style.tile}`}
            >
              <span className="text-[20px] font-bold">
                {(person?.name ?? "?").charAt(0).toUpperCase()}
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}
              >
                <KindIcon size={11} aria-hidden />
                {kind.label}
              </span>

              {person && (
                <span className="inline-flex max-w-full items-center rounded-full border border-[#e7eaf0] bg-white/60 px-2 py-1 text-[10px] font-medium text-[#788497] dark:border-white/[0.08] dark:bg-white/[0.035] dark:text-[#aab6c8]">
                  <span className="truncate">{person.name}</span>
                </span>
              )}
            </div>

            <h3 className="text-[14px] font-bold leading-snug text-[#263247] dark:text-[#e5ebf4]">
              {item.title}
            </h3>
          </div>

          {/* Dismiss */}
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label={`Dismiss ${subject} ${item.title}`}
            title="Dismiss insight"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9aa3b1] transition-colors hover:bg-red-50 hover:text-red-500 dark:text-[#8997aa] dark:hover:bg-red-400/10 dark:hover:text-red-300"
          >
            <X size={15} />
          </button>
        </div>

        {/* Performance metrics */}
        {metrics.length > 0 && (
          <div
            className="grid divide-x divide-[#e9edf2] rounded-xl border border-[#e9edf2] bg-white/35 py-3 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-white/[0.025]"
            style={{
              gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))`,
            }}
          >
            {metrics.map((metric, index) => (
              <div key={index} className="min-w-0 px-2 text-center">
                <p className="text-[9px] font-semibold uppercase tracking-wide text-[#929baa] dark:text-[#8997ac]">
                  {metric.label}
                </p>

                <p
                  className={`mt-1 truncate text-[14px] font-extrabold tabular-nums text-[#344156] dark:text-[#e0e7f1] ${metric.valueClassName ?? ""}`}
                >
                  {metric.value}
                </p>

                {metric.note && (
                  <p className="mt-0.5 truncate text-[9px] text-[#929baa] dark:text-[#8997ac]">
                    {metric.note}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* What's happening */}
        <div className="rounded-xl border border-[#e9edf2] bg-white/35 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[#8994a3] dark:text-[#9ba9bc] dark:bg-gray-400/10 ">
              <Users size={13} className="shrink-0 " />
            </span>

            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
              What&rsquo;s happening
            </span>
          </div>

          <p className="text-[12px] leading-[1.7] text-[#687487] dark:text-[#b0bdcf]">
            {item.description}
          </p>
        </div>

        {/* Recommended approach */}
        <div className="mt-auto rounded-xl border border-violet-200/70 bg-violet-50/35 p-3.5 dark:border-violet-400/[0.12] dark:bg-violet-400/[0.035]">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300">
              <Lightbulb size={14} />
            </span>

            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-violet-800 dark:text-violet-300">
              What you can consider
            </span>
          </div>

          <p className="text-[12px] leading-[1.7] text-[#596779] dark:text-[#c0cada]">
            {item.tip}
          </p>
        </div>
      </div>

      {/* Footer navigation */}
      <div className="relative border-t border-[#e9edf2] p-4 dark:border-white/[0.07] sm:px-5 sm:py-4">
        <CardAction
          href={
            person?.onStaffList
              ? `/records/employee/${person.id}`
              : "/dashboard/employee"
          }
          primary={false}
          icon={Target}
        >
          {person?.onStaffList
            ? "View staff details"
            : "View staff performance"}
        </CardAction>
      </div>
    </article>
  );
}

export default function StaffingSection({
  items,
  state,
  onDismiss,
  explanation,
  recommendations = [],
  resultType,
}: {
  /** The cards still on the page, after dismissals. */
  items: StaffingInsight[];
  state: AiSectionState<StaffingInsight>;
  onDismiss: (id: string) => void;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  // The period these cards describe, or this section's own rolling window
  // when there is none.
  const windowText = useWindowPhrase(
    `the last ${STAFFING_WINDOW_DAYS / 7} weeks`,
  );

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  return (
    <section>
      <SectionHeader
        icon={Users}
        iconClassName="bg-orange-50 text-orange-600 dark:text-orange-300 dark:bg-orange-400/10"
        title="Staffing Recommendations"
        subtitle={`Who takes orders at the till, hour by hour, in ${windowText}`}
        info={{
          heading: "What this can and cannot see",
          body: `The POS records who rang up each bill, so this covers the till in ${windowText} — not the kitchen, the floor or anyone working a shift without taking orders.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <SectionRefreshButton
                state={state}
                textClassName="text-orange-700 hover:bg-orange-100 border-orange-300 hover:border-orange-400 dark:hover:border-orange-400/60 dark:hover:bg-orange-400/20 dark:border-orange-400/40 dark:text-orange-300"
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
                hover:border-orange-300 hover:bg-orange-50 hover:text-orange-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-orange-400/40
                dark:hover:bg-orange-400/10 dark:hover:text-orange-300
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
            <div className="mt-4 overflow-hidden rounded-xl border border-orange-200/80 bg-gradient-to-br from-orange-50 via-white to-amber-50 px-4 pt-4 pb-3 dark:border-orange-400/20 dark:from-orange-400/[0.09] dark:via-[#161d2e] dark:to-amber-400/[0.07]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-orange-900 dark:text-orange-200">
                  Let&rsquo;s build better staffing insights
                </p>
              </div>

              <p className="mt-3 text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-orange-200/70 pt-3 dark:border-orange-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-orange-800 dark:text-orange-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[10px] font-bold text-orange-700 dark:bg-orange-400/15 dark:text-orange-300">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-orange-200/70 pt-3 dark:border-orange-400/15">
                <p className="text-[11px] text-orange-700/80 dark:text-orange-300/70">
                  Better order data leads to clearer staffing insights
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-2.5 py-1 text-[10px] font-semibold text-orange-700 dark:bg-orange-400/10 dark:text-orange-300">
                  <Users size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`Not enough orders in the last ${STAFFING_WINDOW_DAYS / 7} weeks to read who takes them. It needs at least 20 orders over 7 days.`}
              nothingFlaggedMessage="Orders are spread evenly across your team. Nothing to change right now."
              emptyMessage="No staffing changes suggested right now."
            >
              <CardGrid>
                {items.map((item) => (
                  <StaffingCard
                    key={item.id}
                    item={item}
                    onDismiss={onDismiss}
                  />
                ))}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
