function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] ${className}`}
      style={style}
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
    <div className="min-w-0 overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white dark:border-white/10 dark:bg-[#161d2e]">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4 dark:border-white/10">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50/70 dark:border-blue-400/10 dark:bg-blue-400/10">
          <Skeleton className="h-4 w-4 rounded bg-gray-300 dark:bg-white/15" />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-36 max-w-full" />
          <Skeleton className="h-3 w-52 max-w-full" />
        </div>
      </div>

      {/* Summary rows */}
      <div className="divide-y divide-gray-100 px-5 dark:divide-white/[0.06]">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="flex items-center justify-between gap-4 py-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />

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
  const headerWidths = [36, 24, 28, 24, 20];

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white dark:border-white/10 dark:bg-[#161d2e]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50/70 dark:border-blue-400/10 dark:bg-blue-400/10">
            <Skeleton className="h-4 w-4 rounded bg-gray-300 dark:bg-white/15" />
          </div>

          <div className="min-w-0 space-y-2">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
        </div>

        <Skeleton className="h-8 w-28 shrink-0 rounded-lg bg-gray-300 dark:bg-white/15" />
      </div>

      {/* Transactions table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[750px] table-fixed">
          <thead>
            <tr className="border-b border-gray-100 dark:border-white/10">
              {headerWidths.map((width, index) => (
                <th key={index} className="px-5 py-3.5 text-left">
                  <Skeleton
                    className="h-3 max-w-full"
                    style={{ width: `${width * 4}px` }}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: 6 }).map((_, index) => (
              <tr
                key={index}
                className="border-b border-gray-50 last:border-0 dark:border-white/[0.06]"
              >
                {/* Transaction */}
                <td className="px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />

                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3 w-32 max-w-full" />
                      <Skeleton className="h-2.5 w-20 max-w-full" />
                    </div>
                  </div>
                </td>

                {/* Date */}
                <td className="px-5 py-3.5">
                  <Skeleton className="h-3 w-24 max-w-full" />
                </td>

                {/* Amount */}
                <td className="px-5 py-3.5">
                  <Skeleton className="h-3 w-20 max-w-full" />
                </td>

                {/* Status */}
                <td className="px-5 py-3.5">
                  <Skeleton className="h-6 w-20 max-w-full rounded-full" />
                </td>

                {/* Payment method */}
                <td className="px-5 py-3.5">
                  <Skeleton className="h-3 w-16 max-w-full" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3.5 dark:border-white/10">
        <Skeleton className="h-3 w-32 max-w-full" />

        <div className="flex shrink-0 items-center gap-2">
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
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full min-w-0 space-y-3">
          <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
          <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
        </div>

        {/* Date filter and Manage Employees button */}
        <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        </div>
      </div>

      {/* PageHeader divider */}
      <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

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
