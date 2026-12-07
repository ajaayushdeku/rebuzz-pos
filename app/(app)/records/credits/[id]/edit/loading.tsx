export default function Loading() {
  return (
    <div className="min-h-screen px-0 pt-5 pb-0 sm:px-5 sm:py-8 md:px-10 animate-pulse">
      {/* Page header */}
      <div className="mb-5 flex flex-col justify-between gap-4 px-5 sm:mb-7 sm:flex-row sm:items-end sm:px-0">
        <div className="mt-0 space-y-3 sm:mt-2">
          <div className="h-7 w-48 rounded-md bg-gray-200 dark:bg-white/10 sm:h-8 sm:w-60 md:h-9" />
          <div className="h-3 w-36 rounded bg-gray-100 dark:bg-white/[0.06]" />
        </div>

        <div className="flex items-center justify-end gap-3">
          <div className="h-9 w-20 rounded-lg bg-gray-100 dark:bg-white/[0.07]" />
          <div className="h-9 w-32 rounded-lg bg-blue-100 dark:bg-blue-400/10" />
        </div>
      </div>

      {/* Invoice form */}
      <div className="overflow-hidden border border-gray-200 bg-white sm:rounded-xl dark:border-white/15 dark:bg-[#161d2e]">
        {/* Customer and invoice title */}
        <div className="grid grid-cols-1 gap-6 border-b border-gray-100 px-5 pt-5 pb-8 sm:grid-cols-2 dark:border-white/10">
          <div className="space-y-3">
            <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/[0.07]" />
            <div className="h-6 w-40 rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-3 w-52 max-w-full rounded bg-gray-100 dark:bg-white/[0.07]" />
            <div className="h-3 w-36 rounded bg-blue-100 dark:bg-blue-400/10" />
          </div>

          <div className="w-full space-y-2 sm:justify-self-end sm:max-w-xs">
            <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/[0.07]" />
            <div className="h-9 w-full rounded-md border border-gray-100 bg-gray-50 dark:border-white/10 dark:bg-white/[0.04]" />
            <div className="ml-auto h-3 w-28 rounded bg-gray-100 dark:bg-white/[0.07] sm:ml-0 sm:ml-auto" />
          </div>
        </div>

        {/* Items table */}
        <div className="overflow-hidden">
          <div className="min-w-[640px]">
            {/* Table header */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-4 border-b border-gray-100 bg-gray-50/80 px-5 py-4 dark:border-white/10 dark:bg-white/[0.03]">
              {[40, 16, 16, 16, 16].map((width, i) => (
                <div
                  key={i}
                  className="h-3 rounded bg-gray-200 dark:bg-white/10"
                  style={{ width: `${width}%` }}
                />
              ))}
            </div>

            {/* Item rows */}
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] items-center gap-4 border-b border-gray-100 px-5 py-5 dark:border-white/[0.07]"
              >
                <div className="space-y-2">
                  <div className="h-4 w-32 rounded bg-gray-200 dark:bg-white/10" />
                  <div className="h-3 w-20 rounded bg-gray-100 dark:bg-white/[0.06]" />
                </div>

                {[0, 1, 2, 3].map((field) => (
                  <div
                    key={field}
                    className="h-8 w-full max-w-[75px] rounded-md bg-gray-100 dark:bg-white/[0.06]"
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Discount section */}
        <div className="border-b border-gray-100 px-5 py-5 dark:border-white/10">
          <div className="mb-4 h-3 w-20 rounded bg-gray-200 dark:bg-white/10" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="h-8 w-36 rounded-md bg-gray-100 dark:bg-white/[0.06]" />
            <div className="h-4 w-24 rounded bg-gray-100 dark:bg-white/[0.06]" />
          </div>
        </div>

        {/* Tax and totals */}
        <div className="border-b border-gray-100 px-5 py-5 dark:border-white/10">
          <div className="mb-4 h-3 w-12 rounded bg-gray-200 dark:bg-white/10" />
          <div className="ml-auto max-w-xs space-y-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="flex items-center justify-between gap-8"
              >
                <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/[0.06]" />
                <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/10" />
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
              <div className="h-4 w-24 rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-5 w-24 rounded bg-blue-100 dark:bg-blue-400/10" />
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="border-t border-gray-200 bg-gray-50/80 px-5 py-4 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="mb-2 h-3 w-24 rounded bg-gray-200 dark:bg-white/10" />
          <div className="h-9 w-full rounded-lg border border-gray-100 bg-white dark:border-white/10 dark:bg-[#151b28]" />
        </div>
      </div>
    </div>
  );
}
