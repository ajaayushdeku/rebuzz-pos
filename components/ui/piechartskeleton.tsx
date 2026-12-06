/**
 * Loading skeleton for donut / pie chart cards.
 *
 * Matches the shared ChartCard visual system:
 * - Hairline border and rounded-2xl card frame.
 * - 36px icon placeholder with title and subtitle.
 * - Optional right-side action placeholder.
 * - Centered donut chart with a card-colored inner cutout.
 * - Legend rows with label, progress bar and percentage.
 */

const CARD_FRAME =
  "relative w-full rounded-2xl border border-[#e3e3e3] bg-white px-5 py-5 sm:px-6 animate-pulse dark:bg-[#161d2e] dark:border-white/10";

function PieChartHeaderSkeleton({
  titleWidth = "w-44",
  subWidth = "w-64",
  action = false,
}: {
  titleWidth?: string;
  subWidth?: string;
  action?: boolean;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      {/* Icon, title and subtitle */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

        <div className="min-w-0 space-y-1.5">
          <div
            className={`h-4 ${titleWidth} max-w-full rounded bg-gray-200 dark:bg-white/15`}
          />
          <div
            className={`h-3 ${subWidth} max-w-full rounded bg-gray-100 dark:bg-white/10`}
          />
        </div>
      </div>

      {/* Optional action / filter */}
      {action && (
        <div className="h-8 w-24 shrink-0 rounded-xl border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />
      )}
    </div>
  );
}

export default function PieChartSkeleton() {
  return (
    <div className={CARD_FRAME}>
      <PieChartHeaderSkeleton />

      {/* Donut chart */}
      <div className="flex w-full items-center justify-center py-3">
        <div className="relative h-44 w-44 shrink-0 sm:h-48 sm:w-48">
          {/* Outer ring */}
          <div className="h-full w-full rounded-full bg-gray-100 dark:bg-white/10" />

          {/* Inner cutout */}
          <div className="absolute inset-[25%] rounded-full bg-white dark:bg-[#161d2e]" />
        </div>
      </div>

      {/* Legend */}
      <div className="mt-5 space-y-4 px-1 sm:px-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            {/* Dot + label */}
            <div className="flex min-w-0 w-24 shrink-0 items-center gap-2">
              <div className="h-2.5 w-2.5 shrink-0 rounded-full bg-gray-200 dark:bg-white/15" />
              <div className="h-3 w-16 max-w-full rounded bg-gray-100 dark:bg-white/10" />
            </div>

            {/* Progress bar */}
            <div className="h-1.5 min-w-0 flex-1 rounded-full bg-gray-100 dark:bg-white/10" />

            {/* Percentage */}
            <div className="h-3 w-9 shrink-0 rounded bg-gray-200 dark:bg-white/15" />
          </div>
        ))}
      </div>
    </div>
  );
}
