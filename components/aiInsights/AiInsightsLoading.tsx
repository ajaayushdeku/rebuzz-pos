export default function AiInsightsLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto flex w-full flex-col">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

        <div className="flex flex-col gap-3">
          {/* Period selector skeleton */}
          <div className="sticky top-1 z-10 -mx-2 sm:mx-0 animate-pulse">
            {/* Date range and generation status */}
            {/* <div className="flex min-w-0 items-center justify-end gap-3 px-2 ">
              <div className="h-3 w-32 rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/10" />
            </div> */}

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#161d2e]">
              {/* Compact period controls */}
              <div className="px-3 py-2.5 sm:px-4 sm:py-3">
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                  {/* Period selection */}
                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[0.9fr_1.1fr]">
                    {/* Period type switcher */}
                    <div className="flex h-10 min-w-0 items-center gap-1 rounded-lg border border-slate-200/70 bg-slate-50 p-1 dark:border-white/[0.06] dark:bg-[#101827]">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <div
                          key={index}
                          className={`h-7 min-w-0 flex-1 rounded-md ${
                            index === 0
                              ? "bg-white shadow-[0_1px_3px_rgba(15,23,42,0.10)] dark:bg-[#293750]"
                              : "bg-gray-200/70 dark:bg-white/[0.06]"
                          }`}
                        />
                      ))}
                    </div>

                    {/* Period dropdown */}
                    <div className="flex h-10 min-w-0 items-center rounded-lg border border-slate-200/70 bg-white px-3 dark:border-white/[0.06] dark:bg-[#101827]">
                      <div className="h-3 w-28 rounded bg-gray-200 dark:bg-white/10" />
                      <div className="ml-auto h-3 w-3 rounded-sm bg-gray-200 dark:bg-white/10" />
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex shrink-0 items-center justify-end gap-2">
                    <div className="h-8 w-8 rounded-lg border border-slate-200 bg-gray-100 dark:border-white/10 dark:bg-white/[0.06]" />
                    <div className="h-8 w-8 rounded-lg border border-slate-200 bg-gray-100 dark:border-white/10 dark:bg-white/[0.06]" />
                  </div>
                </div>
              </div>

              {/* Expandable category filters */}
              <div className="px-3 pb-2 sm:px-4">
                <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                  {[16, 20, 24, 20, 16, 24, 20].map((width, index) => (
                    <div
                      key={index}
                      className={`h-7 shrink-0 rounded-full border ${
                        index === 0
                          ? "border-slate-200 bg-slate-200/70 dark:border-white/10 dark:bg-white/10"
                          : "border-slate-200/70 bg-gray-100 dark:border-white/[0.06] dark:bg-white/[0.04]"
                      }`}
                      style={{ width: `${width * 4}px` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Progress visualizer — collapsed skeleton */}
          <div className="my-2 w-full animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-white/[0.08] dark:bg-[#161d2e] dark:shadow-none">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Icon + heading */}
              <div className="flex min-w-0 items-center gap-3">
                <div className="h-10 w-10 shrink-0 rounded-xl border border-blue-200/70 bg-gradient-to-br from-blue-100 to-indigo-100 dark:border-blue-400/20 dark:from-blue-500/20 dark:to-indigo-500/15" />

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="h-4 w-32 rounded bg-gray-200 dark:bg-white/15" />
                    <div className="h-4 w-16 rounded-full bg-gray-100 dark:bg-white/[0.07]" />
                  </div>
                  <div className="h-3 w-48 max-w-full rounded bg-gray-100 dark:bg-white/10" />
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                {/* Generate insights */}
                <div className="h-8 w-28 rounded-lg bg-gray-300 dark:bg-white/15" />

                {/* Completion count */}
                <div className="flex h-8 items-center gap-1 rounded-lg border border-slate-200/70 bg-slate-50/80 px-2 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <div className="h-3 w-7 rounded bg-gray-200 dark:bg-white/15" />
                  <div className="h-3 w-8 rounded bg-gray-100 dark:bg-white/10" />
                </div>

                {/* Expand / collapse */}
                <div className="h-8 w-8 rounded-lg border border-slate-200/70 bg-slate-50/80 dark:border-white/[0.08] dark:bg-white/[0.03]" />
              </div>
            </div>

            {/* Overall progress */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10" />
                <div className="h-3 w-8 rounded bg-gray-200 dark:bg-white/15" />
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.07]">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#244074]/30 via-blue-500/30 to-sky-400/30" />
              </div>
            </div>

            {/* Collapsed completion hint */}
            <div className="mt-3 flex items-center gap-1.5">
              <div className="h-3 w-3 shrink-0 rounded-full bg-gray-200 dark:bg-white/10" />
              <div className="h-3 w-52 max-w-full rounded bg-gray-100 dark:bg-white/10" />
            </div>
          </div>

          {/* Period price note */}
          {/* <div className="h-10 w-full animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" /> */}

          {/* Insight sections */}
          <div className="mt-2 flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#161d2e]"
              >
                {/* Section header */}
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* Section icon */}
                    <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/70 dark:border-blue-400/10 dark:bg-blue-400/10" />

                    {/* Title + subtitle */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="h-4 w-36 max-w-full rounded bg-gray-200 dark:bg-white/15" />
                      <div className="h-3 w-52 max-w-full rounded bg-gray-100 dark:bg-white/[0.07]" />
                    </div>
                  </div>

                  {/* Section action/status */}
                  <div className="h-7 w-20 shrink-0 rounded-lg border border-slate-200/70 bg-slate-50 dark:border-white/[0.06] dark:bg-white/[0.04]" />
                </div>

                {/* Section description */}
                <div className="mt-4 space-y-2">
                  <div className="h-3.5 w-full rounded bg-gray-100 dark:bg-white/[0.07]" />
                  <div className="h-3.5 w-4/5 max-w-full rounded bg-gray-100 dark:bg-white/[0.07]" />
                </div>

                {/* Insight content */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: 2 }).map((_, j) => (
                    <div
                      key={j}
                      className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.025]"
                    >
                      <div className="mb-3 flex items-center gap-2">
                        <div className="h-6 w-6 shrink-0 rounded-lg bg-gray-200/80 dark:bg-white/[0.09]" />
                        <div className="h-3 w-24 max-w-full rounded bg-gray-200 dark:bg-white/10" />
                      </div>

                      <div className="space-y-2">
                        <div className="h-3 w-full rounded bg-gray-200/80 dark:bg-white/[0.09]" />
                        <div className="h-3 w-4/5 rounded bg-gray-100 dark:bg-white/[0.06]" />
                        <div className="h-3 w-3/5 rounded bg-gray-100 dark:bg-white/[0.06]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
