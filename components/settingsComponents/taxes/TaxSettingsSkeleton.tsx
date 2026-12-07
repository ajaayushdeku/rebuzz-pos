function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function TaxTableSkeleton() {
  return (
    <div className="overflow-hidden">
      {/* Table header */}
      <div className="flex items-center gap-4 border-b border-gray-100 px-3 py-4 dark:border-white/10">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="ml-auto h-3 w-20" />
      </div>

      {/* Table rows */}
      <div className="divide-y divide-gray-100 dark:divide-white/10">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-3 py-5">
            <Skeleton className="h-4 w-10" />
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
              <Skeleton className="h-4 w-32 max-w-full" />
            </div>
            <Skeleton className="h-4 w-14" />
            <div className="ml-auto flex items-center gap-3">
              <Skeleton className="h-5 w-9 rounded-full" />
              <Skeleton className="h-7 w-7 rounded-md" />
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TaxSettingsSkeleton() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full space-y-6">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Date filter and Manage Employees button */}
          <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
            <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

        {/* Exclusive Tax settings */}
        <section className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#0F1420]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />

              <div className="min-w-0 space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-44 max-w-full" />
              </div>
            </div>

            <Skeleton className="h-5 w-9 shrink-0 rounded-full" />
          </div>

          {/* Description */}
          <div className="mt-4 space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>

          {/* Active tax explanation */}
          <div className="mt-3 space-y-2">
            <Skeleton className="h-3 w-full max-w-xl" />
            <Skeleton className="h-3 w-3/4" />
          </div>

          {/* Warning */}
          <div className="mt-3 border-l-2 border-amber-300 pl-3 dark:border-amber-400/40">
            <Skeleton className="h-3 w-full max-w-lg" />
          </div>
        </section>

        {/* Standard / Group tabs */}
        <div className="relative mt-6 flex justify-center">
          <span className="absolute inset-x-0 top-1/2 h-px bg-gray-200 dark:bg-white/10" />

          <div className="relative flex items-center gap-1 rounded-full bg-[#e4f2fe] p-1 dark:bg-[#272C37]">
            <div className="flex items-center gap-2 rounded-full bg-white px-5 py-2 shadow-sm dark:bg-white/15">
              <Skeleton className="h-3.5 w-3.5 rounded-full" />
              <Skeleton className="h-3 w-14" />
              <Skeleton className="h-5 w-6 rounded-full" />
            </div>

            <div className="flex items-center gap-2 px-5 py-2">
              <Skeleton className="h-3.5 w-3.5 rounded-full" />
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-5 w-6 rounded-full" />
            </div>
          </div>
        </div>

        {/* Search */}
        <Skeleton className="h-[42px] w-full rounded-xl" />

        {/* Tax table */}
        <div className="rounded-xl bg-white px-5 py-2 dark:bg-[#0F1420]">
          <TaxTableSkeleton />
        </div>
      </div>
    </div>
  );
}
