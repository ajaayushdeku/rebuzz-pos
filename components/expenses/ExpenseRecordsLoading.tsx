function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] ${className}`}
    />
  );
}

function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#151c2a]">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-9 rounded-lg" />
      </div>
      <Skeleton className="mt-5 h-7 w-32" />
      <Skeleton className="mt-3 h-3 w-20" />
    </div>
  );
}

function SummaryTableSkeleton() {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#151c2a]">
      <div className="border-b border-gray-100 p-5 dark:border-white/10">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="mt-2 h-3 w-52" />
      </div>

      <div className="space-y-4 p-5">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3 w-28 max-w-full" />
                <Skeleton className="h-2.5 w-20 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-4 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

function RecentTransactionsSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#151c2a]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 dark:border-white/10">
        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[750px]">
          <thead>
            <tr className="border-b border-gray-100 dark:border-white/10">
              {[36, 24, 28, 24, 20].map((width, index) => (
                <th key={index} className="px-5 py-4 text-left">
                  <Skeleton className={`h-3 w-${width}`} />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: 6 }).map((_, index) => (
              <tr
                key={index}
                className="border-b border-gray-100 last:border-0 dark:border-white/[0.06]"
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-2.5 w-20" />
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <Skeleton className="h-3 w-24" />
                </td>
                <td className="px-5 py-4">
                  <Skeleton className="h-3 w-20" />
                </td>
                <td className="px-5 py-4">
                  <Skeleton className="h-6 w-20 rounded-full" />
                </td>
                <td className="px-5 py-4">
                  <Skeleton className="h-3 w-16" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-gray-100 px-5 py-4 dark:border-white/10">
        <Skeleton className="h-3 w-32" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function ExpenseRecordsLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Header */}
      <div className="mb-7 flex flex-col items-start justify-between gap-5">
        <div className="space-y-3">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>

        <div className="flex w-full flex-wrap items-center gap-3">
          <Skeleton className="h-10 w-full rounded-lg sm:w-36" />
          <Skeleton className="h-10 w-full rounded-lg sm:w-36" />
          <Skeleton className="h-10 w-full rounded-lg sm:w-40" />
        </div>
      </div>

      <div className="mx-auto w-full space-y-6">
        {/* Expense statistics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </div>

        {/* Purpose summaries */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <SummaryTableSkeleton />
          <SummaryTableSkeleton />
        </div>

        {/* Divider */}
        <div className="border-t border-gray-200 dark:border-white/10" />

        {/* Recent transactions */}
        <RecentTransactionsSkeleton />
      </div>
    </div>
  );
}
