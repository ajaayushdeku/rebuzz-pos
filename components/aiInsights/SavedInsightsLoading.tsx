export default function SavedInsightsLoading() {
  return (
    <div className="min-h-screen  px-6 py-5 sm:py-8 md:px-10 animate-pulse">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full min-w-0 space-y-3">
          <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
          <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
        </div>
      </div>

      {/* PageHeader divider */}
      <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

      {/* Search and filters */}
      <div className="mb-4 mt-4 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
        {/* Search */}
        <div className="relative h-10 min-w-0 flex-1 rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.035]">
          <div className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded bg-gray-200 dark:bg-white/10" />
          <div className="absolute left-9 top-1/2 h-3 w-48 max-w-[65%] -translate-y-1/2 rounded bg-gray-100 dark:bg-white/[0.07]" />
        </div>

        {/* Filter controls */}
        <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-fit sm:gap-3">
          {/* Period dropdown */}
          <div className="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 dark:border-white/10 dark:bg-white/[0.035] sm:w-[150px] md:w-[170px]">
            <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-3 w-3 shrink-0 rounded-sm bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Section dropdown */}
          <div className="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 dark:border-white/10 dark:bg-white/[0.035] sm:w-[150px] md:w-[170px]">
            <div className="h-3 w-24 max-w-full rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-3 w-3 shrink-0 rounded-sm bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Column picker */}
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.035]">
            <div className="h-4 w-4 rounded bg-gray-200 dark:bg-white/10" />
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-3.5 rounded bg-gray-200 dark:bg-white/10" />
          <div className="h-3 w-28 rounded bg-gray-200 dark:bg-white/10" />
        </div>

        <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/[0.07]" />
      </div>

      {/* Saved insights table */}
      <div className="overflow-x-auto bg-white dark:bg-transparent">
        <table className="w-full table-fixed" style={{ minWidth: "760px" }}>
          <colgroup>
            <col style={{ width: "18%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "19%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "7%" }} />
          </colgroup>

          {/* Table header */}
          <thead>
            <tr className="border-b border-[#e8eaed] dark:border-white/10">
              {[55, 75, 70, 85, 32, 38].map((width, index) => (
                <th key={index} className="px-4 py-3 text-left">
                  <div
                    className="h-3 max-w-full rounded bg-gray-200 dark:bg-white/10"
                    style={{ width: `${width}px` }}
                  />
                </th>
              ))}
            </tr>
          </thead>

          {/* Table rows */}
          <tbody>
            {Array.from({ length: 6 }).map((_, index) => (
              <tr
                key={index}
                className="border-b border-gray-50 last:border-0 dark:border-white/5"
              >
                {/* Period */}
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1.5">
                    <div className="h-3.5 w-28 max-w-full rounded bg-gray-200 dark:bg-white/10" />
                    <div className="h-5 w-[68px] rounded-md border border-gray-200 bg-gray-100 dark:border-white/[0.06] dark:bg-white/[0.05]" />
                  </div>
                </td>

                {/* Insight section */}
                <td className="px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="h-8 w-8 shrink-0 rounded-lg bg-gray-100 dark:bg-white/[0.07]" />
                    <div className="h-3 w-24 max-w-full rounded bg-gray-200 dark:bg-white/10" />
                  </div>
                </td>

                {/* Last updated */}
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1.5">
                    <div className="h-3 w-20 max-w-full rounded bg-gray-200 dark:bg-white/10" />
                    <div className="h-2.5 w-24 max-w-full rounded bg-gray-100 dark:bg-white/[0.07]" />
                  </div>
                </td>

                {/* Provider / model */}
                <td className="px-4 py-3">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="h-3 w-20 max-w-full rounded bg-gray-200 dark:bg-white/10" />
                    <div className="h-2.5 w-28 max-w-full rounded bg-gray-100 dark:bg-white/[0.07]" />
                  </div>
                </td>

                {/* Item count */}
                <td className="px-4 py-3">
                  <div className="mx-auto h-3.5 w-6 rounded bg-gray-200 dark:bg-white/10" />
                </td>

                {/* Admin actions */}
                <td className="px-4 py-3">
                  <div className="ml-auto h-7 w-7 rounded-lg bg-gray-100 dark:bg-white/[0.07]" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex min-w-0 items-center justify-between gap-3 border-t border-gray-100 pt-3 dark:border-white/10">
        {/* Previous */}
        <div className="flex h-7 items-center gap-1 rounded-lg px-3">
          <div className="h-3 w-3 rounded bg-gray-200 dark:bg-white/10" />
          <div className="h-3 w-12 rounded bg-gray-100 dark:bg-white/[0.07]" />
        </div>

        {/* Page information */}
        <div className="h-3 w-28 max-w-[35%] rounded bg-gray-100 dark:bg-white/[0.07]" />

        {/* Next */}
        <div className="flex h-7 items-center gap-1 rounded-lg px-3">
          <div className="h-3 w-8 rounded bg-gray-100 dark:bg-white/[0.07]" />
          <div className="h-3 w-3 rounded bg-gray-200 dark:bg-white/10" />
        </div>
      </div>
    </div>
  );
}
