export default function SavedInsightsLoading() {
  return (
    <div className="animate-pulse">
      {/* Search and filters */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        {/* Search */}
        <div className="h-10 min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5" />

        {/* Filter controls */}
        <div className="flex w-full items-center justify-between gap-3 sm:w-fit">
          <div className="h-10 w-[150px] rounded-xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5 md:w-[170px]" />

          <div className="h-10 w-[150px] rounded-xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5 md:w-[170px]" />

          <div className="h-10 w-10 rounded-xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5" />
        </div>
      </div>

      {/* Summary */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="h-4 w-32 rounded bg-gray-200 dark:bg-white/10" />
        <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/5" />
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-white dark:bg-transparent">
        <div className="min-w-[760px]">
          {/* Table header */}
          <div className="grid grid-cols-[18%_20%_17%_19%_8%_7%] gap-3 border-b border-[#e8eaed] px-4 py-3 dark:border-white/10">
            {[28, 34, 32, 38, 22, 28].map((width, index) => (
              <div
                key={index}
                className="h-3 rounded bg-gray-200 dark:bg-white/10"
                style={{ width: `${width}px` }}
              />
            ))}
          </div>

          {/* Table rows */}
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="grid grid-cols-[18%_20%_17%_19%_8%_7%] items-center gap-3 border-b border-gray-50 px-4 py-4 last:border-0 dark:border-white/5"
            >
              {/* Period */}
              <div className="flex flex-col items-start gap-2">
                <div className="h-3.5 w-24 rounded bg-gray-200 dark:bg-white/10" />
                <div className="h-5 w-16 rounded-md bg-gray-100 dark:bg-white/5" />
              </div>

              {/* Section */}
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 shrink-0 rounded-lg bg-gray-100 dark:bg-white/5" />
                <div className="h-3 w-24 rounded bg-gray-200 dark:bg-white/10" />
              </div>

              {/* Last updated */}
              <div className="flex flex-col gap-2">
                <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/10" />
                <div className="h-2.5 w-28 rounded bg-gray-100 dark:bg-white/5" />
              </div>

              {/* Provider / model */}
              <div className="flex flex-col gap-2">
                <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/10" />
                <div className="h-2.5 w-28 rounded bg-gray-100 dark:bg-white/5" />
              </div>

              {/* Item count */}
              <div className="mx-auto h-3.5 w-6 rounded bg-gray-200 dark:bg-white/10" />

              {/* Actions */}
              <div className="ml-auto h-7 w-7 rounded-lg bg-gray-100 dark:bg-white/5" />
            </div>
          ))}
        </div>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
        <div className="h-7 w-20 rounded-lg bg-gray-100 dark:bg-white/5" />
        <div className="h-3 w-28 rounded bg-gray-100 dark:bg-white/5" />
        <div className="h-7 w-16 rounded-lg bg-gray-100 dark:bg-white/5" />
      </div>
    </div>
  );
}
