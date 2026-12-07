/**
 * Loading skeletons for the Employee Performance dashboard.
 * Uses a consistent card frame and header design across the dashboard.
 */

const CARD_FRAME =
  "relative w-full rounded-2xl border border-[#e3e3e3] bg-white px-6 pb-5 pt-5 animate-pulse dark:bg-[#161d2e] dark:border-white/10";

/** Header matching the shared dashboard chart-header design. */
function HeaderSkeleton({
  titleWidth = "w-44",
  subWidth = "w-72",
}: {
  titleWidth?: string;
  subWidth?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {/* Icon placeholder */}
      <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

      {/* Title + subtitle */}
      <div className="min-w-0 space-y-1.5">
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

const BAR_HEIGHTS = [58, 82, 46, 90, 68, 74, 52, 86, 62, 48];

function BarsSkeleton() {
  return (
    <div className="flex h-full w-full items-end gap-2 pt-4">
      {BAR_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className="flex-1 rounded-t bg-gray-100 dark:bg-white/10"
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  );
}

/**
 * Matches <StaffBoxContainer /> — search + role-filter row above staff cards.
 */
export function StaffStatsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="mt-4 -mx-2 sm:mx-0 animate-pulse">
      {/* Search + role filter */}
      <div className="mb-4 flex flex-row items-start justify-between gap-3 px-2 sm:items-center sm:px-0">
        <div className="h-9 w-full rounded-lg bg-gray-100 dark:bg-white/10 sm:w-64" />

        <div className="flex shrink-0 items-center gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/10">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-7 w-16 rounded-md bg-white dark:bg-white/5"
            />
          ))}
        </div>
      </div>

      {/* Staff cards */}
      <div className="scrollbar-custom flex gap-3 overflow-x-auto px-2 sm:px-0 lg:grid lg:grid-cols-3 lg:gap-3 lg:overflow-visible">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="w-[85vw] shrink-0 rounded-2xl border border-[#e3e3e3] bg-white p-5 dark:border-white/10 dark:bg-[#161d2e] sm:w-[360px] lg:w-auto lg:shrink"
          >
            {/* Avatar + name */}
            <div className="mb-4 flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full bg-gray-200 dark:bg-white/15" />

              <div className="space-y-1.5">
                <div className="h-3.5 w-28 rounded bg-gray-200 dark:bg-white/15" />
                <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/10" />
              </div>
            </div>

            {/* Metric rows */}
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, j) => (
                <div key={j} className="flex items-center justify-between">
                  <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10" />
                  <div className="h-3.5 w-16 rounded bg-gray-200 dark:bg-white/15" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Matches <StaffSalesChart /> — header with action button,
 * staff chips, then the chart.
 */
export function StaffSalesChartSkeleton() {
  return (
    <div className={CARD_FRAME}>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <HeaderSkeleton titleWidth="w-48" subWidth="w-72" />

        <div className="h-7 w-28 shrink-0 rounded-xl border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />
      </div>

      {/* Staff chips */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-6 w-24 rounded-full bg-gray-100 dark:bg-white/10"
          />
        ))}
      </div>

      {/* Chart */}
      <div className="h-55 md:h-75">
        <BarsSkeleton />
      </div>
    </div>
  );
}

/** Matches <RevenueStaffChart /> — header then revenue chart. */
export function StaffRevenueSkeleton() {
  return (
    <div className={CARD_FRAME}>
      <div className="mb-6">
        <HeaderSkeleton titleWidth="w-44" subWidth="w-64" />
      </div>

      {/* Chart */}
      <div className="h-55 md:h-75">
        <BarsSkeleton />
      </div>
    </div>
  );
}

/**
 * Matches <LatestShifts /> — header with segmented filter,
 * followed by the shifts table.
 */
export function LatestShiftsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className={CARD_FRAME}>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <HeaderSkeleton titleWidth="w-36" subWidth="w-56" />

        <div className="flex shrink-0 items-center gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/10">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="h-7 w-20 rounded-lg bg-white dark:bg-white/5"
            />
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[500px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 dark:border-white/10">
              {["w-10", "w-24", "w-20", "w-20", "w-16"].map((w, i) => (
                <th key={i} className="px-3 pb-3 first:pl-0">
                  <div
                    className={`h-3 ${w} rounded bg-gray-100 dark:bg-white/10`}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: rows }).map((_, i) => (
              <tr
                key={i}
                className="border-b border-gray-50 last:border-0 dark:border-white/5"
              >
                <td className="py-3 pr-3 pl-0">
                  <div className="h-3 w-6 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 shrink-0 rounded-full bg-gray-200 dark:bg-white/15" />
                    <div className="h-3 w-24 rounded bg-gray-200 dark:bg-white/15" />
                  </div>
                </td>

                <td className="px-3 py-3">
                  <div className="h-3 w-20 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                <td className="px-3 py-3">
                  <div className="h-3 w-20 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                <td className="px-3 py-3">
                  <div className="h-5 w-16 rounded-full bg-gray-100 dark:bg-white/10" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
