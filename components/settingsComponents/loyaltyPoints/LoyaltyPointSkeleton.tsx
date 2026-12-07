function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function FieldCardSkeleton({
  descriptionWidth = "w-full",
}: {
  descriptionWidth?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#161d2e]">
      <div className="flex w-full flex-col gap-4 sm:items-start sm:justify-between">
        {/* Icon and description */}
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />

          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className={`h-3 ${descriptionWidth} max-w-full`} />
          </div>
        </div>

        {/* Input */}
        <div className="ml-0 w-full sm:ml-12 sm:shrink-0">
          <Skeleton className="mb-2 h-3 w-28" />
          <Skeleton className="h-10 w-full sm:w-1/2 md:w-1/4 rounded-lg" />
        </div>
      </div>

      {/* Example text */}
      <div className="mt-3 ml-0 space-y-2 border-t border-[#f1f3f4] pt-3 sm:ml-12 dark:border-white/10">
        <Skeleton className="h-3 w-full max-w-lg" />
      </div>
    </div>
  );
}

function LoyaltyStatusTableSkeleton() {
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-[#e3e3e3] bg-white dark:border-white/10 dark:bg-[#161d2e]">
      {/* Table header */}
      <div className="flex items-center gap-4 border-b border-gray-100 px-4 py-4 dark:border-white/10">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-3 w-28" />
        <Skeleton className="ml-auto h-3 w-20" />
      </div>

      {/* Tier rows */}
      <div className="divide-y divide-gray-100 dark:divide-white/10">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-4 py-5">
            <Skeleton className="h-4 w-10" />

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-32 max-w-full" />
            </div>

            <Skeleton className="h-4 w-24" />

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

export default function LoyaltyPointSkeleton() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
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

        {/* Current saved settings */}
        <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50/60 px-5 py-4 dark:border-blue-400/20 dark:bg-blue-400/10">
          <div className="mb-5 flex justify-center">
            <Skeleton className="h-3 w-36" />
          </div>

          <div className="grid grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex flex-col items-center gap-2">
                <Skeleton className="h-6 w-14" />
                <Skeleton className="h-3 w-20 max-w-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Loyalty point configuration */}
        <div className="mt-4 space-y-4">
          <FieldCardSkeleton />
          <FieldCardSkeleton />
          <FieldCardSkeleton />
        </div>

        {/* Customer Loyalty Status section */}
        <div className="mt-10 border-t border-[#e8eaed] pt-8 dark:border-white/10">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="hidden h-9 w-9 shrink-0 rounded-xl sm:block" />

              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-full max-w-lg" />
              </div>

              {/* Add Tier button */}
              <Skeleton className="ml-auto h-8 w-20 shrink-0 rounded-full sm:w-24" />
            </div>
          </div>

          {/* Tier table */}
          <LoyaltyStatusTableSkeleton />
        </div>
      </div>
    </div>
  );
}
