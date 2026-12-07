/**
 * Loading skeleton for the Employee Detail page.
 *
 * That page is a client page that gates once on its own `loading` flag (no
 * Suspense), so this mirrors the real card stack rather than replacing the whole
 * screen with a spinner.
 */

import { StatCardSkeleton } from "@/components/ui/StatCard";
import { STAT_ROW } from "@/components/dashboardComponents/overviewDash/statRow";

/** Title + subtitle stack, matching <ComponentHeader />. */
function HeaderSkeleton({
  titleWidth = "w-44",
  subWidth = "w-64",
  showIcon = true,
}: {
  titleWidth?: string;
  subWidth?: string;
  showIcon?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-gray-100 pb-4 dark:border-white/10">
      {showIcon && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50/70 dark:border-blue-400/10 dark:bg-blue-400/10">
          <div className="h-4 w-4 rounded bg-gray-300 dark:bg-white/15" />
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-2">
        <div
          className={`h-4 ${titleWidth} max-w-full rounded bg-gray-200 dark:bg-white/15`}
        />
        <div
          className={`h-3 ${subWidth} max-w-full rounded bg-gray-100 dark:bg-white/10`}
        />
      </div>
    </div>
  );
}

const BAR_HEIGHTS = [58, 82, 46, 90, 68, 74, 52];

function BarsSkeleton() {
  return (
    <div className="w-full h-full flex items-end gap-2 pt-4">
      {BAR_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className="flex-1 bg-gray-100 rounded-t dark:bg-white/10"
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  );
}

/**
 * Matches <StatsCardGrid /> — a labelled band of metric tiles, swipeable on a
 * phone and a 4-up grid from `lg`.
 *
 * It renders StatCardSkeleton rather than its own tiles: this stood in for the
 * grid with hand-copied classes that had drifted from it (a `rounded-xl` to the
 * card's `rounded-2xl`, a sub-line the card does not have), so the page moved
 * when the data landed — which is the one thing a skeleton exists to prevent.
 */
export function StatsCardGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mb-6">
      <div className="mb-2.5 h-2.5 w-16 animate-pulse rounded bg-gray-100 dark:bg-white/10" />
      <div className={STAT_ROW}>
        {Array.from({ length: count }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/** Generic list/table card used for the shifts, bills and invoice sections. */
export function StaffDetailListSkeleton({
  rows = 4,
  titleWidth = "w-40",
  rounded = "rounded-xl",
}: {
  rows?: number;
  titleWidth?: string;
  rounded?: string;
}) {
  return (
    <div
      className={`overflow-hidden border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#161d2e] ${rounded}`}
    >
      <div className="mb-4">
        <HeaderSkeleton titleWidth={titleWidth} />
      </div>

      {/* Column headers */}
      <div className="flex items-center gap-3 border-b border-gray-100 pb-3 dark:border-white/10">
        {["w-10", "w-24", "w-20", "w-20", "w-16"].map((w, i) => (
          <div
            key={i}
            className={`h-3 ${w} rounded bg-gray-100 ${i === 0 ? "" : "flex-1"} dark:bg-white/10`}
          />
        ))}
      </div>

      {/* Rows */}
      <div>
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 border-b border-gray-50 py-3 last:border-0 dark:border-white/5"
          >
            <div className="h-3 w-10 rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-3 max-w-[8rem] flex-1 rounded bg-gray-200 dark:bg-white/15" />
            <div className="h-3 max-w-[6rem] flex-1 rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-3 max-w-[6rem] flex-1 rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-5 w-16 rounded-full bg-gray-100 dark:bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Full content skeleton for the Employee Detail page (header excluded). */
export function StaffDetailSkeleton() {
  return (
    <>
      <StatsCardGridSkeleton />

      <div className="flex flex-col gap-6">
        {/* Weekly sales + performance radar */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Weekly sales */}
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white animate-pulse shadow-sm dark:border-white/10 dark:bg-[#161d2e]">
            <div className="px-5 pt-5">
              <HeaderSkeleton titleWidth="w-36" subWidth="w-52" />
            </div>

            <div className="h-56 px-5 pb-4">
              <BarsSkeleton />
            </div>
          </div>

          {/* Performance radar */}
          <div className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white animate-pulse shadow-sm dark:border-white/10 dark:bg-[#161d2e]">
            <div className="px-5 pt-5">
              <HeaderSkeleton titleWidth="w-40" subWidth="w-48" />
            </div>

            <div className="flex h-56 items-center justify-center">
              <div className="size-44 rounded-full border-[18px] border-gray-100 dark:border-white/10" />
            </div>
          </div>
        </div>

        {/* Top items */}
        <StaffDetailListSkeleton rows={5} titleWidth="w-36" />

        {/* Shifts */}
        <StaffDetailListSkeleton
          rows={4}
          titleWidth="w-32"
          rounded="rounded-2xl"
        />

        {/* Bills */}
        <StaffDetailListSkeleton rows={4} titleWidth="w-28" />
      </div>

      {/* Invoices */}
      <div className="mt-6">
        <StaffDetailListSkeleton rows={4} titleWidth="w-36" />
      </div>
    </>
  );
}
