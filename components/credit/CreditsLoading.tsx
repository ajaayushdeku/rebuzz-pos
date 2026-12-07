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

function CreditStatsSkeleton() {
  return (
    <div className="bg-white pb-2 mb-4 dark:bg-transparent">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-[#e3e3e3] bg-white p-4 dark:border-white/10 dark:bg-[#161d2e]"
          >
            <div className="mb-2 flex items-center justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-32" />
            <Skeleton className="mt-2 h-3 w-36" />
          </div>
        ))}
      </div>
    </div>
  );
}

function CreditTabsSkeleton() {
  return (
    <div className="relative mt-8 flex justify-center">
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

function CreditsTableSkeleton() {
  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#161d2e]">
      {/* Table toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 dark:border-white/10">
        <Skeleton className="h-5 w-36" />

        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-48 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-9 rounded-lg" />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 dark:border-white/10">
              {[24, 28, 32, 24, 24, 20, 20].map((width, index) => (
                <th key={index} className="px-5 py-4 text-left">
                  <Skeleton
                    className="h-3"
                    style={{ width: `${width * 2}px` }}
                  />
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
                    <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-28" />
                      <Skeleton className="h-2.5 w-20" />
                    </div>
                  </div>
                </td>

                {Array.from({ length: 6 }).map((_, cellIndex) => (
                  <td key={cellIndex} className="px-5 py-4">
                    {cellIndex === 4 ? (
                      <Skeleton className="h-6 w-20 rounded-full" />
                    ) : (
                      <Skeleton
                        className={`h-3 ${cellIndex === 2 ? "w-24" : "w-16"}`}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4 dark:border-white/10">
        <Skeleton className="h-3 w-36" />

        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function CreditsLoading() {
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

      <div className="mx-auto w-full space-y-8">
        <CreditStatsSkeleton />

        <CreditTabsSkeleton />

        <CreditsTableSkeleton />
      </div>
    </div>
  );
}
