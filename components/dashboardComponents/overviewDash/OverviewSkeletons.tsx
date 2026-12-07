/**
 * Loading skeletons for the Overview dashboard.
 *
 * These skeletons follow a consistent visual system:
 * - Hairline card borders, matching the shared ChartCard frame.
 * - 36px icon placeholder with title and subtitle.
 * - Optional right-side action / filter placeholder.
 * - Consistent spacing, chart heights and dark-mode colors.
 *
 * The layouts are designed to minimize visual shifts when actual content loads.
 */

/** Shared card frame. */
const CARD_FRAME =
  "relative w-full rounded-2xl border border-[#e3e3e3] bg-white px-5 py-5 sm:px-6 animate-pulse dark:bg-[#161d2e] dark:border-white/10";

export default function DashboardHeaderSkeleton() {
  return (
    <div className="w-full animate-pulse">
      {/* Page header */}
      <div className="flex w-full flex-row items-end justify-between gap-4 pb-5">
        {/* Title and subtitle */}
        <div className="w-full min-w-0 space-y-3">
          <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
          <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
        </div>

        {/* Action placeholders */}
        <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
          <div className="h-9 w-9 animate-pulse rounded-lg bg-gray-200 dark:bg-white/10" />
        </div>
      </div>

      {/* PageHeader divider */}
      <div className="mb-4 h-px w-full bg-gray-200 dark:bg-white/10" />

      {/* Tabs + Calendar */}
      <div className="flex items-center justify-between gap-2 ">
        {/* Tab group */}
        <div className="flex items-center gap-1 rounded-full bg-[#e4f2fe] p-1 dark:bg-white/10">
          <div className="h-9 w-9 rounded-full bg-white dark:bg-white/15 md:w-28" />
          <div className="h-9 w-9 rounded-full bg-white/60 dark:bg-white/5 md:w-36" />
          <div className="h-9 w-9 rounded-full bg-white/60 dark:bg-white/5 md:w-24" />
        </div>

        {/* Calendar filter */}
        <div className="h-9 w-30 shrink-0 rounded-lg border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5 sm:w-35" />
      </div>
    </div>
  );
}

/**
 * Shared header.
 * Matches the icon + title/subtitle + optional action layout.
 */
function HeaderSkeleton({
  titleWidth = "w-44",
  subWidth = "w-72",
  action = false,
}: {
  titleWidth?: string;
  subWidth?: string;
  action?: boolean;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {/* Icon placeholder */}
        <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

        {/* Title and subtitle */}
        <div className="min-w-0 space-y-1.5">
          <div
            className={`h-4 ${titleWidth} max-w-full rounded bg-gray-200 dark:bg-white/15`}
          />
          <div
            className={`h-3 ${subWidth} max-w-full rounded bg-gray-100 dark:bg-white/10`}
          />
        </div>
      </div>

      {action && (
        <div className="h-8 w-24 shrink-0 rounded-xl border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />
      )}
    </div>
  );
}

/** Faux bar-chart body. */
function BarsSkeleton({
  heights,
  gap = "gap-2",
}: {
  heights: number[];
  gap?: string;
}) {
  return (
    <div className={`flex h-full w-full items-end ${gap} pt-4`}>
      {heights.map((height, i) => (
        <div
          key={i}
          className="min-w-0 flex-1 rounded-t-sm bg-gray-100 dark:bg-white/10"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  );
}

/** Chart legend placeholder. */
function LegendSkeleton({ items = 1 }: { items?: number }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-end gap-x-5 gap-y-2 pr-2">
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full bg-gray-200 dark:bg-white/15" />
          <div className="h-3 w-20 rounded bg-gray-100 dark:bg-white/10" />
        </div>
      ))}
    </div>
  );
}

const WEEK_BARS = [58, 82, 46, 90, 68, 74, 52];

const HOUR_BARS = [30, 45, 62, 80, 95, 72, 58, 84, 66, 48, 38, 55];

/**
 * Matches <WeeklyRevenueChart />.
 * Header + daily sales trend bar chart.
 */
export function WeeklyRevenueChartSkeleton() {
  return (
    <div className={`${CARD_FRAME} flex flex-col`}>
      <HeaderSkeleton titleWidth="w-44" subWidth="w-64" />

      {/* Chart */}
      <div className="h-56 w-full sm:h-64 md:h-72">
        <BarsSkeleton heights={WEEK_BARS} />
      </div>

      <LegendSkeleton items={1} />
    </div>
  );
}

/**
 * Matches <HourlySalesTrend />.
 * Header + hour-range controls + hourly chart.
 */
export function HourlySalesTrendSkeleton() {
  return (
    <div className={CARD_FRAME}>
      <HeaderSkeleton titleWidth="w-44" subWidth="w-72" />

      {/* Hour range toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {/* Preset selector */}
        <div className="h-10 w-[210px] max-w-full rounded-xl border border-gray-200 bg-white dark:border-white/15 dark:bg-[#161d2e]" />

        <div className="mx-1 hidden h-6 w-px bg-[#dadce0] dark:bg-white/15 sm:block" />

        {/* From / To controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="h-3 w-8 rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-8 w-14 rounded-lg border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />

          <div className="h-3 w-6 rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-8 w-14 rounded-lg border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />
        </div>
      </div>

      {/* Hourly chart */}
      <div className="h-[240px] w-full sm:h-[280px]">
        <BarsSkeleton heights={HOUR_BARS} gap="gap-1" />
      </div>

      <LegendSkeleton items={1} />
    </div>
  );
}

/**
 * Matches <TopItems />.
 * Header + ranked product rows with revenue on the right.
 */
export function TopItemsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className={`${CARD_FRAME} flex-1`}>
      <HeaderSkeleton titleWidth="w-36" subWidth="w-52" action />

      {/* Divider */}
      <div className="h-px bg-[#e8eaed] dark:bg-white/10" />

      {/* Ranked product rows */}
      <div className="mt-1">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-3 border-b border-[#f1f2f3] py-3 last:border-0 dark:border-white/10"
          >
            {/* Rank + product details */}
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-gray-200 dark:bg-white/15" />

              <div className="min-w-0 space-y-1.5">
                <div className="h-3 w-32 max-w-full rounded bg-gray-200 dark:bg-white/15" />
                <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/10" />
              </div>
            </div>

            {/* Revenue */}
            <div className="h-3 w-16 shrink-0 rounded bg-gray-200 dark:bg-white/15" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Matches <RecentTransactions />.
 * Header + View all placeholder + four-column transaction table.
 */
export function RecentTransactionsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className={`${CARD_FRAME} flex-1`}>
      <HeaderSkeleton titleWidth="w-44" subWidth="w-60" action />

      {/* Table */}
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[500px] text-sm">
          <thead>
            <tr className="border-b border-[#e8eaed] dark:border-white/10">
              {["w-14", "w-20", "w-16", "w-14"].map((width, i) => (
                <th key={i} className="px-4 pb-3 pt-2">
                  <div
                    className={`h-3 ${width} rounded bg-gray-100 dark:bg-white/10 ${
                      i === 2 ? "ml-auto" : i === 3 ? "mx-auto" : ""
                    }`}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: rows }).map((_, i) => (
              <tr
                key={i}
                className="border-b border-[#f1f2f3] last:border-0 dark:border-white/5"
              >
                {/* Order */}
                <td className="px-4 py-3">
                  <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/15" />
                </td>

                {/* Customer */}
                <td className="px-4 py-3">
                  <div className="h-3 w-28 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                {/* Amount */}
                <td className="px-4 py-3">
                  <div className="ml-auto h-3 w-16 rounded bg-gray-200 dark:bg-white/15" />
                </td>

                {/* Status */}
                <td className="px-4 py-3">
                  <div className="mx-auto h-5 w-20 rounded-full bg-gray-100 dark:bg-white/10" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
