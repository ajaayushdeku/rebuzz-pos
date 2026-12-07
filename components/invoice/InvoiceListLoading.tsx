function InvoiceHeaderSkeleton() {
  return (
    <>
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
    </>
  );
}

function InvoiceStatsSkeleton() {
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4 animate-pulse">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#161d2e]"
        >
          <div className="mb-3 h-3 w-20 rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-6 w-24 rounded bg-gray-200 dark:bg-white/15" />
          <div className="mt-2 h-2.5 w-16 rounded bg-gray-100 dark:bg-white/5" />
        </div>
      ))}
    </div>
  );
}

function InvoiceTabsSkeleton() {
  return (
    <div className="relative mb-6 flex justify-center animate-pulse">
      <div className="flex items-center gap-2 rounded-full bg-[#e4f2fe] p-1 dark:bg-[#272C37]">
        <div className="h-9 w-28 rounded-full bg-white shadow-sm dark:bg-white/15" />
        <div className="h-9 w-28 rounded-full bg-transparent" />
      </div>
    </div>
  );
}

function InvoiceTableSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <div className="animate-pulse">
      {/* Search and filters */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="h-10 min-w-0 flex-1 rounded-xl border border-gray-200 bg-white dark:border-white/15 dark:bg-white/5" />

        <div className="flex w-full items-center justify-between gap-3 sm:w-fit">
          <div className="h-10 w-full rounded-xl border border-gray-200 bg-white dark:border-white/15 dark:bg-white/5 sm:w-[150px]" />
          <div className="h-10 w-full rounded-xl border border-gray-200 bg-white dark:border-white/15 dark:bg-white/5 sm:w-[150px]" />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto scrollbar-hide">
        <table className="w-full min-w-[900px] table-fixed text-sm">
          <thead>
            <tr className="border-b border-[#e8eaed] dark:border-white/10">
              {[
                "w-16",
                "w-20",
                "w-24",
                "w-28",
                "w-24",
                "w-20",
                "w-28",
                "w-16",
              ].map((width, i) => (
                <th key={i} className="px-4 py-3">
                  <div
                    className={`h-3 ${width} rounded bg-gray-200 dark:bg-white/10`}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: rows }).map((_, i) => (
              <tr
                key={i}
                className="border-b border-gray-50 last:border-0 dark:border-white/5"
              >
                {/* Status */}
                <td className="px-4 py-4">
                  <div className="h-5 w-16 rounded-full bg-gray-100 dark:bg-white/10" />
                </td>

                {/* Due date */}
                <td className="px-4 py-4">
                  <div className="h-3 w-20 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                {/* Invoice number */}
                <td className="px-4 py-4">
                  <div className="space-y-2">
                    <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/15" />
                    <div className="h-2.5 w-16 rounded bg-gray-100 dark:bg-white/10" />
                  </div>
                </td>

                {/* Invoice name */}
                <td className="px-4 py-4">
                  <div className="h-3 w-28 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                {/* Customer */}
                <td className="px-4 py-4">
                  <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                {/* Amount */}
                <td className="px-4 py-4">
                  <div className="ml-auto h-3 w-20 rounded bg-gray-200 dark:bg-white/15" />
                </td>

                {/* Date */}
                <td className="px-4 py-4">
                  <div className="ml-auto space-y-2">
                    <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/15" />
                    <div className="ml-auto h-2.5 w-16 rounded bg-gray-100 dark:bg-white/10" />
                  </div>
                </td>

                {/* Actions */}
                <td className="px-4 py-4">
                  <div className="ml-auto h-8 w-8 rounded-lg bg-gray-100 dark:bg-white/5" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
        <div className="h-7 w-20 rounded-lg bg-gray-100 dark:bg-white/5" />
        <div className="h-3 w-32 rounded bg-gray-100 dark:bg-white/5" />
        <div className="h-7 w-16 rounded-lg bg-gray-100 dark:bg-white/5" />
      </div>
    </div>
  );
}

export default function InvoiceListLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        <InvoiceHeaderSkeleton />
        <InvoiceStatsSkeleton />
        <InvoiceTabsSkeleton />
        <InvoiceTableSkeleton />
      </div>
    </div>
  );
}
