"use client";

import {
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Flame,
  Hourglass,
  type LucideIcon,
} from "lucide-react";

import type { AiSectionState } from "@/hooks/useAiSection";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";
import {
  HOUR_WINDOW_DAYS,
  ordersLabel,
  type HourInsight,
  type SlotKind,
} from "@/lib/ai-insights/sections/hourPlaybook";
import {
  AiSectionBody,
  CardGrid,
  InsightCard,
  Recommendation,
  TipList,
  SectionHeader,
  // SectionRefreshButton,
  useMoney,
  type AccentName,
  SectionRefreshButton,
} from "../parts";
import { useState } from "react";

/**
 * How busy an hour is, as one colour used three times on the card — the time
 * pill, the percentage and the bar — so the reading is the same wherever the
 * eye lands. A quiet hour is red because it is the costly one: the rent and
 * the wages are paid either way.
 */
function busynessTone(percent: number): {
  accent: AccentName;
  pill: string;
  text: string;
} {
  if (percent < 34) {
    return {
      accent: "red",
      pill: "bg-red-100 text-red-600 dark:text-red-300 dark:bg-red-400/10",
      text: "text-red-600 dark:text-red-300",
    };
  }
  if (percent < 75) {
    return {
      accent: "amber",
      pill: "bg-amber-100 text-amber-600 dark:text-amber-300 dark:bg-amber-400/10",
      text: "text-amber-600 dark:text-amber-300",
    };
  }
  return {
    accent: "emerald",
    pill: "bg-emerald-100 text-emerald-600 dark:text-emerald-300 dark:bg-emerald-400/10",
    text: "text-emerald-600 dark:text-emerald-300",
  };
}

const KIND_LABEL: Record<SlotKind, string> = {
  peak: "Busiest hour",
  quiet: "Quietest hour",
  "low-spend": "Lowest spend",
};

/**
 * What kind of hour it is, at a glance: the rush, the lull, the small orders.
 * Drawn in the label's own colour, so it reads as part of the label.
 */
const KIND_ICON: Record<SlotKind, LucideIcon> = {
  peak: Flame,
  quiet: Hourglass,
  "low-spend": Coins,
};

function KindLabel({ kind }: { kind: SlotKind }) {
  return (
    <span className="flex flex-row items-center gap-0.5">
      {/* <Icon
        size={10}
        strokeWidth={2.5}
        aria-hidden
        className="shrink-0 bg-red-300 dark:bg-red-400/40"
      /> */}
      <span>{KIND_LABEL[kind]}</span>
    </span>
  );
}

export default function HourPlaybookSection({
  items,
  state,
  onDismiss,
  guidance,
  resultType,
}: {
  items: HourInsight[];
  state: AiSectionState<HourInsight>;
  onDismiss: (id: string) => void;
  guidance?: string | null;
  resultType?: "insight" | "empty_state_guidance";
}) {
  // The period these cards describe, or this section's own rolling window
  // when there is none — see components/aiInsights/periodLabel.tsx.
  const windowText = useWindowPhrase(`the last ${HOUR_WINDOW_DAYS / 7} weeks`);

  const money = useMoney();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  return (
    <section>
      <SectionHeader
        icon={Clock}
        iconClassName="border-violet-200 bg-gradient-to-br from-violet-100 to-violet-100 text-violet-700 dark:border-violet-400/20 dark:bg-gradient-to-br dark:from-violet-400/15 dark:to-violet-400/10 dark:text-violet-300"
        title="Hour-by-Hour Playbook"
        subtitle={`Your busiest and quietest hours in ${windowText}, and what to do in each`}
        info={{
          heading: "How the hours are ranked",
          body: `Every bill from ${windowText} is grouped by the hour it was rung up, then averaged, so one exceptional day does not move an hour on its own.`,
        }}
        actions={
          <div className=" flex flex-row w-full md:w-fit items-end justify-end gap-2">
            <SectionRefreshButton
              state={state}
              textClassName="text-violet-600 hover:bg-violet-100 border-violet-300 hover:border-violet-400 dark:hover:border-violet-400/60 dark:hover:bg-violet-400/20 dark:border-violet-400/40 dark:text-violet-300"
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
        hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600
        dark:border-white/10 dark:bg-white/[0.04]
        dark:text-[#aab4c4]
        dark:hover:border-violet-400/40
        dark:hover:bg-violet-400/10 dark:hover:text-violet-300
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
          {resultType === "empty_state_guidance" && guidance ? (
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-400/20 dark:bg-blue-400/[0.06]">
              <p className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                How to build better hourly insights
              </p>

              <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-blue-700 dark:text-blue-200/80">
                {guidance}
              </p>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`Not enough orders in ${windowText} to read an hourly pattern. It needs at least 20 orders over 7 trading days.`}
              nothingFlaggedMessage="Your hours are evenly busy. No hour stands out right now."
              emptyMessage="No hourly plays right now."
            >
              <CardGrid>
                {items.map((item) => {
                  const tone = busynessTone(item.busynessPct);
                  const Icon = KIND_ICON[item.kind];

                  return (
                    <InsightCard
                      key={item.id}
                      accent={tone.accent}
                      lead={
                        <span
                          className={`flex h-10 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[14px] font-bold ${tone.pill}`}
                        >
                          <Icon
                            size={15}
                            strokeWidth={2.5}
                            aria-hidden
                            className="shrink-0"
                          />
                          {item.time}
                        </span>
                      }
                      label={<KindLabel kind={item.kind} />}
                      title={item.title}
                      onDismiss={() => onDismiss(item.id)}
                      dismissLabel={`${item.time} ${item.title}`}
                      metrics={[
                        {
                          label: "Busyness",
                          value: `${item.busynessPct}%`,
                          valueClassName: tone.text,
                          note: "of busiest hour",
                        },
                        {
                          label: "Orders / day",
                          value: ordersLabel(item.ordersPerDay),
                        },
                        {
                          label: "Per order",
                          value:
                            item.avgOrder === null ? "—" : money(item.avgOrder),
                        },
                      ]}
                    >
                      <p className="text-[13px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
                        {item.description}
                      </p>

                      <div className="mt-auto">
                        <Recommendation title="Play for this hour">
                          <TipList tips={item.tips} />
                        </Recommendation>
                      </div>
                    </InsightCard>
                  );
                })}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}
