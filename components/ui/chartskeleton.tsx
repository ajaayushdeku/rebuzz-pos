const BAR_HEIGHTS = [65, 85, 50, 90, 70, 55, 80];

const CARD_FRAME =
  "relative w-full rounded-2xl border border-[#e3e3e3] bg-white px-6 pb-5 pt-5 animate-pulse dark:bg-[#161d2e] dark:border-white/10";

function ChartHeaderSkeleton() {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      {/* Icon, title and subtitle */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

        <div className="min-w-0 space-y-1.5">
          <div className="h-4 w-44 max-w-full rounded bg-gray-200 dark:bg-white/15" />
          <div className="h-3 w-72 max-w-full rounded bg-gray-100 dark:bg-white/10" />
        </div>
      </div>

      {/* Selected range */}
      <div className="h-5 w-28 shrink-0 rounded-full border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />
    </div>
  );
}

function ChartLegendSkeleton() {
  return (
    <div className="mt-3 flex items-center justify-end gap-x-5 pr-2">
      <div className="flex items-center gap-1.5">
        <div className="h-2.5 w-2.5 rounded-full bg-gray-200 dark:bg-white/15" />
        <div className="h-3 w-20 rounded bg-gray-100 dark:bg-white/10" />
      </div>
    </div>
  );
}

const ChartSkeleton = () => {
  return (
    <div className={CARD_FRAME}>
      <ChartHeaderSkeleton />

      {/* Chart */}
      <div className="flex h-[280px] w-full items-end gap-2 pt-4">
        {BAR_HEIGHTS.map((height, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-sm bg-gray-100 dark:bg-white/10"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>

      <ChartLegendSkeleton />
    </div>
  );
};

export default ChartSkeleton;
