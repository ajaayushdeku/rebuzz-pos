"use client";

import { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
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

  const options = periods.map((period) => {
    const isReady = total > 0 && period.generatedSections >= total;

    const ready =
      period.generatedSections === 0
        ? "not generated"
        : isReady
          ? "ready"
          : `${period.generatedSections} of ${total}`;

    return {
      value: period.id,
      label: `${period.label} · ${ready}`,
      suffix: isReady ? (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <Check className="h-3 w-3" aria-hidden />
          Ready
        </span>
      ) : period.generatedSections > 0 ? (
        <span className="shrink-0 text-[11px] font-medium text-gray-400 dark:text-[#7b869b]">
          {period.generatedSections}/{total}
        </span>
      ) : undefined,
    };
  });

  const DEFAULT_KINDS: { kind: PeriodKind; label: string }[] = [
    { kind: "month", label: "Monthly" },
    { kind: "quarter", label: "Quarterly" },
    { kind: "year", label: "Yearly" },
  ];

  const kinds = data?.kinds?.length ? data.kinds : DEFAULT_KINDS;

  const allGenerated =
    !!current && total > 0 && current.generatedSections >= total;

  const toggleCollapsed = () => {
    // if (!isCollapsed && showControls) {
    //   onToggleControls();
    // }

    setIsCollapsed((previous) => !previous);
  };

  return (
    <div className="sticky top-1 z-10 -mx-2  sm:mx-0">
      <div className="overflow-visible rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#161d2e]">
        {/* Top header */}
        <div className="flex items-center justify-between gap-3 px-3.5 py-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
              <CalendarRange size={17} strokeWidth={1.8} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-[12px] font-semibold text-slate-800 dark:text-slate-100">
                  Analytics history
                </h3>
                <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">
                  Reports
                </span>
              </div>

              <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                {current?.label ??
                  (isLoading ? "Loading periods..." : "No period selected")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* {!isCollapsed && ( */}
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
                  transition-colors
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
                  ${
                    showControls
                      ? "border-blue-200 bg-blue-50 text-[#244074] dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-[#244074] dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-blue-300"
                  }
                `}
            >
              <SlidersHorizontal
                size={14}
                className={
                  showControls
                    ? "rotate-90 transition-transform"
                    : "transition-transform"
                }
              />
            </button>
            {/* )} */}

            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!isCollapsed}
              aria-label={
                isCollapsed
                  ? "Expand period selector"
                  : "Collapse period selector"
              }
              title={
                isCollapsed
                  ? "Expand period selector"
                  : "Collapse period selector"
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/[0.06]"
            >
              <ChevronDown
                size={16}
                className={`transition-transform duration-300 ${
                  isCollapsed ? "" : "rotate-180"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Expandable controls */}
        <div
          className={`
            grid transition-[grid-template-rows,opacity]
            duration-300 ease-in-out motion-reduce:transition-none
            ${isCollapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}
          `}
          aria-hidden={isCollapsed}
          inert={isCollapsed}
        >
          <div className="min-h-0 min-w-0 w-full overflow-visible">
            {/* Period controls */}
            <div className="w-full min-w-0 border-t border-slate-100 px-3.5 py-3 dark:border-white/[0.07] sm:px-4">
              <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                  Reporting period
                </span>

                {current && (
                  <span className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {current.from} – {current.to}
                  </span>
                )}
              </div>

              <div className="grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 sm:items-center">
                {/* Period type */}
                <div className="flex h-10 w-full min-w-0 items-center gap-0.5 rounded-lg bg-slate-100 p-1 dark:bg-[#101827]">
                  {kinds.map((option) => {
                    const active = option.kind === kind;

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
                min-w-0 flex-1 cursor-pointer truncate whitespace-nowrap
                rounded-md px-1.5 py-2 text-[10px] font-semibold
                transition-all duration-200 sm:px-2 sm:text-[11px]
                ${
                  active
                    ? "bg-white text-[#244074] shadow-sm dark:bg-[#293750] dark:text-blue-200"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                }
              `}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                {/* Period dropdown */}
                <div className="relative z-40 w-full min-w-0">
                  <FilterSelect
                    value={current?.id ?? ""}
                    options={options}
                    onChange={(id) => onChange({ kind, periodId: id })}
                    placeholder={isLoading ? "Loading…" : "No periods"}
                    disabled={isLoading || options.length === 0}
                    preserveCase
                    ariaLabel="Period"
                    periodSelectorSpread="justify-between"
                    menuClassName="w-max min-w-full sm:w-[280px] sm:min-w-full"
                  />
                </div>
              </div>
            </div>

            {/* Section filters */}
            <div className="w-full min-w-0 border-t border-slate-100 px-3.5 py-3 dark:border-white/[0.07] sm:px-4">
              <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                  Insight categories
                </span>

                <span className="shrink-0 text-[9px] text-slate-400 dark:text-slate-500">
                  {activeSection === "all"
                    ? "Showing all"
                    : SECTION_FILTERS.find((item) => item.id === activeSection)
                        ?.label}
                </span>
              </div>

              <div
                className="flex w-full min-w-0 max-w-full items-center gap-1.5 overflow-x-auto overflow-y-hidden pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden overscroll-x-contain touch-pan-x"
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
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap cursor-pointer rounded-full border px-3 py-1.5 text-[10px] font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 motion-reduce:transition-none ${
                        filter.id === "all"
                          ? active
                            ? "border-slate-800 bg-slate-800 text-white dark:border-slate-200 dark:bg-slate-100 dark:text-slate-900"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.07]"
                          : active
                            ? accent.active
                            : accent.inactive
                      }
`}
                    >
                      <Icon size={12} strokeWidth={2} />
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Generation status */}
            <div className="flex w-full min-w-0 items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.02] sm:px-4">
              <div className="flex min-w-0 items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                {isLoading ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                ) : (
                  <CalendarRange className="h-3 w-3 shrink-0 text-slate-400" />
                )}

                <span className="truncate">
                  {isError
                    ? "Periods could not be loaded"
                    : current
                      ? `${current.from} – ${current.to}`
                      : "No period selected"}
                </span>
              </div>

              {allGenerated ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <Check size={11} />
                  Complete
                </span>
              ) : current && current.generatedSections > 0 && total > 0 ? (
                <span className="shrink-0 text-[9px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                  {current.generatedSections}/{total} generated
                </span>
              ) : (
                <span className="shrink-0 text-[9px] text-slate-400 dark:text-slate-500">
                  Not generated
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
