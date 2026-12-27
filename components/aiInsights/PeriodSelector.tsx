"use client";

import { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  HeartHandshake,
  LayoutGrid,
  Loader2,
  PackageSearch,
  SlidersHorizontal,
  Tags,
  Trophy,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
  PackageX,
} from "lucide-react";

import { FilterSelect } from "@/components/ui/FilterSelect";
import { usePeriodList } from "@/hooks/usePeriodInsights";
import type { PeriodKind } from "@/services/apiPeriodInsights.client";

const SECTION_FILTERS: {
  id: string;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "all", label: "All", icon: LayoutGrid },
  { id: "retention", label: "Retention", icon: HeartHandshake },
  { id: "menu-suggestions", label: "Menu", icon: UtensilsCrossed },
  { id: "slow-items", label: "Slow Items", icon: PackageSearch },
  { id: "no-sales-items", label: "No Sales Items", icon: PackageX },
  { id: "pricing", label: "Pricing", icon: Tags },
  { id: "hour-playbook", label: "Hourly", icon: Clock },
  { id: "sales-recommendations", label: "Sales", icon: BarChart3 },
  { id: "top-items", label: "Top Items", icon: Trophy },
  { id: "staffing", label: "Staffing", icon: UsersRound },
  { id: "festival-prep", label: "Festival Prep", icon: CalendarDays },
];

const FILTER_ACCENTS: Record<string, { active: string; inactive: string }> = {
  retention: {
    active:
      "border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600",
    inactive:
      "border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/15",
  },
  "menu-suggestions": {
    active:
      "border-pink-600 bg-pink-600 text-white dark:border-pink-500 dark:bg-pink-600",
    inactive:
      "border-pink-200 bg-pink-50 text-pink-600 hover:bg-pink-100 dark:border-pink-500/20 dark:bg-pink-500/10 dark:text-pink-400 dark:hover:bg-pink-500/15",
  },
  "slow-items": {
    active:
      "border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-600",
    inactive:
      "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/15",
  },
  "no-sales-items": {
    active:
      "border-fuchsia-600 bg-fuchsia-600 text-white dark:border-fuchsia-400 dark:bg-fuchsia-600",
    inactive:
      "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-600 hover:bg-fuchsia-100 dark:border-fuchsia-500/20 dark:bg-fuchsia-500/10 dark:text-fuchsia-400 dark:hover:bg-fuchsia-500/15",
  },
  pricing: {
    active:
      "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-600",
    inactive:
      "border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/15",
  },
  "hour-playbook": {
    active:
      "border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-600",
    inactive:
      "border-violet-200 bg-violet-50 text-violet-600 hover:bg-violet-100 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-400 dark:hover:bg-violet-500/15",
  },
  "sales-recommendations": {
    active:
      "border-cyan-600 bg-cyan-600 text-white dark:border-cyan-500 dark:bg-cyan-600",
    inactive:
      "border-cyan-200 bg-cyan-50 text-cyan-600 hover:bg-cyan-100 dark:border-cyan-500/20 dark:bg-cyan-500/10 dark:text-cyan-400 dark:hover:bg-cyan-500/15",
  },
  "top-items": {
    active:
      "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-600",
    inactive:
      "border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-400 dark:hover:bg-indigo-500/15",
  },
  staffing: {
    active:
      "border-orange-600 bg-orange-600 text-white dark:border-orange-500 dark:bg-orange-600",
    inactive:
      "border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/15",
  },
  "festival-prep": {
    active:
      "border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-600",
    inactive:
      "border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/15",
  },
};

const PERIOD_ICONS: Record<PeriodKind, LucideIcon> = {
  month: CalendarDays,
  quarter: CalendarRange,
  year: Calendar,
};

const DEFAULT_KINDS: {
  kind: PeriodKind;
  label: string;
  icon: LucideIcon;
}[] = [
  { kind: "month", label: "Monthly", icon: CalendarDays },
  { kind: "quarter", label: "Quarterly", icon: CalendarRange },
  { kind: "year", label: "Yearly", icon: Calendar },
];

export default function PeriodSelector({
  kind,
  periodId,
  onChange,
  showControls,
  onToggleControls,
  activeSection,
  onSectionChange,
}: {
  kind: PeriodKind;
  periodId: string | null;
  onChange: (next: { kind: PeriodKind; periodId: string }) => void;
  showControls: boolean;
  onToggleControls: () => void;
  activeSection: string;
  onSectionChange: (section: string) => void;
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const { data, isLoading, isError } = usePeriodList(kind);

  const periods = data?.periods ?? [];
  const current = periods.find((p) => p.id === periodId) ?? periods[0];
  const total = data?.totalSections ?? 0;

  const kinds = data?.kinds?.length ? data.kinds : DEFAULT_KINDS;

  // Generation status is attached to each period option.
  const options = periods.map((period) => {
    const generated = period.generatedSections;
    const isReady = total > 0 && generated >= total;

    return {
      value: period.id,
      label: period.label,
      suffix: isReady ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <Check className="h-3 w-3" aria-hidden />
          Ready
        </span>
      ) : generated > 0 ? (
        <span className="shrink-0 text-[11px] font-medium tabular-nums text-slate-400 dark:text-[#7b869b]">
          {total > 0 ? `${generated}/${total}` : `${generated} generated`}
        </span>
      ) : (
        <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-[#7b869b]">
          Not generated
        </span>
      ),
    };
  });

  const allGenerated =
    !!current && total > 0 && current.generatedSections >= total;

  const toggleCollapsed = () => {
    setIsCollapsed((previous) => !previous);
  };

  return (
    <div className="sticky top-1 z-10 -mx-2 sm:mx-0">
      {/* Date range and generation status */}
      <div className="absolute -top-5 right-0 w-full flex min-w-0 items-center justify-end gap-3 px-2 ">
        {current && (
          <span className="truncate text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
            {current.from} – {current.to}
          </span>
        )}

        <span className="shrink-0 text-[10px] font-medium">
          {isLoading ? (
            <span className="inline-flex items-center gap-1 text-slate-400 dark:text-slate-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              Checking
            </span>
          ) : isError ? (
            <span className="text-rose-500 dark:text-rose-400">
              Unavailable
            </span>
          ) : allGenerated ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
              <Check size={11} strokeWidth={2.5} />
              Complete
            </span>
          ) : current && current.generatedSections > 0 ? (
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {current.generatedSections}/{total} generated
            </span>
          ) : current ? (
            <span className="text-slate-400 dark:text-slate-500">
              Not generated
            </span>
          ) : null}
        </span>
      </div>
      <div className="overflow-visible rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.035)] dark:border-white/[0.08] dark:bg-[#161d2e] dark:shadow-none">
        {/* Compact period controls */}
        <div className="px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
            {/* Period selection */}
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[0.9fr_1.1fr]">
              {/* Period type switcher */}
              <div className="flex h-10 w-full min-w-0 items-center gap-1 rounded-lg border border-slate-200/70 bg-slate-50 p-1 dark:border-white/[0.06] dark:bg-[#101827]">
                {kinds.map((option) => {
                  const active = option.kind === kind;
                  const Icon = PERIOD_ICONS[option.kind];
                  return (
                    <button
                      key={option.kind}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        !active &&
                        onChange({
                          kind: option.kind,
                          periodId: "latest",
                        })
                      }
                      className={`
          inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center
          gap-1.5 truncate whitespace-nowrap rounded-md px-2 py-1.5
          text-[10px] font-semibold transition-all duration-200 sm:text-[11px]
          focus-visible:outline-none focus-visible:ring-2
          focus-visible:ring-blue-400
          ${
            active
              ? "bg-white text-[#244074] shadow-[0_1px_3px_rgba(15,23,42,0.10)] dark:bg-[#293750] dark:text-blue-200 dark:shadow-none"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
          }
        `}
                    >
                      <Icon size={13} strokeWidth={2} className="shrink-0" />
                      <span className="truncate">{option.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Period dropdown and metadata */}
              <div className="flex min-w-0 flex-row items-center gap-2">
                <span
                  aria-hidden
                  className="hidden sm:inline-block h-6.5 w-px shrink-0 bg-gray-200 dark:bg-white/35"
                />
                <div className="relative z-40 w-full min-w-0">
                  <FilterSelect
                    value={current?.id ?? ""}
                    options={options}
                    onChange={(id) => onChange({ kind, periodId: id })}
                    placeholder={isLoading ? "Loading periods…" : "No periods"}
                    disabled={isLoading || options.length === 0}
                    preserveCase
                    ariaLabel="Reporting period"
                    periodSelectorSpread="justify-between"
                    menuClassName="w-max min-w-full sm:w-[280px] sm:min-w-full"
                  />
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex shrink-0 flex-row items-center justify-end gap-2 sm:pt-0">
              {/* Insights settings */}
              <button
                type="button"
                onClick={onToggleControls}
                aria-expanded={showControls}
                aria-label={
                  showControls
                    ? "Hide insights settings"
                    : "Show insights settings"
                }
                title={
                  showControls ? "Hide insights settings" : "Insights settings"
                }
                className={`
                  flex h-8 w-8 items-center justify-center rounded-lg border
                  transition-all duration-200
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
                  ${
                    showControls
                      ? "border-blue-200 bg-blue-50 text-[#244074] dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-[#244074] dark:border-white/10 dark:bg-white/[0.025] dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-blue-300"
                  }
                `}
              >
                <SlidersHorizontal
                  size={12}
                  className={
                    showControls
                      ? "rotate-90 transition-transform duration-200"
                      : "transition-transform duration-200"
                  }
                />
              </button>

              {/* Collapse / expand categories */}
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-expanded={!isCollapsed}
                aria-label={
                  isCollapsed
                    ? "Expand insight categories"
                    : "Collapse insight categories"
                }
                title={
                  isCollapsed
                    ? "Expand insight categories"
                    : "Collapse insight categories"
                }
                className="
                  flex h-8 w-8 items-center justify-center rounded-lg border
                  border-slate-200 bg-white text-slate-500
                  transition-all duration-200
                  hover:border-slate-300 hover:bg-slate-50 hover:text-[#244074]
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
                  dark:border-white/10 dark:bg-white/[0.025] dark:text-slate-400
                  dark:hover:bg-white/[0.06] dark:hover:text-blue-300
                "
              >
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-300 ${
                    isCollapsed ? "" : "rotate-180"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Expandable insight categories */}
        <div
          className={`
            grid transition-[grid-template-rows,opacity]
            duration-300 ease-in-out motion-reduce:transition-none
            ${
              isCollapsed
                ? "grid-rows-[0fr] opacity-0"
                : "grid-rows-[1fr] opacity-100"
            }
          `}
          aria-hidden={isCollapsed}
          inert={isCollapsed}
        >
          <div className="min-h-0 min-w-0 overflow-hidden">
            <div className="  px-3 pb-2  sm:px-4">
              {/* Category filters */}
              <div
                className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto overflow-y-hidden pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden overscroll-x-contain touch-pan-x"
                role="group"
                aria-label="Filter insight sections"
              >
                {SECTION_FILTERS.map((filter) => {
                  const active = activeSection === filter.id;
                  const accent = FILTER_ACCENTS[filter.id];
                  const Icon = filter.icon;

                  return (
                    <button
                      key={filter.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSectionChange(filter.id)}
                      className={`
                        inline-flex shrink-0 cursor-pointer items-center gap-1.5
                        whitespace-nowrap rounded-full border px-2.5 py-1.5
                        text-[10px] font-semibold transition-all duration-200
                        focus-visible:outline-none focus-visible:ring-2
                        focus-visible:ring-blue-400 motion-reduce:transition-none
                        ${
                          filter.id === "all"
                            ? active
                              ? "border-slate-800 bg-slate-800 text-white shadow-sm dark:border-slate-200 dark:bg-slate-100 dark:text-slate-900 dark:shadow-none"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.07]"
                            : active
                              ? accent.active
                              : accent.inactive
                        }
                      `}
                    >
                      <Icon size={13} strokeWidth={2} />
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Date range and generation status */}
      {/* <div className="absolute right-0 w-full flex min-w-0 items-center justify-end gap-3 px-2 pt-0.5">
        {current && (
          <span className="truncate text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
            {current.from} – {current.to}
          </span>
        )}

        <span className="shrink-0 text-[10px] font-medium">
          {isLoading ? (
            <span className="inline-flex items-center gap-1 text-slate-400 dark:text-slate-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              Checking
            </span>
          ) : isError ? (
            <span className="text-rose-500 dark:text-rose-400">
              Unavailable
            </span>
          ) : allGenerated ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
              <Check size={11} strokeWidth={2.5} />
              Complete
            </span>
          ) : current && current.generatedSections > 0 ? (
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {current.generatedSections}/{total} generated
            </span>
          ) : current ? (
            <span className="text-slate-400 dark:text-slate-500">
              Not generated
            </span>
          ) : null}
        </span>
      </div> */}
    </div>
  );
}
