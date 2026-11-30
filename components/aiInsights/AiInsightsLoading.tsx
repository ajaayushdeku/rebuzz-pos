export default function AiInsightsLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto flex w-full flex-col">
        {/* Page header */}
        <div className="mb-6 space-y-2">
          <div className="h-7 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-4 w-[520px] max-w-full animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
        </div>

        <div className="flex flex-col gap-3">
          {/* Period selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#161d2e]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="h-9 w-28 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
              <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
            </div>

            <div className="h-9 w-28 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          </div>

          {/* Progress visualizer */}
          <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#161d2e]">
            <div className="flex items-center justify-between gap-3">
              <div className="h-5 w-40 animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
              <div className="h-8 w-28 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
            </div>

            <div className="h-2 w-full animate-pulse rounded-full bg-gray-200 dark:bg-gray-800" />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5"
                />
              ))}
            </div>
          </div>

          {/* Period price note */}
          <div className="h-10 w-full animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />

          {/* Insight sections */}
          <div className="mt-2 flex flex-col gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#161d2e]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="h-5 w-40 animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
                  <div className="h-7 w-20 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
                </div>

                <div className="space-y-2">
                  <div className="h-4 w-full animate-pulse rounded-md bg-gray-100 dark:bg-white/5" />
                  <div className="h-4 w-4/5 animate-pulse rounded-md bg-gray-100 dark:bg-white/5" />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="h-24 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
                  <div className="h-24 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
