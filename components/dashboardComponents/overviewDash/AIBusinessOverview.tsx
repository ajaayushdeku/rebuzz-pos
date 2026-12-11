"use client";

import { useState } from "react";
import Link from "next/link";

import {
  Sparkles,
  ChevronUp,
  ChevronDown,
  Hourglass,
  Flag,
  RefreshCw,
  ShoppingCart,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Info,
  Package,
  User,
  Lightbulb,
  BellRing,
} from "lucide-react";
import { useAiInsightsResult } from "@/components/aiInsights/AiInsightsProvider";
import AiInsightsErrorState from "@/components/aiInsights/AiInsightsErrorState";

/* -------------------------------------------------------------------------- */
/*  Story styling                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Colour segments come from the model, so the palette lives here rather than
 * in the model output. Green/red read as performance, and both get a soft
 * highlight wash so the movement is scannable without shouting.
 */
const TEXT_COLORS = {
  default: "text-gray-700 dark:text-[#c3ccdc]",
  green: "text-green-700 font-semibold dark:text-emerald-300",
  red: "text-red-600 font-semibold dark:text-red-300",
};

const SEGMENT_MARKERS = {
  default: "",
  green:
    "bg-green-100/70 rounded-[3px] box-decoration-clone dark:bg-emerald-400/15",
  red: "bg-red-100/70 rounded-[3px] box-decoration-clone dark:bg-red-400/15",
};

type AiSegments = {
  text: string;
  color: "default" | "green" | "red";
}[];

type ChipTone = "violet" | "gray" | "green" | "red";

/* -------------------------------------------------------------------------- */
/*  Supporting-detail styling (deliberately quieter than the story)           */
/* -------------------------------------------------------------------------- */

const INSIGHT_STYLES = {
  success: {
    label: "On track",
    labelColor: "text-green-700 dark:text-emerald-300",
    icon: (
      <CheckCircle2
        size={13}
        className="text-green-500 shrink-0 dark:text-emerald-400"
      />
    ),
  },
  warning: {
    label: "Needs attention",
    labelColor: "text-amber-700 dark:text-amber-300",
    icon: (
      <AlertTriangle
        size={13}
        className="text-amber-500 shrink-0 dark:text-amber-400"
      />
    ),
  },
  info: {
    label: "For your info",
    labelColor: "text-blue-700 dark:text-[#a8c4ee]",
    icon: (
      <Info size={13} className="text-blue-500 shrink-0 dark:text-blue-400" />
    ),
  },
} as const;

/** Slim left-accent rows instead of full tinted cards. */
const ALERT_ROW_STYLES = {
  danger: {
    accent: "border-l-red-400 dark:border-l-red-400/70",
    title: "text-red-700 dark:text-red-300",
    icon: "text-red-500 dark:text-red-300",
  },
  warning: {
    accent: "border-l-amber-400 dark:border-l-amber-400/70",
    title: "text-amber-700 dark:text-amber-300",
    icon: "text-amber-500 dark:text-amber-300",
  },
  info: {
    accent: "border-l-blue-400 dark:border-l-blue-400/70",
    title: "text-blue-700 dark:text-[#a8c4ee]",
    icon: "text-blue-500 dark:text-[#a8c4ee]",
  },
} as const;

const ALERT_ICONS = {
  alert: <AlertTriangle size={14} />,
  package: <Package size={14} />,
  user: <User size={14} />,
};

/* -------------------------------------------------------------------------- */
/*  Small building blocks                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Render the story text with its colour segments and blank-line breaks.
 *
 * A blank line is treated as a paragraph break — the model uses it to separate
 * the headline sentence from the supporting detail, and collapsing it into a
 * stray <br> made the card read as one undifferentiated wall of text.
 */
function StoryBody({ segments }: { segments: AiSegments }) {
  const paragraphs: React.ReactNode[][] = [[]];

  segments.forEach((seg, i) => {
    const lines = seg.text.split(/(?<=\.)\s+(?=[A-Z])/);

    lines.forEach((line, j) => {
      if (line.trim() === "") {
        paragraphs.push([]);
        return;
      }

      paragraphs[paragraphs.length - 1].push(
        <span
          key={`${i}-${j}`}
          className={`block w-fit ${TEXT_COLORS[seg.color]}`}
        >
          <span className="mr-1">•</span>
          <span
            className={`px-2 ${TEXT_COLORS[seg.color]} w-fit ${SEGMENT_MARKERS[seg.color]}`}
          >
            {line.trim()}
          </span>
        </span>,
      );
    });
  });

  const blocks = paragraphs.filter((p) => p.length > 0);

  return (
    <div className="space-y-3">
      {blocks.map((parts, i) => (
        <p key={i} className="text-[13px] leading-7 tracking-[0.5px]">
          {parts}
        </p>
      ))}
    </div>
  );
}

/** Small read-only chip used in the story's status strip. */
function MetaChip({
  icon,
  children,
  tone = "violet",
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  tone?: ChipTone;
}) {
  const tones: Record<ChipTone, string> = {
    violet:
      "bg-violet-50 border-violet-100 text-violet-700 dark:bg-violet-400/10 dark:border-violet-400/20 dark:text-violet-300",
    gray: "bg-gray-50 border-gray-200 text-gray-600 dark:bg-white/5 dark:border-white/15 dark:text-[#c3ccdc]",
    green:
      "bg-green-50 border-green-200 text-green-700 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-300",
    red: "bg-red-50 border-red-200 text-red-600 dark:bg-red-400/10 dark:border-red-400/25 dark:text-red-300",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${tones[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}

/** Quiet section heading for the supporting details. */
function SubLabel({
  icon,
  children,
  count,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  count: number;
}) {
  return (
    <div className="flex items-center gap-1.5 text-[#80868b] dark:text-[#8591a8]">
      {icon}
      <p className="text-xs font-medium">{children}</p>
      <span className="text-[11px] tabular-nums opacity-70">({count})</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main component                                                            */
/* -------------------------------------------------------------------------- */

export default function AIBusinessOverview() {
  const [collapsed, setCollapsed] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const { status, data, error, model, regenerate, newSalesCount } =
    useAiInsightsResult();

  const story = data?.story;
  const insights = data?.insights ?? [];
  const alerts = data?.alerts ?? [];

  // Story status strip summarises the model's own output.
  const metrics: { label: string; value: number; tone: ChipTone }[] = story
    ? [
        { label: "passages", value: story.segments.length, tone: "gray" },
        {
          label: "highlights",
          value: story.segments.filter((s) => s.color === "green").length,
          tone: "green",
        },
        {
          label: "watch-outs",
          value: story.segments.filter((s) => s.color === "red").length,
          tone: "red",
        },
      ]
    : [];

  // Severity tally drives the pills at the top of the details section.
  const concerns =
    insights.filter((i) => i.type === "warning").length +
    alerts.filter((a) => a.type !== "info").length;
  const wins = insights.filter((i) => i.type === "success").length;
  const hasDetails = insights.length > 0 || alerts.length > 0;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/70 via-white to-white dark:border-violet-400/15 dark:from-violet-400/10 dark:via-[#161d2e] dark:to-[#161d2e]">
      {/* ------------------------------------------------------------------ */}
      {/*  Main header                                                        */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-6 pt-5 pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#4285F4] via-[#8E63CE] to-[#D96570] shadow-sm shadow-[#8E63CE]/25">
            <Sparkles size={16} className="text-white" />
          </div>

          <div className="min-w-0">
            <h3 className="text-[15px] font-normal text-[#3c4043] dark:text-[#e8ecf4]">
              Business Insights &amp; Alerts
            </h3>
            <p className="mt-0.5 text-xs tracking-wide text-[#9aa0a6] dark:text-[#9aa6bd]">
              Auto-generated insights based on today&apos;s data
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Link
            href="/dashboard/ai-insights"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-violet-700 underline underline-offset-2 transition-colors hover:bg-violet-50 hover:text-violet-900 dark:text-violet-300 dark:hover:bg-violet-400/15 dark:hover:text-violet-200"
          >
            View AI insights <ArrowRight size={13} />
          </Link>

          <button
            onClick={() => setInfoOpen((p) => !p)}
            aria-expanded={infoOpen}
            aria-label="Reading this card"
            title="Reading this card"
            className="cursor-pointer rounded-lg p-1.5 text-[#9aa0a6] transition-colors hover:bg-violet-50 hover:text-violet-600 dark:text-[#9aa6bd] dark:hover:bg-violet-400/15 dark:hover:text-violet-300"
          >
            <Info size={14} />
          </button>

          {newSalesCount > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <div
                title={`${newSalesCount} new ${newSalesCount === 1 ? "sale" : "sales"} since this insight was generated`}
                aria-label={`${newSalesCount} new ${newSalesCount === 1 ? "sale" : "sales"} since insight generation`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-gradient-to-r from-blue-50 to-white px-2 py-1 shadow-sm dark:border-blue-400/20 dark:from-blue-400/10 dark:to-blue-400/5"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inset-0 animate-ping rounded-full bg-blue-400 opacity-60" />
                  <span className="relative h-2 w-2 rounded-full bg-blue-500 ring-2 ring-blue-500/15 dark:bg-blue-400 dark:ring-blue-400/20" />
                </span>

                <ShoppingCart
                  size={12}
                  strokeWidth={2.2}
                  className="text-blue-700 dark:text-blue-300"
                />

                <span className="text-xs font-bold tabular-nums text-blue-800 dark:text-blue-300">
                  {newSalesCount}
                </span>

                <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                  {newSalesCount === 1 ? "New Sale" : "New Sales"}
                </span>
              </div>

              <ArrowRight
                size={15}
                strokeWidth={2.5}
                className="animate-[bounce-right_1s_ease-in-out_infinite] text-blue-500 dark:text-blue-400"
              />
            </div>
          )}

          <button
            onClick={regenerate}
            title="Generate again"
            aria-label="Generate again"
            className={`relative cursor-pointer rounded-lg p-1.5 text-[#9aa0a6] transition-colors hover:bg-violet-50 hover:text-violet-600 dark:text-[#9aa6bd] dark:hover:bg-violet-400/15 dark:hover:text-violet-300 ${
              newSalesCount > 0
                ? "animate-pulse text-emerald-600 dark:text-emerald-400"
                : ""
            }`}
          >
            <RefreshCw
              size={14}
              className={status === "loading" ? "animate-spin" : undefined}
            />
          </button>

          <button
            onClick={() => setCollapsed((p) => !p)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand insights" : "Collapse insights"}
            className="cursor-pointer rounded-lg p-1.5 text-[#9aa0a6] transition-colors hover:bg-[#f1f3f4] hover:text-[#3c4043] dark:text-[#9aa6bd] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {infoOpen && (
        <div className="mx-6 mb-4 rounded-lg bg-violet-50/80 px-3 py-2.5 text-xs leading-relaxed tracking-wide text-[#5f6368] dark:bg-violet-400/10 dark:text-[#c3ccdc]">
          <span className="font-semibold text-violet-700 dark:text-violet-300">
            Reading this card.{" "}
          </span>
          The story is the AI&apos;s summary of today&apos;s numbers. Below it,
          the details list individual observations (on track, needs attention,
          for your info) and the things worth acting on now.
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/*  Collapsible body: story + supporting details                       */}
      {/* ------------------------------------------------------------------ */}
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none ${
          collapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]"
        }`}
      >
        <div
          className={`min-h-0 overflow-hidden transition-[opacity,transform] duration-200 ease-in-out motion-reduce:transition-none ${
            collapsed
              ? "translate-y-[-6px] opacity-0"
              : "translate-y-0 opacity-100"
          }`}
        >
          {/* Story: the main focus (no border of its own) */}
          <section>
            {/* Temporarily hidden while the story heading treatment is revisited.
            {story && (
              <div className="flex items-start gap-3 px-6 pb-4 pt-1">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-100/80 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300">
                  <Sparkles size={13} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-[#303746] dark:text-[#e8ecf4]">
                    {story.title}
                  </p>
                  {story.subtitle && (
                    <p className="mt-1 text-xs leading-relaxed tracking-wide text-[#7b8494] dark:text-[#9aa6bd]">
                      {story.subtitle}
                    </p>
                  )}
                </div>
              </div>
            )}
            */}

            {/* Status strip */}
            {story && (
              <div className="flex flex-wrap items-center gap-2 px-6 pb-4">
                {story.vibe && (
                  <MetaChip icon={<Sparkles size={11} />}>
                    {story.vibe}
                  </MetaChip>
                )}

                {metrics.map((m) => (
                  <MetaChip key={m.label} tone={m.tone}>
                    <span className="font-bold">{m.value}</span>
                    {m.label}
                  </MetaChip>
                ))}
              </div>
            )}

            <div className="px-6">
              <div className="px-2 pb-5">
                {status === "loading" && (
                  <div className="space-y-2.5" aria-busy>
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-3.5 bg-gray-100 rounded animate-pulse dark:bg-white/10"
                        style={{ width: `${100 - i * 12}%` }}
                      />
                    ))}

                    <p className="flex items-center gap-1.5 pt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                      <Hourglass size={12} className="animate-pulse" />
                      Reading today&apos;s numbers…
                    </p>
                  </div>
                )}

                {/* One error state for the whole card */}
                {status === "error" && (
                  <AiInsightsErrorState error={error} onRetry={regenerate} />
                )}

                {status === "success" && story && (
                  <>
                    <StoryBody segments={story.segments} />

                    {story.priority && (
                      <div className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-400/25 dark:bg-amber-400/10">
                        <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 dark:bg-amber-400/15">
                          <Flag
                            size={14}
                            className="text-amber-600 dark:text-amber-300"
                          />
                        </div>

                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            {story.priority.label}
                          </p>
                          <p className="mt-1 text-[13px] tracking-wide text-gray-700 leading-relaxed dark:text-[#c3ccdc]">
                            {story.priority.text}
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {status === "success" && !story && !hasDetails && (
                  <div className="py-6 text-center">
                    <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
                      No insights for this period yet
                    </p>
                    <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                      They appear once the AI has a full day to read
                    </p>
                  </div>
                )}

                {status === "success" && !story && hasDetails && (
                  <div className="py-4 text-center">
                    <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
                      The AI returned no story this time.
                    </p>

                    <button
                      onClick={regenerate}
                      className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3 py-1 text-[11px] text-[#3c4043] transition-colors hover:bg-[#f8f9fa] dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <RefreshCw size={12} /> Generate again
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Loading skeleton for details */}
          {status === "loading" && (
            <div className="space-y-2 px-6 pb-6" aria-busy>
              <div className="h-3 w-40 rounded bg-gray-100 animate-pulse dark:bg-white/10" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-8 rounded-md bg-gray-100/80 animate-pulse dark:bg-white/5"
                  />
                ))}
              </div>
            </div>
          )}

          {/* ---------------------------------------------------------------- */}
          {/*  Supporting details: secondary, intentionally quieter             */}
          {/* ---------------------------------------------------------------- */}
          {status === "success" && hasDetails && (
            <div className="flex flex-col gap-5 px-6 pb-6">
              {(wins > 0 || concerns > 0) && (
                <div className="flex flex-wrap items-center gap-2 px-1">
                  {wins > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-green-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                      {wins} going well
                    </span>
                  )}
                  {concerns > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      {concerns} to check
                    </span>
                  )}
                </div>
              )}

              {insights.length > 0 && (
                <div className="flex flex-col gap-2 px-1">
                  <SubLabel
                    icon={<Lightbulb size={12} />}
                    count={insights.length}
                  >
                    What the numbers say
                  </SubLabel>

                  <ul className="grid grid-cols-1 lg:grid-cols-2 gap-x-8">
                    {insights.map((insight, i) => {
                      const s = INSIGHT_STYLES[insight.type];
                      return (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 border-b border-[#eef0f2] py-2.5 dark:border-white/[0.07]"
                        >
                          <span className="mt-[3px]">{s.icon}</span>
                          <p className="min-w-0 text-xs leading-relaxed tracking-wide text-[#5f6368] dark:text-[#c3ccdc]">
                            <span className={`font-semibold ${s.labelColor}`}>
                              {s.label}:
                            </span>{" "}
                            {insight.text}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {alerts.length > 0 && (
                <div className="flex flex-col gap-2 px-1">
                  <SubLabel icon={<BellRing size={12} />} count={alerts.length}>
                    Action needed
                  </SubLabel>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {alerts.map((card, i) => {
                      const s = ALERT_ROW_STYLES[card.type];
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-2.5 rounded-md border-l-2 bg-[#f8f9fa] px-3 py-2.5 dark:bg-white/[0.04] ${s.accent}`}
                        >
                          <span className={`mt-0.5 shrink-0 ${s.icon}`}>
                            {ALERT_ICONS[card.icon]}
                          </span>
                          <div className="min-w-0">
                            <p className={`text-xs font-semibold ${s.title}`}>
                              {card.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug tracking-wide text-[#80868b] dark:text-[#9aa6bd]">
                              {card.subtitle}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end border-t border-violet-100/80 px-6 py-3 dark:border-violet-400/10">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-[#8b929e] dark:text-[#9aa6bd]">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
          {model ? `Generated with ${model}` : "Generated by Gemini"}
        </p>
      </div>
    </div>
  );
}
