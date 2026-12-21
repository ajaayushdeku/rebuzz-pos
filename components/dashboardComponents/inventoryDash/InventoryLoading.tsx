import { ProductCardGridSkeleton } from "@/components/dashboardComponents/inventoryDash/InventorySkeletons";

export default function InventoryLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
        </div>

        {/* Products / Analytics tabs */}
        <div className="flex items-center gap-1 rounded-xl border border-gray-200 bg-gray-100/80 p-1 dark:border-white/10 dark:bg-white/[0.05]">
          <div className="h-8 w-24 animate-pulse rounded-lg bg-gray-200 dark:bg-white/[0.08]" />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-gray-200 dark:bg-white/[0.08]" />
        </div>
      </div>

      {/* Sticky inventory toolbar */}
      <div className="sticky top-0 z-30 -mx-6 flex justify-end bg-transparent px-6 py-1.5 md:-mx-10 md:px-10">
        <div className="w-full max-w-full overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-[0_6px_10px_-14px_rgba(15,23,42,0.45)] dark:border-white/10 dark:bg-[#161d2e]/95">
          <div className="space-y-2 px-3 py-2">
            {/* Row 1: Product view + Date filter + Add Stock */}
            <div className="flex min-w-0 items-center justify-between gap-2">
              {/* Grid / List toggle */}
              <div className="flex items-center gap-2">
                <div className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 dark:border-white/10 dark:bg-white/[0.05]">
                  <div className="h-8 w-16 animate-pulse rounded-lg bg-gray-200 dark:bg-white/[0.08]" />
                  <div className="h-8 w-16 animate-pulse rounded-lg bg-gray-200 dark:bg-white/[0.08]" />
                </div>

                <div className="hidden h-3 w-20 animate-pulse rounded sm:block bg-gray-200 dark:bg-gray-800" />
              </div>

              {/* Date range + Add Stock */}
              <div className="flex shrink-0 items-center gap-1.5">
                <div className="h-8 w-32 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800 sm:w-36" />
                <div className="h-8 w-8 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800 sm:w-24" />
              </div>
            </div>

            {/* Row 2: Category layout toggles + category pills */}
            <div className="flex min-w-0 items-center gap-1.5 border-t border-slate-100 pt-2 dark:border-white/[0.07]">
              {/* Category layout controls */}
              <div className="flex shrink-0 items-center gap-1">
                <div className="h-7 w-7 animate-pulse rounded-full bg-gray-200 dark:bg-white/[0.08]" />
                <div className="h-7 w-7 animate-pulse rounded-full bg-gray-200 dark:bg-white/[0.08]" />
              </div>

              <div className="mx-1 h-6 w-px shrink-0 bg-[#dadce0] dark:bg-white/15" />

              {/* Category chips */}
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                {[48, 76, 64, 88, 72, 92, 68].map((width, index) => (
                  <div
                    key={index}
                    className="h-6 shrink-0 animate-pulse rounded-full bg-gray-200/80 dark:bg-white/[0.08]"
                    style={{ width }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Products panel */}
      <div className="mt-6 space-y-6">
        <ProductCardGridSkeleton />
      </div>
    </div>
  );
}
