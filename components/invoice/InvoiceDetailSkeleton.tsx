export default function InvoiceDetailSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0f1420]">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-3 dark:border-white/15 dark:bg-[#161d2e] sm:px-6 sm:py-4 md:px-10 md:pt-6">
        <div className="flex items-center gap-4">
          <div className="hidden h-8 w-8 animate-pulse rounded-lg bg-gray-200 dark:bg-white/10 sm:block" />

          <div className="space-y-2">
            <div className="h-5.5 w-40 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-3 w-52 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="h-8 w-8 animate-pulse rounded-full bg-gray-100 dark:bg-white/[0.06] sm:w-20" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-gray-100 dark:bg-white/[0.06] sm:w-28" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-gray-200 dark:bg-white/10 sm:w-36" />
        </div>
      </div>

      {/* Invoice content */}
      <div className="mx-auto max-w-4xl px-4 py-6">
        {/* Invoice metadata */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <div className="space-y-2">
              <div className="h-3 w-12 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-6 w-24 animate-pulse rounded-md bg-gray-200 dark:bg-white/10" />
            </div>

            <div className="space-y-2">
              <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-5 w-32 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
          </div>

          <div className="flex w-full justify-end gap-6 sm:w-auto">
            <div className="space-y-2 text-right">
              <div className="ml-auto h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="ml-auto h-6 w-28 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            </div>
            <div className="space-y-2 text-right">
              <div className="ml-auto h-3 w-20 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="ml-auto h-6 w-24 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            </div>
          </div>
        </div>

        {/* Invoice workflow */}
        <div className="space-y-2">
          {/* Step 1: Create */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/15 dark:bg-[#161d2e]">
            <div className="flex items-start gap-4">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-blue-100 dark:bg-blue-400/10" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
                <div className="h-3 w-56 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              </div>
              <div className="h-7 w-24 animate-pulse rounded-full bg-gray-100 dark:bg-white/[0.06]" />
            </div>
          </div>

          <div className="ml-[26px] h-4 w-[2px] bg-gray-200 dark:bg-white/10" />

          {/* Step 2: Send and reminders */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/15 dark:bg-[#161d2e]">
            <div className="flex items-start gap-4">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-blue-100 dark:bg-blue-400/10" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-12 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
                <div className="h-3 w-48 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              </div>
              <div className="h-7 w-24 animate-pulse rounded-full bg-gray-200 dark:bg-white/10" />
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-gray-100 p-4 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="h-4 w-56 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
                <div className="h-7 w-24 animate-pulse rounded-full bg-gray-100 dark:bg-white/[0.06]" />
              </div>
              <div className="h-3 w-64 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              <div className="flex flex-wrap gap-2">
                <div className="h-6 w-20 animate-pulse rounded-lg bg-gray-100 dark:bg-white/[0.06]" />
                <div className="h-6 w-24 animate-pulse rounded-lg bg-gray-100 dark:bg-white/[0.06]" />
                <div className="h-6 w-16 animate-pulse rounded-lg bg-gray-100 dark:bg-white/[0.06]" />
              </div>
              <div className="flex justify-end border-t border-gray-100 pt-3 dark:border-white/10">
                <div className="h-7 w-28 animate-pulse rounded-lg bg-gray-100 dark:bg-white/[0.06]" />
              </div>
            </div>
          </div>

          <div className="ml-[26px] h-4 w-[2px] bg-gray-200 dark:bg-white/10" />

          {/* Step 3: Payments */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/15 dark:bg-[#161d2e]">
            <div className="flex items-start gap-4">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-blue-100 dark:bg-blue-400/10" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-36 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
                <div className="h-3 w-52 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              </div>
              <div className="h-7 w-28 animate-pulse rounded-full bg-gray-200 dark:bg-white/10" />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="h-3 w-44 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              <div className="h-3 w-48 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
          </div>
        </div>

        {/* Invoice type tabs */}
        <div className="my-6 flex justify-center">
          <div className="flex gap-1 rounded-full bg-[#e4f2fe] p-1 dark:bg-[#1C1F30]">
            <div className="h-9 w-24 animate-pulse rounded-full bg-white dark:bg-white/10" />
            <div className="h-9 w-32 animate-pulse rounded-full bg-blue-100/70 dark:bg-white/[0.04]" />
            <div className="h-9 w-24 animate-pulse rounded-full bg-blue-100/70 dark:bg-white/[0.04]" />
          </div>
        </div>

        {/* Invoice document preview */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-5 dark:border-white/15 dark:bg-[#161d2e] sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-6 dark:border-white/10">
            <div className="space-y-3">
              <div className="h-8 w-32 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-3 w-40 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              <div className="h-3 w-32 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
            <div className="space-y-2 text-right">
              <div className="ml-auto h-6 w-28 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="ml-auto h-3 w-20 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
          </div>

          <div className="my-7 grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="h-3 w-20 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-4 w-32 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              <div className="h-3 w-40 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
            <div className="space-y-3">
              <div className="h-3 w-20 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-4 w-28 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              <div className="h-3 w-36 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
          </div>

          {/* Table heading */}
          <div className="mb-3 flex gap-4 border-y border-gray-200 py-3 dark:border-white/10">
            <div className="h-3 w-1/2 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            <div className="ml-auto h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Table rows */}
          <div className="space-y-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
                <div className="h-3 w-12 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
                <div className="h-3 w-12 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
                <div className="ml-auto h-3 w-16 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="mt-8 ml-auto max-w-[220px] space-y-3 border-t border-gray-100 pt-5 dark:border-white/10">
            <div className="flex justify-between gap-4">
              <div className="h-3 w-16 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
              <div className="h-3 w-20 animate-pulse rounded bg-gray-100 dark:bg-white/[0.06]" />
            </div>
            <div className="flex justify-between gap-4">
              <div className="h-4 w-20 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-4 w-24 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
