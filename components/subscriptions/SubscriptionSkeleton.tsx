function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function PlanCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#161d2e]">
      {/* Plan heading */}
      <div className="mb-5 space-y-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-3 w-44 max-w-full" />
      </div>

      {/* Price */}
      <div className="mb-6 space-y-2">
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-3 w-24" />
      </div>

      {/* Printer option / plan details */}
      <Skeleton className="mb-5 h-11 w-full rounded-xl" />

      <div className="mb-6 space-y-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
            <Skeleton className="h-3 w-full max-w-[220px]" />
          </div>
        ))}
      </div>

      {/* Choose plan action */}
      <div className="mt-auto pt-4">
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </div>
  );
}

function FaqSkeleton() {
  return (
    <section>
      <Skeleton className="mb-2 h-6 w-48" />
      <Skeleton className="mb-6 h-3 w-72 max-w-full" />

      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#161d2e]"
          >
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-3/4 max-w-[280px]" />
              <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function SubscriptionSkeleton() {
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

        {/* Plan tabs */}
        <div className="mb-6 flex w-full items-center justify-center">
          <div className="flex w-full max-w-md gap-2 rounded-xl bg-gray-100 p-1 dark:bg-white/5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 flex-1 rounded-lg" />
            ))}
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid gap-4 lg:grid-cols-3 lg:items-stretch">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={i === 1 ? "hidden lg:block" : "block"}>
              <PlanCardSkeleton />
            </div>
          ))}
        </div>

        {/* Pricing note */}
        <div className="mt-5 space-y-2">
          <Skeleton className="h-3 w-full max-w-[520px]" />
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>

        {/* FAQ */}
        <div className="my-8 border-t border-[#e8eaed] dark:border-white/10" />
        <FaqSkeleton />
      </div>
    </div>
  );
}
