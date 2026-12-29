"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgePercent,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Hourglass,
  Lightbulb,
  Loader2,
  Scale,
  Sparkles,
  Tags,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import type { AiSectionState } from "@/hooks/useAiSection";
import { productKeys } from "@/hooks/useProducts";
import { useDiscounts } from "@/hooks/useDiscounts";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";

import {
  PRICING_WEEKS,
  type PricingAction,
  type PricingInsight,
  type PricingKind,
} from "@/lib/ai-insights/sections/pricing";

import {
  AiSectionBody,
  CardAction,
  CardGrid,
  SectionHeader,
  useMoney,
  type AccentName,
  type Metric,
  SectionRefreshButton,
  SectionMoreButton,
} from "../parts";

import {
  fetchProductVariant,
  updateProductVariant,
  updateProduct,
  fetchProductsListClient,
  removeProductDiscounts,
} from "@/services/product/apiProduct.client";

import type { Discount } from "@/services/apiDiscounts.client";

import {
  useCompleteInsightAction,
  useDismissPricingSuggestion,
} from "@/hooks/usePeriodInsights";

import type { PeriodKind } from "@/services/apiPeriodInsights.client";
import ManageDiscountModal from "../ManageDiscountModal";

/** Each kind of finding: its label, a small icon, and the card's accent. */
const KIND: Record<
  PricingKind,
  { label: string; icon: LucideIcon; accent: AccentName }
> = {
  "price-change": { label: "Price change", icon: Tags, accent: "emerald" },
  "just-changed": {
    label: "Too new to judge",
    icon: Hourglass,
    accent: "slate",
  },
  discount: { label: "Discount review", icon: BadgePercent, accent: "blue" },
  "below-cost": {
    label: "Selling below cost",
    icon: TriangleAlert,
    accent: "red",
  },
  "low-margin": {
    label: "Thin margin",
    icon: TriangleAlert,
    accent: "amber",
  },
};

/** "Aug 7" for the week a price changed. */
function weekLabel(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

const pctChange = (now: number, before: number) =>
  before !== 0 ? Math.round(((now - before) / Math.abs(before)) * 100) : null;

/** The figures for each kind of finding, all worked out by the app. */
function useMetrics(item: PricingInsight): Metric[] {
  const money = useMoney();
  const f = item.facts;

  const lossClass = (v: number) =>
    v < 0 ? "text-red-600 dark:text-red-300" : undefined;

  switch (f.kind) {
    case "price-change":
      return [
        {
          label: "Price",
          value: money(f.price),
          note: `was ${money(f.oldPrice)}`,
          delta: { pct: pctChange(f.price, f.oldPrice), neutral: true },
        },
        {
          label: "Sold / week",
          value: String(f.unitsPerWeekAfter),
          note: `was ${f.unitsPerWeekBefore}`,
          delta: {
            pct: pctChange(f.unitsPerWeekAfter, f.unitsPerWeekBefore),
          },
        },
        f.profitPerWeekBefore === null || f.profitPerWeekAfter === null
          ? { label: "Profit / week", value: "—", note: "No cost set" }
          : {
              label: "Profit / week",
              value: money(f.profitPerWeekAfter),
              valueClassName: lossClass(f.profitPerWeekAfter),
              note: `was ${money(f.profitPerWeekBefore)}`,
              delta: {
                pct: pctChange(f.profitPerWeekAfter, f.profitPerWeekBefore),
              },
            },
      ];

    case "just-changed":
      return [
        {
          label: "Price",
          value: money(f.price),
          note: `was ${money(f.oldPrice)}`,
          delta: { pct: pctChange(f.price, f.oldPrice), neutral: true },
        },
        {
          label: "Sold since",
          value: String(f.unitsSince),
          note: "at the new price",
        },
      ];

    case "discount":
      return [
        {
          label: "Discounted",
          value: `${f.discountedSharePct}%`,
          note: "of units sold",
        },
        {
          label: "Average off",
          value: money(f.avgDiscount),
          note: `on ${money(f.price)}`,
        },
        f.profitPerUnitFull === null || f.profitPerUnitDiscounted === null
          ? { label: "Profit / sale", value: "—", note: "No cost set" }
          : {
              label: "Profit / sale",
              value: money(f.profitPerUnitDiscounted),
              valueClassName: lossClass(f.profitPerUnitDiscounted),
              note: `${money(f.profitPerUnitFull)} at full price`,
            },
      ];

    case "below-cost":
    case "low-margin":
      return [
        { label: "Price", value: money(f.price) },
        { label: "Cost", value: money(f.cost) },
        {
          label: "Per sale",
          value: money(f.profitPerUnit),
          valueClassName:
            f.profitPerUnit < 0
              ? "text-red-600 dark:text-red-300"
              : "text-amber-700 dark:text-amber-300",
          note: `${f.marginPct}% margin`,
        },
      ];
  }
}

/** "Can sell 25% fewer and earn the same", from price and cost alone. */
function breakEvenText(pct: number): string {
  return pct < 0
    ? `Profit stays the same even if you sell ${Math.abs(pct)}% fewer`
    : `You need to sell ${pct}% more to make the same profit`;
}

/** One suggested figure in the recommendation. */
function SuggestedRow({
  label,
  was,
  children,
  className,
}: {
  label: string;
  was?: string;
  children: ReactNode;
  className: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[11px] font-medium text-[#5f6368] dark:text-[#a9b4c7]">
        {label}
      </span>

      <span className="flex items-baseline gap-2">
        {was && (
          <span className="text-[11px] tabular-nums text-[#9aa0a6] line-through dark:text-[#9aa6bd]">
            {was}
          </span>
        )}

        <span
          className={`inline-flex items-center gap-0.5 text-lg font-bold tabular-nums ${className}`}
        >
          {children}
        </span>
      </span>
    </div>
  );
}

/** Subtle top-fade backgrounds for each pricing finding. */
const PRICING_GRADIENT: Record<PricingKind, string> = {
  "price-change": [
    "bg-gradient-to-b from-emerald-500/[0.10] via-emerald-500/[0.035] to-transparent",
    "dark:from-emerald-400/[0.13] dark:via-emerald-400/[0.045] dark:to-transparent",
  ].join(" "),
  "just-changed": [
    "bg-gradient-to-b from-slate-500/[0.09] via-slate-500/[0.03] to-transparent",
    "dark:from-slate-400/[0.12] dark:via-slate-400/[0.04] dark:to-transparent",
  ].join(" "),
  discount: [
    "bg-gradient-to-b from-blue-500/[0.10] via-blue-500/[0.035] to-transparent",
    "dark:from-blue-400/[0.13] dark:via-blue-400/[0.045] dark:to-transparent",
  ].join(" "),
  "below-cost": [
    "bg-gradient-to-b from-red-500/[0.10] via-red-500/[0.035] to-transparent",
    "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
  ].join(" "),
  "low-margin": [
    "bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.035] to-transparent",
    "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
  ].join(" "),
};

const PRICING_TITLE: Record<
  PricingKind,
  {
    label: string;
    accent: AccentName;
    gradient: string;
    tile: string;
    badge: string;
  }
> = {
  "price-change": {
    label: "Price change",
    accent: "emerald",
    gradient: [
      "bg-gradient-to-b from-emerald-500/[0.15] via-emerald-500/[0.035] to-transparent",
      "dark:from-emerald-400/[0.13] dark:via-emerald-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-emerald-200/80 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
  },

  "just-changed": {
    label: "Too new to judge",
    accent: "slate",
    gradient: [
      "bg-gradient-to-b from-slate-500/[0.12] via-slate-500/[0.03] to-transparent",
      "dark:from-slate-400/[0.12] dark:via-slate-400/[0.04] dark:to-transparent",
    ].join(" "),
    tile: "bg-slate-200/80 text-slate-600 dark:bg-slate-400/10 dark:text-slate-300",
    badge:
      "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-400/20 dark:bg-slate-400/10 dark:text-slate-300",
  },

  discount: {
    label: "Discount review",
    accent: "blue",
    gradient: [
      "bg-gradient-to-b from-blue-500/[0.15] via-blue-500/[0.035] to-transparent",
      "dark:from-blue-400/[0.13] dark:via-blue-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-blue-200/80 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300",
    badge:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  },

  "below-cost": {
    label: "Selling below cost",
    accent: "red",
    gradient: [
      "bg-gradient-to-b from-red-500/[0.15] via-red-500/[0.035] to-transparent",
      "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-red-200/80 text-red-600 dark:bg-red-400/10 dark:text-red-300",
    badge:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300",
  },

  "low-margin": {
    label: "Thin margin",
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

/** Individual pricing insight card. */
function PricingCard({
  item,
  onDismiss,
  onApplyPrice,
  onManageDiscounts,
  isUpdatingPrice,
  isRemovingDiscount,
  completedActionKeys,
}: {
  item: PricingInsight;
  onDismiss: (id: string) => void;
  onApplyPrice: (item: PricingInsight, action: PricingAction) => void;
  onManageDiscounts: (item: PricingInsight, action: PricingAction) => void;
  isUpdatingPrice: boolean;
  isRemovingDiscount: boolean;
  completedActionKeys: Set<string>;
}) {
  const money = useMoney();
  const f = item.facts;
  const kind = KIND[f.kind];
  const metrics = useMetrics(item);
  const actions = item.actions ?? [];
  const isDismissed = item.status === "dismissed";
  const isApplied = item.status === "applied";
  const isCompleted = isDismissed || isApplied;

  const isActionCompleted = (action: PricingAction) =>
    action.status === "completed" ||
    completedActionKeys.has(`${item.id}:${action.actionId}`);

  const hasSuggestion = actions.length > 0;
  const supportingTips = item.tips ?? [];

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white dark:border-white/[0.08] dark:bg-[#1b2432] ${PRICING_GRADIENT[f.kind]}`}
    >
      <div className="relative flex flex-1 flex-col gap-4 p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${PRICING_TITLE[f.kind].tile}`}
          >
            <span className="text-[25px] leading-none">{item.icon}</span>
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRICING_TITLE[f.kind].badge}`}
              >
                <kind.icon size={11} aria-hidden />
                {PRICING_TITLE[f.kind].label}
              </span>

              {f.kind === "price-change" && (
                <span className="text-[10px] font-medium text-[#929baa] dark:text-[#8997ac]">
                  Since {weekLabel(f.changedWeekOf)}
                </span>
              )}
            </div>

            <h3 className="mt-1.5 truncate text-[16px] font-bold text-[#252b36] dark:text-[#e8ecf4]">
              {f.name}
            </h3>
          </div>

          {isCompleted ? (
            <span
              className={`mt-1 inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold ${
                isApplied
                  ? "text-emerald-600 dark:text-emerald-300"
                  : "text-[#8993a3] dark:text-[#8997ac]"
              }`}
            >
              <CheckCircle2 size={13} />
              {isApplied ? "Completed" : "Dismissed"}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label={`Dismiss ${f.name}`}
              title="Dismiss suggestion"
              className="shrink-0 rounded-lg p-1.5 text-[#a0a8b5] transition-colors hover:bg-red-50 hover:text-red-500 dark:text-[#7f8da3] dark:hover:bg-red-400/10 dark:hover:text-red-300"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Performance snapshot */}
        <div
          className="grid divide-x divide-[#e9edf2] rounded-xl border border-[#e9edf2] bg-white/35 py-3 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-white/[0.025]"
          style={{
            gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))`,
          }}
        >
          {metrics.map((metric, index) => {
            const delta = metric.delta?.pct;
            const hasDelta = delta !== null && delta !== undefined;

            return (
              <div
                key={`${metric.label}-${index}`}
                className="min-w-0 px-2.5 sm:px-3"
              >
                <p className="truncate text-[10px] font-medium text-[#8993a3] dark:text-[#9ba9bc]">
                  {metric.label}
                </p>

                <p
                  className={`mt-1 truncate text-[14px] font-bold tabular-nums text-[#303846] dark:text-[#e1e7f0] ${
                    metric.valueClassName ?? ""
                  }`}
                >
                  {metric.value}
                </p>

                {metric.note && (
                  <p className="mt-0.5 truncate text-[10px] text-[#929baa] dark:text-[#8997ac]">
                    {metric.note}
                  </p>
                )}

                {hasDelta && (
                  <span
                    className={`mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums ${
                      metric.delta?.neutral
                        ? "text-[#718096] dark:text-[#a9b4c7]"
                        : delta < 0
                          ? "text-red-600 dark:text-red-300"
                          : "text-emerald-600 dark:text-emerald-300"
                    }`}
                  >
                    {metric.delta?.neutral ? null : delta < 0 ? (
                      <ArrowDownRight size={11} />
                    ) : (
                      <ArrowUpRight size={11} />
                    )}
                    {delta > 0 ? "+" : ""}
                    {delta}%
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* What's happening */}
        <div className="rounded-xl border border-red-200/70 bg-red-50/45 p-3.5 dark:border-red-400/15 dark:bg-red-400/[0.035]">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-red-100 text-red-600 dark:bg-red-400/10 dark:text-red-300">
              <TriangleAlert size={13} />
            </div>

            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-red-700 dark:text-red-300">
              What&rsquo;s happening
            </span>
          </div>

          <p className="text-[12px] leading-[1.7] text-[#566174] dark:text-[#c4cede]">
            {item.description}
          </p>
        </div>

        {/* Recommended solution */}
        {item.solution && (
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5 dark:border-emerald-400/15 dark:bg-emerald-400/[0.035]">
            <div className="mb-2 flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                <Sparkles size={13} />
              </div>

              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-800 dark:text-emerald-300">
                Recommended solution
              </span>
            </div>

            <p className="text-[12px] font-medium leading-[1.7] text-[#465467] dark:text-[#d0d9e6]">
              {item.solution}
            </p>

            {/* Suggested pricing actions */}
            {hasSuggestion && (
              <div className="mt-3 space-y-2 border-t border-emerald-200/70 pt-3 dark:border-emerald-400/15">
                {actions.map((action) => (
                  <div key={action.actionId} className="space-y-1.5">
                    {action.type === "pricing" &&
                      action.suggestedPrice !== null && (
                        <SuggestedRow
                          label={
                            action.actionId === "primary"
                              ? "Primary price"
                              : "Additional price"
                          }
                          was={money(f.price)}
                          className={
                            action.suggestedPrice > f.price
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-blue-700 dark:text-blue-300"
                          }
                        >
                          {action.suggestedPrice > f.price ? (
                            <ArrowUpRight size={15} aria-hidden />
                          ) : (
                            <ArrowDownRight size={15} aria-hidden />
                          )}
                          {money(action.suggestedPrice)}
                        </SuggestedRow>
                      )}

                    {action.type === "discount" && (
                      <SuggestedRow
                        label={
                          action.actionId === "primary"
                            ? "Primary action"
                            : "Additional action"
                        }
                        className="!text-xs !font-semibold text-blue-700 dark:text-blue-300"
                      >
                        Review assigned discounts
                      </SuggestedRow>
                    )}

                    {isActionCompleted(action) && (
                      <p className="text-right text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 size={11} className="mr-1 inline" />
                        Completed
                      </p>
                    )}
                  </div>
                ))}

                {item.breakEvenUnitsPct !== null && (
                  <p className="flex items-start gap-1.5 pt-1 text-[11px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
                    <Scale size={12} className="mt-0.5 shrink-0" aria-hidden />
                    {breakEvenText(item.breakEvenUnitsPct)}.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Supporting tips */}
        {supportingTips.length > 0 && (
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
              {supportingTips.map((tip, index) => (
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

        {/* Actions */}
        <div className="mt-auto space-y-2 border-t border-[#e9edf2] pt-3 dark:border-white/[0.08]">
          {isDismissed ? (
            <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f8f9fa]/70 px-3 py-3 text-xs font-medium text-[#6b7280] dark:border-white/10 dark:bg-white/[0.03] dark:text-[#a9b4c7]">
              <CheckCircle2 size={14} aria-hidden />
              Dismissed
            </div>
          ) : actions.length === 0 ? (
            <CardAction href="/records/products">View in products</CardAction>
          ) : (
            actions.map((action) => {
              const completed = isActionCompleted(action);

              const canApplyPrice =
                action.type === "pricing" &&
                action.suggestedPrice !== null &&
                !!f.productId;

              const canManageDiscounts =
                action.type === "discount" && !!f.productId;

              if (completed) {
                return (
                  <div
                    key={action.actionId}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300"
                  >
                    <CheckCircle2 size={14} aria-hidden />
                    {action.actionId === "primary"
                      ? "Primary action completed"
                      : "Additional action completed"}
                  </div>
                );
              }

              if (canApplyPrice) {
                return (
                  <button
                    key={action.actionId}
                    type="button"
                    onClick={() => onApplyPrice(item, action)}
                    disabled={isUpdatingPrice || isApplied}
                    className="group/button inline-flex w-full items-center justify-between gap-3 rounded-xl bg-[#244074] px-4 py-3 text-[12px] font-semibold text-white transition-all hover:bg-[#1d3561] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244074]/50 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1b2432] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Tags size={15} aria-hidden />
                      {action.actionId === "primary"
                        ? "Apply primary price"
                        : "Apply additional price"}
                    </span>

                    <ArrowUpRight
                      size={16}
                      className="transition-transform group-hover/button:-translate-y-0.5 group-hover/button:translate-x-0.5"
                      aria-hidden
                    />
                  </button>
                );
              }

              if (canManageDiscounts) {
                return (
                  <button
                    key={action.actionId}
                    type="button"
                    onClick={() => onManageDiscounts(item, action)}
                    disabled={isRemovingDiscount || isApplied}
                    className="group/button inline-flex w-full items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[12px] font-semibold text-blue-800 transition-all hover:border-blue-300 hover:bg-blue-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-2 dark:border-blue-400/20 dark:bg-blue-400/[0.08] dark:text-blue-200 dark:hover:bg-blue-400/[0.14] dark:focus-visible:ring-offset-[#1b2432]"
                  >
                    <span className="flex items-center gap-2">
                      <BadgePercent size={15} aria-hidden />
                      {action.actionId === "primary"
                        ? "Review primary discount"
                        : "Review additional discount"}
                    </span>

                    <ArrowRight
                      size={16}
                      className="transition-transform group-hover/button:translate-x-0.5"
                      aria-hidden
                    />
                  </button>
                );
              }

              return null;
            })
          )}
        </div>
      </div>
    </article>
  );
}

/** Modal for reviewing and updating a product's selling price. */
function UpdateSellingPriceModal({
  open,
  item,
  action,
  value,
  isSaving,
  onChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  item: PricingInsight;
  action: PricingAction;
  value: string;
  isSaving: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) onClose();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, isSaving]);

  const money = useMoney();

  const currentPrice = item.facts.price;
  const suggestedPrice = action.suggestedPrice ?? 0;
  const newPrice = Number(value);

  const isValid =
    value.trim() !== "" && Number.isFinite(newPrice) && newPrice > 0;

  const difference = newPrice - currentPrice;

  const differencePct =
    currentPrice > 0 ? (difference / currentPrice) * 100 : 0;

  const hasDifference = isValid && Math.abs(difference) > 0.000001;

  const canSave = hasDifference && !isSaving;

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex justify-end">
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="update-selling-price-title"
        className={`pointer-events-auto relative flex h-full w-full flex-col overflow-hidden border-l border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#171e2c] sm:w-[min(88vw,34rem)] lg:w-[min(42vw,36rem)] ${
          open
            ? "animate-in slide-in-from-right duration-300"
            : "animate-out slide-out-to-right fill-mode-forwards duration-300"
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-gray-100 px-5 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
              <Tags size={19} />
            </div>

            <div className="min-w-0">
              <h3
                id="update-selling-price-title"
                className="text-sm font-bold text-gray-900 dark:text-[#e8ecf4]"
              >
                Update selling price
              </h3>

              <p className="mt-1 truncate text-xs text-gray-500 dark:text-[#9aa6bd]">
                {item.facts.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={17} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* Current price → AI Suggested price */}
            <div className="relative overflow-hidden rounded-xl bg-white dark:bg-white/[0.025]">
              <div className="border-b border-gray-100 px-2 pb-3 dark:border-white/[0.07]">
                <p className="text-xs font-bold text-gray-800 dark:text-[#e8ecf4]">
                  Price recommendation
                </p>

                <p className="mt-0.5 text-[10px] text-gray-500 dark:text-[#9aa6bd]">
                  Compare your current price with the AI recommendation.
                </p>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-4">
                <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-white/[0.08] dark:bg-white/[0.035]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />

                    <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-[#9aa6bd]">
                      Current
                    </p>
                  </div>

                  <p className="mt-2 truncate text-lg font-bold tabular-nums text-gray-800 dark:text-[#e8ecf4]">
                    {money(currentPrice)}
                  </p>

                  <p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500">
                    Existing price
                  </p>
                </div>

                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[#244074] shadow-sm dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300">
                  <ArrowRight size={17} />
                </div>

                <div className="relative min-w-0 overflow-hidden rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50 to-blue-100/70 p-3 dark:border-blue-400/20 dark:from-blue-500/[0.13] dark:via-indigo-500/[0.10] dark:to-blue-400/[0.06]">
                  <div className="absolute -right-5 -top-5 h-16 w-16 rounded-full bg-blue-400/10 blur-xl" />

                  <div className="relative flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />

                    <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                      Suggested
                    </p>
                  </div>

                  <p className="relative mt-2 truncate text-lg font-bold tabular-nums text-blue-900 dark:text-blue-200">
                    {money(suggestedPrice)}
                  </p>

                  <p className="relative mt-1 text-[10px] text-blue-600/80 dark:text-blue-300/70">
                    AI recommended price
                  </p>
                </div>
              </div>
            </div>

            {/* New price input */}
            <div>
              <label
                htmlFor="new-selling-price"
                className="mb-2 block text-xs font-semibold text-gray-700 dark:text-[#cbd5e1]"
              >
                New selling price
              </label>

              <div className="flex h-11 items-center overflow-hidden rounded-xl border border-gray-200 bg-white transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10 dark:border-white/15 dark:bg-white/[0.04]">
                <span className="flex h-full shrink-0 items-center border-r border-gray-100 bg-gray-50 px-3 text-xs font-semibold text-gray-500 dark:border-white/10 dark:bg-white/[0.035] dark:text-[#9aa6bd]">
                  {money(0).replace(/[\d.,\s]/g, "")}
                </span>

                <input
                  id="new-selling-price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  autoFocus
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                  placeholder="Enter new selling price"
                  disabled={isSaving}
                  className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm font-semibold tabular-nums text-gray-900 outline-none placeholder:font-normal placeholder:text-gray-400 disabled:opacity-60 dark:text-[#e8ecf4]"
                />
              </div>

              {value.trim() !== "" && !isValid && (
                <p className="mt-1.5 text-[11px] text-red-500">
                  Enter a valid price greater than zero.
                </p>
              )}
            </div>

            {/* Live price difference */}
            {hasDifference && (
              <div className="overflow-hidden rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/15 dark:bg-blue-400/[0.055]">
                <div className="flex items-center justify-between border-b border-blue-100/80 px-4 py-2.5 dark:border-blue-400/10">
                  <div>
                    <p className="text-xs font-bold text-gray-800 dark:text-[#e8ecf4]">
                      Price difference
                    </p>

                    <p className="mt-0.5 text-[10px] text-gray-500 dark:text-[#9aa6bd]">
                      Compared with the current selling price
                    </p>
                  </div>

                  <span className="rounded-md bg-white/80 px-2 py-1 text-[10px] font-semibold text-gray-500 dark:bg-white/[0.06] dark:text-gray-400">
                    Live preview
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-[#9aa6bd]">
                      {difference > 0
                        ? "Selling price increase"
                        : "Selling price decrease"}
                    </p>

                    <p
                      className={`mt-1 text-xl font-bold tabular-nums ${
                        difference > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {difference > 0 ? "+" : "-"}
                      {money(Math.abs(difference))}
                    </p>
                  </div>

                  <div
                    className={`flex shrink-0 flex-col items-center justify-center rounded-lg px-3.5 py-2 ${
                      difference > 0
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                        : "bg-red-100 text-red-700 dark:bg-red-400/10 dark:text-red-300"
                    }`}
                  >
                    <p className="text-[9px] font-semibold uppercase tracking-wide opacity-70">
                      Change
                    </p>

                    <p className="mt-0.5 text-sm font-bold tabular-nums">
                      {difference > 0 ? "+" : ""}
                      {differencePct.toFixed(1)}%
                    </p>
                  </div>
                </div>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-gray-500 dark:text-[#9aa6bd]">
              Only the selling price will be updated. Your cost price, stock,
              discounts and other product details will remain unchanged.
            </p>
          </div>

          {/* Fixed footer */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-gray-100 px-5 py-4 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="h-9 rounded-lg border border-gray-200 px-4 text-xs font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-[#cbd5e1] dark:hover:bg-white/[0.06]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!canSave}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#244074] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1d3561] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Updating...
                </>
              ) : (
                "Update price"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PricingSection({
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
  items: PricingInsight[];
  state: AiSectionState<PricingInsight>;
  onDismiss: (id: string) => void;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(
    `your last ${PRICING_WEEKS} weeks of sales`,
  );

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  const queryClient = useQueryClient();
  const dismissPricing = useDismissPricingSuggestion();
  const completePricingAction = useCompleteInsightAction();

  const { data: availableDiscounts = [], isLoading: isLoadingDiscounts } =
    useDiscounts();

  // Shared selected insight for both price and discount workflows.
  const [selectedItem, setSelectedItem] = useState<PricingInsight | null>(null);

  const [selectedPriceAction, setSelectedPriceAction] =
    useState<PricingAction | null>(null);

  const [selectedDiscountAction, setSelectedDiscountAction] =
    useState<PricingAction | null>(null);

  const [completedActionKeys, setCompletedActionKeys] = useState<Set<string>>(
    () => new Set(),
  );

  // Selling-price modal state.
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const priceModalCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const [priceDraft, setPriceDraft] = useState("");
  const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);

  // Assigned-discount modal state.
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const discountModalCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const [assignedDiscounts, setAssignedDiscounts] = useState<Discount[]>([]);
  const [isLoadingAssignedDiscounts, setIsLoadingAssignedDiscounts] =
    useState(false);
  const [isRemovingDiscount, setIsRemovingDiscount] = useState(false);

  useEffect(
    () => () => {
      if (priceModalCloseTimer.current) {
        clearTimeout(priceModalCloseTimer.current);
      }

      if (discountModalCloseTimer.current) {
        clearTimeout(discountModalCloseTimer.current);
      }
    },
    [],
  );

  const isActionAlreadyCompleted = (
    item: PricingInsight,
    action: PricingAction,
  ) =>
    action.status === "completed" ||
    completedActionKeys.has(`${item.id}:${action.actionId}`);

  const handleOpenPriceModal = (
    item: PricingInsight,
    action: PricingAction,
  ) => {
    if (
      !item.facts.productId ||
      action.type !== "pricing" ||
      action.suggestedPrice === null
    ) {
      return;
    }

    if (isActionAlreadyCompleted(item, action)) return;

    if (priceModalCloseTimer.current) {
      clearTimeout(priceModalCloseTimer.current);
      priceModalCloseTimer.current = null;
    }

    setSelectedItem(item);
    setSelectedPriceAction(action);
    setPriceDraft(String(action.suggestedPrice));
    setPriceModalOpen(true);
  };

  const handleClosePriceModal = (force = false) => {
    if (isUpdatingPrice && !force) return;

    setPriceModalOpen(false);

    if (priceModalCloseTimer.current) {
      clearTimeout(priceModalCloseTimer.current);
    }

    priceModalCloseTimer.current = setTimeout(() => {
      setSelectedItem(null);
      setSelectedPriceAction(null);
      setPriceDraft("");
      priceModalCloseTimer.current = null;
    }, 350);
  };

  const handleOpenDiscountModal = async (
    item: PricingInsight,
    action: PricingAction,
  ) => {
    const productId = item.facts.productId;

    if (!productId || action.type !== "discount") return;
    if (isActionAlreadyCompleted(item, action)) return;

    if (isRemovingDiscount) return;

    if (isLoadingDiscounts) {
      toast("Discount information is still loading. Please try again.");
      return;
    }

    if (discountModalCloseTimer.current) {
      clearTimeout(discountModalCloseTimer.current);
      discountModalCloseTimer.current = null;
    }

    setSelectedItem(item);
    setSelectedDiscountAction(action);
    setAssignedDiscounts([]);
    setIsLoadingAssignedDiscounts(true);
    setDiscountModalOpen(true);

    try {
      // Fetch the latest product assignments instead of relying on
      // potentially stale product data already held by the page.
      const products = await fetchProductsListClient();

      const product = products.find((candidate) => candidate.id === productId);

      if (!product) {
        throw new Error(
          "This product could not be found. Refresh the insights and try again.",
        );
      }

      const assignedIds: string[] = product.discounts ?? [];

      const matchingDiscounts = availableDiscounts.filter((discount) =>
        assignedIds.includes(discount._id),
      );

      setAssignedDiscounts(matchingDiscounts);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to load the product's assigned discounts.",
      );
    } finally {
      setIsLoadingAssignedDiscounts(false);
    }
  };

  const handleCloseDiscountModal = (force = false) => {
    if (isRemovingDiscount && !force) return;

    setDiscountModalOpen(false);

    if (discountModalCloseTimer.current) {
      clearTimeout(discountModalCloseTimer.current);
    }

    discountModalCloseTimer.current = setTimeout(() => {
      setSelectedItem(null);
      setSelectedDiscountAction(null);
      setAssignedDiscounts([]);
      discountModalCloseTimer.current = null;
    }, 350);
  };

  const handleDismiss = async (suggestionId: string) => {
    if (dismissPricing.isPending) return;

    try {
      await dismissPricing.mutateAsync({
        kind,
        id: periodId,
        promptVersion,
        suggestionId,
      });

      // Update the parent's local dismissed state only after persistence.
      onDismiss(suggestionId);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to dismiss pricing suggestion.",
      );
    }
  };

  const persistPricingAction = async ({
    item,
    actionId,
    actionType,
    previousValue,
    appliedValue,
  }: {
    item: PricingInsight;
    actionId: "primary" | "secondary";
    actionType: "price-updated" | "discount-removed";
    previousValue?: number;
    appliedValue?: number;
  }): Promise<boolean> => {
    const productId = item.facts.productId;

    if (!productId) return false;

    try {
      await completePricingAction.mutateAsync({
        kind,
        id: periodId,
        section: "pricing",
        promptVersion,
        suggestionId: item.id,
        actionId,
        actionType,
        expectedActionCount: item.actions.length as 1 | 2,
        productId,
        ...(item.facts.variantId ? { variantId: item.facts.variantId } : {}),
        ...(previousValue !== undefined ? { previousValue } : {}),
        ...(appliedValue !== undefined ? { appliedValue } : {}),
      });

      return true;
    } catch (error) {
      console.error("[pricing-insights] Failed to persist action:", error);
      return false;
    }
  };

  const handleRemoveDiscount = async (discountId: string) => {
    if (
      !selectedItem ||
      !selectedDiscountAction ||
      selectedDiscountAction.type !== "discount" ||
      isRemovingDiscount
    ) {
      return;
    }

    const productId = selectedItem.facts.productId;

    if (!productId) {
      toast.error("Product could not be identified.");
      return;
    }

    const discountToRemove = assignedDiscounts.find(
      (discount) => discount._id === discountId,
    );

    if (!discountToRemove) {
      toast.error("This discount is no longer assigned to the product.");
      return;
    }

    setIsRemovingDiscount(true);

    try {
      // Remove only the discount selected by the owner.
      await removeProductDiscounts(productId, [discountId]);

      // Reflect the successful API operation in the modal immediately.
      setAssignedDiscounts((previous) =>
        previous.filter((discount) => discount._id !== discountId),
      );

      // Mark this exact action as completed locally.
      setCompletedActionKeys((previous) => {
        const next = new Set(previous);
        next.add(`${selectedItem.id}:${selectedDiscountAction.actionId}`);
        return next;
      });

      // Persist completion against the correct primary/secondary action.
      const actionSaved = await persistPricingAction({
        item: selectedItem,
        actionId: selectedDiscountAction.actionId,
        actionType: "discount-removed",
      });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: productKeys.lists(),
        }),
        queryClient.invalidateQueries({
          queryKey: productKeys.detail(productId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["products-list"],
        }),
      ]);

      toast.success(
        `${discountToRemove.name} removed from ${selectedItem.facts.name}.`,
      );

      if (!actionSaved) {
        toast.error(
          "Discount removed, but the insight action status could not be saved.",
        );
      }

      handleCloseDiscountModal(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to remove the assigned discount.",
      );
    } finally {
      setIsRemovingDiscount(false);
    }
  };

  const handleUpdatePrice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedItem || !selectedPriceAction || isUpdatingPrice) return;

    const productId = selectedItem.facts.productId;
    const newPrice = Number(priceDraft);
    const currentPrice = selectedItem.facts.price;

    if (!productId) {
      toast.error("Product could not be identified.");
      return;
    }

    if (!priceDraft.trim() || !Number.isFinite(newPrice) || newPrice <= 0) {
      toast.error("Please enter a valid selling price.");
      return;
    }

    if (Math.abs(newPrice - currentPrice) < 0.000001) {
      toast.error("The new price is the same as the current price.");
      return;
    }

    setIsUpdatingPrice(true);

    try {
      if (selectedItem.facts.variantId) {
        const variantId = selectedItem.facts.variantId;

        // Always fetch the latest complete variant configuration.
        const config = await fetchProductVariant(productId);

        const targetExists = config.variantItems.some(
          (variant) => variant._id === variantId,
        );

        if (!targetExists) {
          throw new Error(
            "This variant no longer exists. Refresh the pricing insights and try again.",
          );
        }

        // Change only the selected variant's price.
        const updatedVariantItems = config.variantItems.map((variant) =>
          variant._id === variantId ? { ...variant, price: newPrice } : variant,
        );

        await updateProductVariant(productId, {
          options: config.options,
          variantItems: updatedVariantItems,
        });
      } else {
        // Keep the existing regular product update behavior.
        await updateProduct(productId, {
          price: newPrice,
        });
      }

      setCompletedActionKeys((previous) => {
        const next = new Set(previous);
        next.add(`${selectedItem.id}:${selectedPriceAction.actionId}`);
        return next;
      });

      const actionSaved = await persistPricingAction({
        item: selectedItem,
        actionId: selectedPriceAction.actionId,
        actionType: "price-updated",
        previousValue: currentPrice,
        appliedValue: newPrice,
      });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: productKeys.lists(),
        }),
        queryClient.invalidateQueries({
          queryKey: productKeys.detail(productId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["products-list"],
        }),
      ]);

      toast.success(`${selectedItem.facts.name} price updated successfully.`);

      if (!actionSaved) {
        toast.error(
          "Price updated, but the insight status could not be saved.",
        );
      }

      handleClosePriceModal(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update price.",
      );
    } finally {
      setIsUpdatingPrice(false);
    }
  };

  return (
    <section>
      <SectionHeader
        icon={Tags}
        iconClassName="bg-emerald-50 text-emerald-600 dark:text-emerald-300 dark:bg-emerald-400/10"
        title="Pricing Opportunities"
        subtitle={`Price changes, discounts and margins from ${windowText}`}
        info={{
          heading: "How to read these",
          body: `Each card compares what an item earns now against what it earned over ${windowText}. The suggested price is an estimate from your own sales, not a promise — nothing changes until you set it yourself.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <>
                <SectionRefreshButton
                  state={state}
                  textClassName="text-emerald-600 hover:bg-emerald-100 border-emerald-300 hover:border-emerald-400 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-400/20 dark:border-emerald-400/40 dark:text-emerald-300"
                />

                <SectionMoreButton
                  state={state}
                  textClassName="border-indigo-300 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-400/20"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => setIsBodyExpanded((previous) => !previous)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
              title={isBodyExpanded ? "Collapse section" : "Expand section"}
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#e2e6ed] bg-white p-2 text-[#737b89] transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 dark:border-[#293750] dark:bg-[#182338] dark:text-[#aab4c4] dark:hover:border-emerald-400/40 dark:hover:bg-emerald-400/10 dark:hover:text-emerald-300"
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
            <div className="mt-4 overflow-hidden rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-4 pb-3 pt-4 dark:border-emerald-400/20 dark:from-emerald-400/[0.08] dark:via-[#182338] dark:to-teal-400/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Let&rsquo;s build stronger pricing insights
                </p>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-emerald-200/70 pt-3 dark:border-emerald-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                    Ways to improve future pricing analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/70 pt-3 dark:border-emerald-400/15">
                <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/70">
                  Better sales and cost data leads to smarter pricing decisions
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <BadgePercent size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`No sales in ${windowText} to judge prices from.`}
              nothingFlaggedMessage="Your prices, discounts and margins look healthy. Nothing to change right now."
              emptyMessage="No price changes suggested right now."
            >
              <CardGrid>
                {items.map((item) => (
                  <PricingCard
                    key={item.id}
                    item={item}
                    onDismiss={(id) => void handleDismiss(id)}
                    onApplyPrice={handleOpenPriceModal}
                    onManageDiscounts={handleOpenDiscountModal}
                    isUpdatingPrice={isUpdatingPrice}
                    isRemovingDiscount={isRemovingDiscount}
                    completedActionKeys={completedActionKeys}
                  />
                ))}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>

      {/* Selling-price drawer */}
      {selectedItem && selectedPriceAction && (
        <UpdateSellingPriceModal
          open={priceModalOpen}
          item={selectedItem}
          action={selectedPriceAction}
          value={priceDraft}
          isSaving={isUpdatingPrice}
          onChange={setPriceDraft}
          onClose={handleClosePriceModal}
          onSubmit={handleUpdatePrice}
        />
      )}

      {/* Assigned-discount drawer */}
      {selectedItem && selectedDiscountAction && (
        <ManageDiscountModal
          open={discountModalOpen}
          productName={selectedItem.facts.name}
          discounts={assignedDiscounts}
          isLoading={isLoadingAssignedDiscounts}
          isRemoving={isRemovingDiscount}
          onClose={handleCloseDiscountModal}
          onRemove={handleRemoveDiscount}
        />
      )}
    </section>
  );
}
