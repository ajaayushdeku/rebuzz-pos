function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={style}
      className={`animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] ${className}`}
    />
  );
}

function OrderHistoryStatsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#161d2e]"
        >
          <div className="mb-3 flex items-center justify-between">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

function TransactionTabsSkeleton() {
  return (
    <div className="relative mb-4 mt-2 flex justify-center">
      <span className="absolute inset-x-0 top-1/2 h-px bg-gray-200 dark:bg-white/10" />

      <div className="relative flex items-center gap-1 rounded-full bg-[#e4f2fe] p-1 dark:bg-[#272C37]">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-2 rounded-full px-5 py-2"
          >
            <Skeleton className="h-4 w-4 rounded-full" />
            <Skeleton className="hidden h-3 w-16 sm:block" />
            <Skeleton className="h-5 w-7 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function TransactionTableSkeleton() {
  return (
    <div className="py-2">
      {/* Search and filters */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Skeleton className="h-10 w-full flex-1 rounded-xl" />

        <div className="flex w-full items-center gap-3 sm:w-fit">
          <Skeleton className="h-10 w-full rounded-xl sm:w-[170px]" />
          <Skeleton className="h-10 w-full rounded-xl sm:w-[170px]" />
        </div>
      </div>

      {/* Transaction table */}
      <div className="overflow-x-auto scrollbar-hide bg-white dark:bg-transparent">
        <table className="w-full min-w-[1100px] table-fixed text-sm">
          <thead>
            <tr className="border-b border-[#e8eaed] dark:border-white/10">
              {[20, 20, 20, 28, 24, 20, 20, 28, 20].map((width, index) => (
                <th key={index} className="px-4 py-3 text-left">
                  <Skeleton
                    className="h-3"
                    style={{ width: `${width * 2}px` }}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: 8 }).map((_, index) => (
              <tr
                key={index}
                className="border-b border-gray-50 last:border-0 dark:border-white/[0.05]"
              >
                {/* Status */}
                <td className="px-4 py-4">
                  <Skeleton className="h-6 w-20 rounded-full" />
                </td>

                {/* Bill ID */}
                <td className="px-4 py-4">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="mt-2 h-2.5 w-16" />
                </td>

                {/* Order ID */}
                <td className="px-4 py-4">
                  <Skeleton className="h-3 w-20" />
                </td>

                {/* Invoice Name */}
                <td className="px-4 py-4">
                  <Skeleton className="h-3 w-28" />
                </td>

                {/* Customer */}
                <td className="px-4 py-4">
                  <Skeleton className="h-3 w-24" />
                </td>

                {/* Payment */}
                <td className="px-4 py-4">
                  <Skeleton className="mx-auto h-6 w-16 rounded-full" />
                </td>

                {/* Total */}
                <td className="px-4 py-4">
                  <Skeleton className="ml-auto h-3 w-20" />
                </td>

                {/* Date / Time */}
                <td className="px-4 py-4">
                  <Skeleton className="ml-auto h-3 w-24" />
                  <Skeleton className="ml-auto mt-2 h-2.5 w-20" />
                </td>

                {/* Actions */}
                <td className="px-4 py-4">
                  <Skeleton className="ml-auto h-7 w-16 rounded-md" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
        <Skeleton className="h-7 w-24 rounded-lg" />
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-7 w-20 rounded-lg" />
      </div>
    </div>
  );
}

export default function OrderHistoryLoading() {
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
        </div>
      </div>

      {/* PageHeader divider */}
      <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

      {/* Statistics */}
      <div className="mb-6">
        <OrderHistoryStatsSkeleton />
      </div>

      {/* Transactions */}
      <TransactionTabsSkeleton />
      <TransactionTableSkeleton />
    </div>
  );
}
