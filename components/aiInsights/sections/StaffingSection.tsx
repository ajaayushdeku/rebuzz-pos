"use client";

import {
  Award,
  ChevronDown,
  ChevronUp,
  Coffee,
  Gauge,
  Sparkles,
  TrendingDown,
  UserRoundCheck,
  Users,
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
  InsightCard,
  LabelNote,
  LeadTile,
  Recommendation,
  SectionHeader,
  SectionRefreshButton,
  useMoney,
  type AccentName,
  type Metric,
} from "../parts";
import { useState } from "react";

/** Each kind of card: its label, icon and accent. */
const KIND: Record<
  StaffingKind,
  { label: string; icon: LucideIcon; accent: AccentName }
> = {
  "stretched-hour": {
    label: "Stretched at the till",
    icon: Gauge,
    accent: "red",
  },
  "spare-hour": { label: "Spare hands", icon: Coffee, accent: "amber" },
  "key-person": {
    label: "Relied on",
    icon: UserRoundCheck,
    accent: "amber",
  },
  "top-performer": { label: "Top order-taker", icon: Award, accent: "emerald" },
  "low-spend": { label: "Smaller orders", icon: TrendingDown, accent: "blue" },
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
  const metrics = useMetrics(item);
  const person = item.person;
  const subject = item.hour ? item.hour.label : (person?.name ?? "");

  return (
    <InsightCard
      accent={kind.accent}
      lead={
        item.hour ? (
          <span
            className={`flex h-10 shrink-0 items-center rounded-lg px-2.5 text-[14px] font-bold ${
              kind.accent === "red"
                ? "bg-red-300/40 text-red-600 dark:text-red-300 dark:bg-red-400/10"
                : "bg-amber-50 text-amber-600 dark:text-amber-300 dark:bg-amber-400/10"
            }`}
          >
            {item.hour.label}
          </span>
        ) : (
          <LeadTile accent={kind.accent}>
            <span className="text-sm font-bold">
              {(person?.name ?? "?").charAt(0).toUpperCase()}
            </span>
          </LeadTile>
        )
      }
      label={
        <>
          <kind.icon size={11} aria-hidden />
          {kind.label}
          {person && <LabelNote>{person.name}</LabelNote>}
        </>
      }
      title={item.title}
      onDismiss={() => onDismiss(item.id)}
      dismissLabel={`${subject} ${item.title}`}
      metrics={metrics}
      // A person on the staff list has their own page; an hour, or the
      // owner, who is not on the list, goes to the staff overview.
      footer={
        <CardAction
          href={
            person?.onStaffList
              ? `/records/employee/${person.id}`
              : "/dashboard/employee"
          }
          primary={false}
        >
          {person?.onStaffList
            ? "View staff details"
            : "View staff performance"}
        </CardAction>
      }
    >
      <p className="text-[13px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
        {item.description}
      </p>
      <div className="mt-auto">
        <Recommendation>{item.tip}</Recommendation>
      </div>
    </InsightCard>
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
  // when there is none — see components/aiInsights/periodLabel.tsx.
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
        // Said up front: the POS only records who rang up each bill, so this
        // is about the till, not the whole floor or the kitchen.
        subtitle={`Who takes orders at the till, hour by hour, in ${windowText}`}
        info={{
          heading: "What this can and cannot see",
          body: `The POS records who rang up each bill, so this covers the till in ${windowText} — not the kitchen, the floor or anyone working a shift without taking orders.`,
        }}
        actions={
          <div className=" flex flex-row w-full md:w-fit items-end justify-end gap-2">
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
