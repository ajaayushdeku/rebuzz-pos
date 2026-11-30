function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function CategoryTableSkeleton() {
  return (
    <div className="overflow-hidden">
      {/* Table header */}
      <div className="flex items-center gap-4 border-b border-gray-100 px-3 py-4 dark:border-white/10">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="ml-auto h-3 w-20" />
      </div>

      {/* Table rows */}
      <div className="divide-y divide-gray-100 dark:divide-white/10">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-3 py-5">
            <Skeleton className="h-4 w-10" />

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
              <Skeleton className="h-4 w-40 max-w-full" />
            </div>

            <Skeleton className="h-5 w-20 rounded-full" />

            <div className="ml-auto flex items-center gap-3">
              <Skeleton className="h-7 w-7 rounded-md" />
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CategorySettingsSkeleton() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-40" />
          </div>

          {/* New Category button */}
          <Skeleton className="h-10 w-36 rounded-lg" />
        </div>

        {/* Search */}
        <div className="mb-8 mt-6">
          <Skeleton className="h-[42px] w-full rounded-xl" />
        </div>

        {/* Category table */}
        <div className="rounded-xl bg-white px-5 dark:bg-[#0F1420]">
          <CategoryTableSkeleton />
        </div>
      </div>
    </div>
  );
}
