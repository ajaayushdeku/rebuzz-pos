const CARD_FRAME =
  "relative w-full rounded-2xl border border-[#e3e3e3] bg-white px-6 pb-5 pt-5 animate-pulse dark:bg-[#161d2e] dark:border-white/10";

export default function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className={CARD_FRAME}>
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* Icon placeholder */}
          <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

          {/* Title and subtitle */}
          <div className="min-w-0 space-y-1.5">
            <div className="h-4 w-44 max-w-full rounded bg-gray-200 dark:bg-white/15" />
            <div className="h-3 w-72 max-w-full rounded bg-gray-100 dark:bg-white/10" />
          </div>
        </div>

        {/* Header action / filter placeholder */}
        <div className="h-5 w-28 shrink-0 rounded-full border border-[#dadce0] bg-white dark:border-white/15 dark:bg-[#161d2e]" />
      </div>

      {/* Table header row */}
      <div className="mb-3 flex items-center gap-4 px-2">
        <div className="h-3 w-24 rounded bg-gray-200 dark:bg-white/15" />
        <div className="ml-auto h-3 w-16 rounded bg-gray-100 dark:bg-white/10" />
        <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/10" />
        <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/10" />
      </div>

      {/* Divider */}
      <div className="mb-3 h-px bg-[#e8eaed] dark:bg-white/10" />

      {/* Table rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-2 py-2.5">
          {/* Avatar + name */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="h-8 w-8 shrink-0 rounded-full bg-gray-100 dark:bg-white/10" />
            <div className="h-3 w-24 max-w-full rounded bg-gray-100 dark:bg-white/10" />
          </div>

          {/* Columns */}
          <div className="h-3 w-16 shrink-0 rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-3 w-16 shrink-0 rounded bg-gray-100 dark:bg-white/10" />

          {/* Badge */}
          <div className="h-5 w-14 shrink-0 rounded-full bg-gray-100 dark:bg-white/10" />
        </div>
      ))}
    </div>
  );
}
