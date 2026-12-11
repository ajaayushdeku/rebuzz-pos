"use client";

import { useState } from "react";
import { Target, Pencil, Loader2, Check, X, Save } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import {
  fetchTargetProgress,
  setTargets,
  type TargetPeriod,
  type ProgressStatus,
  type SetTargetsPayload,
} from "@/services/apiTarget.client";
import { CHART_PALETTE, ChartCard, PillSwitch } from "../chartCard";

const TABS: { label: string; value: TargetPeriod }[] = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
];

const PERIOD_LABEL: Record<TargetPeriod, string> = {
  daily: "Daily sales goal (today)",
  weekly: "Weekly sales goal (this week)",
  monthly: "Monthly sales goal (this month)",
};

// Status is authoritative from the backend — never recomputed on the client.
// (This is the fix for the old divide-by-zero bug that showed "Behind",
// "0% achieved" and "surpassed 🎉" all at once when the goal was 0.)
const STATUS_BADGE: Record<
  ProgressStatus,
  { label: string; className: string }
> = {
  no_target: {
    label: "Set a goal",
    className:
      "bg-gray-50 text-gray-500 border-gray-200 dark:bg-white/5 dark:border-white/15 dark:text-[#9aa6bd]",
  },
  behind: {
    label: "Behind target",
    className:
      "bg-red-50 text-red-600 border-red-200 dark:bg-red-400/10 dark:border-red-400/25 dark:text-red-300",
  },
  on_track: {
    label: "On track",
    className:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-400/10 dark:border-blue-400/25 dark:text-[#a8c4ee]",
  },
  surpassed: {
    label: "Surpassed",
    className:
      "bg-green-50 text-green-700 border-green-200 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-300",
  },
};

// The bar's fill carries the same meaning as the badge: red behind, blue on
// track, green past the goal.
const STATUS_BAR: Record<ProgressStatus, string> = {
  no_target: "#bdc1c6",
  behind: "#ea4335",
  on_track: CHART_PALETTE.blue,
  surpassed: "#34a853",
};

/** Build the PUT /target body for editing the active period's goal. */
function buildSetPayload(
  period: TargetPeriod,
  amount: number,
): SetTargetsPayload {
  if (period === "daily") return { dailyTarget: amount };
  if (period === "weekly") return { weeklyTarget: amount };
  const now = new Date();
  return {
    monthly: {
      year: now.getFullYear(),
      targets: [{ month: now.getMonth() + 1, amount }],
    },
  };
}

export default function TargetTrackerCard() {
  const { currency } = useCurrency();
  const queryClient = useQueryClient();
  const [activePeriod, setActivePeriod] = useState<TargetPeriod>("weekly");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const fmt = (v: number) =>
    formatCurrencySymbol(v, currency.symbol, currency.locale);

  // ── Progress (single source of truth from the API) ──
  const {
    data: progress,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["target-progress", activePeriod],
    queryFn: () => fetchTargetProgress(activePeriod),
    staleTime: 60 * 1000,
  });

  // ── Saving a new goal (admin only upstream — 403 otherwise) ──
  const { mutate: saveGoal, isPending: saving } = useMutation({
    mutationFn: (amount: number) =>
      setTargets(buildSetPayload(activePeriod, amount)),
    onSuccess: () => {
      toast.success("Target updated");
      setEditing(false);
      // Refresh every period's progress + any saved-target / overview readers.
      queryClient.invalidateQueries({ queryKey: ["target-progress"] });
      queryClient.invalidateQueries({ queryKey: ["target"] });
      queryClient.invalidateQueries({ queryKey: ["target-monthly-overview"] });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to update target",
      );
    },
  });

  const target = progress?.target ?? 0;
  const achieved = progress?.achieved ?? 0;
  const remaining = progress?.remaining ?? 0;
  const status: ProgressStatus = progress?.progressStatus ?? "no_target";
  const hasTarget = status !== "no_target";
  const pct =
    progress?.percentAchieved != null
      ? Math.min(100, Math.round(progress.percentAchieved))
      : 0;

  const badge = STATUS_BADGE[status];

  const startEdit = () => {
    setDraft(target > 0 ? String(target) : "");
    setEditing(true);
  };

  const commitEdit = () => {
    const parsed = Math.max(0, Number(draft) || 0);
    saveGoal(parsed);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft("");
  };

  return (
    <ChartCard
      icon={Target}
      title="Target tracker"
      info={{
        heading: "Reading this card",
        // Worked out by the target controller's progress endpoint.
        body: "The big figure is what your bills have taken so far this day, week or month, set against the goal saved for it. On track means you are at or ahead of where an even pace through the period would put you; behind means you are short of it. Click the goal to change it.",
      }}
      subtitle="Monitor daily, weekly, and monthly sales progress against goals"
      className="h-full select-none"
    >
      {/* Period tabs — full width, as before: everything below follows them */}
      <div className="mb-6">
        <PillSwitch
          label="Target period"
          variant="blue"
          size="full"
          options={TABS}
          value={activePeriod}
          onChange={(period) => {
            setActivePeriod(period);
            setEditing(false);
          }}
        />
      </div>

      {/* Goal label + badge */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] text-[#5f6368] dark:text-[#a9b4c7]">
          {PERIOD_LABEL[activePeriod]}
        </p>
        {!isLoading && !isError && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
          >
            {badge.label}
          </span>
        )}
      </div>

      {/* Actual value */}
      {isLoading ? (
        <div className="mb-4 h-9 w-32 animate-pulse rounded-md bg-[#f1f3f4] dark:bg-white/10" />
      ) : (
        <p className="mb-4 text-3xl font-normal tracking-wide text-[#3c4043] dark:text-[#e8ecf4]">
          {fmt(achieved)}
        </p>
      )}

      {isError && (
        <p className="-mt-3 mb-3 text-[11px] text-red-500 dark:text-red-400">
          Couldn&apos;t load target progress. Please try again.
        </p>
      )}

      {/* Progress bar + editable goal */}
      <div className="mb-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-[#5f6368] dark:text-[#a9b4c7]">
          <span className="shrink-0 font-medium">
            {hasTarget ? `${pct}% achieved` : "No goal set"}
          </span>

          <button
            type="button"
            onClick={startEdit}
            disabled={isLoading || isError}
            title="Click to edit target"
            className="inline-flex items-center gap-1 tracking-wide transition-colors hover:text-[#3c4043] disabled:opacity-50 dark:hover:text-[#e8ecf4]"
          >
            {hasTarget ? `Goal: ${fmt(target)}` : "Set a goal"}
            <Pencil size={11} className="opacity-50" />
          </button>
        </div>

        {/* % bar — always shown when a goal exists, including in edit mode */}
        {hasTarget && (
          <div className="h-2 overflow-hidden rounded-full bg-[#e8eaed] dark:bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${pct}%`, backgroundColor: STATUS_BAR[status] }}
            />
          </div>
        )}
      </div>

      {/* Remaining / progress detail */}
      <div className="flex items-center justify-between border-t pt-3 text-xs border-[#e8eaed] dark:border-white/10">
        <span className="text-[#5f6368] dark:text-[#a9b4c7]">
          {!hasTarget ? (
            <span className="text-[#9aa0a6] dark:text-[#9aa6bd]">
              Set a goal to start tracking progress
            </span>
          ) : status === "surpassed" ? (
            <span className="font-semibold text-green-600 dark:text-emerald-400">
              Target surpassed 🎉
            </span>
          ) : (
            <div className="flex flex-col sm:flex-row items-start gap-1">
              <span className="font-semibold tracking-wide text-[#3c4043] dark:text-[#e8ecf4]">
                {fmt(remaining)}
              </span>{" "}
              remaining to hit target
            </div>
          )}
        </span>
        {hasTarget && (
          <span className="flex flex-col sm:flex-row items-end gap-1 font-medium tracking-wide text-[#9aa0a6] dark:text-[#9aa6bd]">
            {fmt(achieved)} of {fmt(target)}
          </span>
        )}
      </div>

      {editing && (
        <section className="mt-5 rounded-2xl bg-white py-3 dark:bg-[#161d2e] sm:py-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#244074]/[0.07] dark:bg-blue-400/10">
                <span
                  aria-hidden
                  className="absolute inset-1.5 rounded-full border border-dashed border-[#244074]/30 dark:border-blue-300/30"
                />
                <Target
                  size={19}
                  strokeWidth={1.9}
                  className="relative text-[#244074] dark:text-blue-300"
                />
              </div>

              <div className="min-w-0">
                <h4 className="text-sm font-bold tracking-tight text-[#263246] dark:text-[#edf2fc] sm:text-[15px]">
                  Set your {activePeriod} sales goal
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#7b8798] dark:text-[#a9b4c7]">
                  Define a target and keep track of your sales progress.
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-[#244074]/[0.06] px-2.5 py-1 text-[10px] font-semibold capitalize tracking-wide text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
              {activePeriod} goal
            </span>
          </div>

          {/* Form */}
          <form
            className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8"
            onSubmit={(e) => {
              e.preventDefault();
              commitEdit();
            }}
          >
            <label className="group block min-w-0 flex-1">
              <span className="mb-1 block text-xs font-medium text-[#68758a] dark:text-[#a9b4c7]">
                Target amount
              </span>

              <span className="relative flex items-baseline gap-2 pb-2.5">
                <span className="text-xl font-medium text-[#a0a9b8] transition-colors group-focus-within:text-[#244074] dark:text-[#738096] dark:group-focus-within:text-blue-300">
                  {currency.symbol}
                </span>

                <input
                  type="number"
                  min={0}
                  value={draft}
                  autoFocus
                  disabled={saving}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                    if (e.key === "Escape") cancelEdit();
                  }}
                  onWheelCapture={(e) => e.currentTarget.blur()}
                  placeholder="0"
                  aria-label={`${activePeriod} sales goal amount`}
                  className="w-full min-w-0 appearance-none bg-transparent text-2xl font-semibold tabular-nums text-[#263246] outline-none placeholder:text-[#d3d9e4] disabled:opacity-50 dark:text-[#edf2fc] dark:placeholder:text-[#4a566b] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]"
                />

                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-px bg-[#e3e7ee] dark:bg-white/15"
                />
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#244074] to-blue-500 transition-transform duration-300 ease-out group-focus-within:scale-x-100 motion-reduce:transition-none"
                />
              </span>
            </label>

            {/* Actions */}
            <div className="flex items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={cancelEdit}
                disabled={saving}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-medium text-[#68758a] transition-colors hover:bg-[#f1f3f4] hover:text-[#263246] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244074]/30 disabled:opacity-50 dark:text-[#a9b4c7] dark:hover:bg-white/10 dark:hover:text-white sm:flex-none"
              >
                <X size={14} />
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-[#244074] px-4 text-xs font-semibold text-white shadow-sm shadow-[#244074]/20 transition hover:bg-[#1c345f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244074]/40 focus-visible:ring-offset-2 active:scale-[0.97] disabled:cursor-wait disabled:opacity-60 disabled:active:scale-100 motion-reduce:transition-none dark:focus-visible:ring-offset-[#161d2e] sm:flex-none"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                {saving ? "Saving…" : "Save goal"}
              </button>
            </div>
          </form>
        </section>
      )}
    </ChartCard>
  );
}
