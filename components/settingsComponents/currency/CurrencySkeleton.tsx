function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function CurrencyRowSkeleton() {
  return (
    <div className="flex w-full items-stretch gap-3 overflow-hidden rounded-lg border border-gray-100 dark:border-white/10">
      <div className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3">
        {/* Country flag */}
        <Skeleton className="h-5 w-7 shrink-0 rounded-sm" />

        {/* Currency code and country */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-3.5 w-12" />
          <Skeleton className="h-3 w-44 max-w-full" />
        </div>
      </div>

      {/* Currency symbol rail */}
      <div className="flex w-14 shrink-0 items-center justify-center border-l border-gray-100 bg-gray-50/70 dark:border-white/10 dark:bg-white/5">
        <Skeleton className="h-4 w-5" />
      </div>
    </div>
  );
}

export default function CurrencySkeleton() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

        {/* Search */}
        <Skeleton className="mb-4 h-[42px] w-full rounded-xl" />

        {/* Popular currencies */}
        <div className="mb-5">
          <Skeleton className="mb-2 h-3 w-16" />

          <div className="space-y-1.5">
            {[1, 2, 3].map((item) => (
              <CurrencyRowSkeleton key={item} />
            ))}
          </div>
        </div>

        {/* All currencies heading */}
        <div className="mb-2 flex items-baseline justify-between">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-20" />
        </div>

        {/* Scrollable currency list */}
        <div className="max-h-96 space-y-1.5 overflow-hidden pr-1">
          {Array.from({ length: 7 }, (_, i) => (
            <CurrencyRowSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
