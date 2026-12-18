/**
 * Loading skeletons for the Inventory dashboard. The inventory wrappers use
 * suspense queries, so these render as Suspense fallbacks and mirror each
 * component's layout to avoid a shift when data arrives.
 */

/** Title + subtitle stack, matching <ComponentHeader />. */
function HeaderSkeleton({
  titleWidth = "w-44",
  subWidth = "w-64",
}: {
  titleWidth?: string;
  subWidth?: string;
}) {
  return (
    <div className="space-y-2">
      <div
        className={`h-4 ${titleWidth} bg-gray-200 rounded dark:bg-white/15`}
      />
      <div className={`h-3 ${subWidth} bg-gray-100 rounded dark:bg-white/10`} />
    </div>
  );
}

/** Matches <InventoryAlerts /> — stacked alert banners. */
export function InventoryAlertsSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-3 mb-6 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-start gap-3 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 dark:bg-white/5 dark:border-white/15"
        >
          <div className="w-4 h-4 rounded-full bg-gray-200 mt-0.5 shrink-0 dark:bg-white/15" />
          <div className="h-3 w-2/3 bg-gray-200 rounded dark:bg-white/15" />
        </div>
      ))}
    </div>
  );
}

/** Matches <ProductCardGrid /> — search/sort toolbar above a card grid. */
export function ProductCardGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div className="animate-pulse">
      {/* Search, sort and stock filters */}
      <div className="mb-4 mt-6 flex w-full animate-pulse flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative min-w-0 flex-1">
          <div className="h-10 w-full rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex h-full items-center gap-3 px-3">
              <div className="h-3.5 w-3.5 shrink-0 rounded-full bg-gray-200 dark:bg-white/[0.12]" />
              <div className="h-3 w-32 rounded bg-gray-200 dark:bg-white/[0.12]" />
            </div>
          </div>
        </div>

        {/* Sort and stock controls */}
        <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:shrink-0">
          {/* Sort */}
          <div className="flex h-10 min-w-0 flex-1 items-center gap-1.5 lg:flex-none lg:gap-2">
            <div className="h-3.5 w-3.5 shrink-0 rounded bg-gray-200 dark:bg-white/[0.12]" />

            <div className="h-10 min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 dark:border-white/10 dark:bg-white/[0.04] lg:w-[170px] lg:flex-none">
              <div className="flex h-full items-center justify-between gap-2">
                <div className="h-3 w-20 rounded bg-gray-200 dark:bg-white/[0.12]" />
                <div className="h-3 w-3 rounded bg-gray-200 dark:bg-white/[0.12]" />
              </div>
            </div>
          </div>

          {/* Vertical divider */}
          <div className="mx-0.5 hidden h-6 w-px shrink-0 bg-gray-200 dark:bg-white/15 lg:block" />

          {/* Stock filters */}
          <div className="flex min-w-0 flex-1 items-center lg:flex-none lg:gap-2.5">
            <div className="hidden h-3 w-9 shrink-0 rounded bg-gray-200 dark:bg-white/[0.12] lg:block" />

            <div className="flex w-full min-w-0 items-center gap-0.5 rounded-xl border border-gray-200/80 bg-gray-100/80 p-0.5 dark:border-white/10 dark:bg-white/[0.04] lg:w-auto">
              {Array.from({ length: 3 }, (_, i) => (
                <div
                  key={i}
                  className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-1.5 py-2 lg:flex-none lg:gap-1.5 lg:px-3"
                >
                  <div className="h-3.5 w-3.5 shrink-0 rounded bg-gray-200 dark:bg-white/[0.12]" />

                  <div className="hidden h-3 w-12 rounded bg-gray-200 dark:bg-white/[0.12] md:block" />

                  <div className="h-5 min-w-[22px] rounded-md bg-gray-200/80 dark:bg-white/[0.08] lg:w-7" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Product card grid */}
      <div className="mb-3 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: cards }, (_, i) => (
          <div
            key={i}
            className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white p-2.5 dark:border-white/10 dark:bg-[#161d2e] sm:p-3"
          >
            {/* Product image */}
            <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-lg bg-gray-100 dark:bg-white/[0.05]">
              <div className="h-full w-full rounded-lg bg-gray-200/80 dark:bg-white/[0.08]" />

              {/* Image badge */}
              <div className="absolute left-2 top-2">
                <div className="h-5 w-14 rounded-full bg-gray-200 dark:bg-white/[0.12]" />
              </div>

              {/* Image action */}
              <div className="absolute right-2 top-2">
                <div className="h-7 w-7 rounded-lg bg-gray-200 dark:bg-white/[0.12]" />
              </div>
            </div>

            {/* Product information */}
            <div className="space-y-2">
              <div className="h-3.5 w-[85%] rounded bg-gray-200 dark:bg-white/[0.12]" />
              <div className="h-3 w-[55%] rounded bg-gray-100 dark:bg-white/[0.07]" />

              {/* Price and stock */}
              <div className="flex items-end justify-between gap-2 pt-1">
                <div className="space-y-1.5">
                  <div className="h-2.5 w-10 rounded bg-gray-100 dark:bg-white/[0.07]" />
                  <div className="h-5 w-20 rounded bg-gray-200 dark:bg-white/[0.12]" />
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <div className="h-2.5 w-10 rounded bg-gray-100 dark:bg-white/[0.07]" />
                  <div className="h-4 w-12 rounded bg-gray-200 dark:bg-white/[0.12]" />
                </div>
              </div>
            </div>

            {/* Card footer */}
            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 dark:border-white/[0.07]">
              <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/[0.07]" />

              <div className="flex items-center gap-1.5">
                <div className="h-7 w-7 rounded-lg bg-gray-200 dark:bg-white/[0.12]" />
                <div className="h-7 w-7 rounded-lg bg-gray-200 dark:bg-white/[0.12]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Matches <FastSlowMovingItems /> — two side-by-side cards, each listing
 * items as bordered rows.
 */
export function FastSlowMovingItemsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
      {Array.from({ length: 2 }).map((_, card) => (
        <div
          key={card}
          className="bg-white dark:bg-[#161d2e] rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col gap-4 dark:border-white/10"
        >
          <HeaderSkeleton titleWidth="w-36" subWidth="w-52" />
          <div className="space-y-2">
            {Array.from({ length: rows }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-xl border border-gray-100 dark:border-white/10"
              >
                <div className="space-y-1.5">
                  <div className="h-3 w-32 bg-gray-200 rounded dark:bg-white/15" />
                  <div className="h-2.5 w-20 bg-gray-100 rounded dark:bg-white/10" />
                </div>
                <div className="h-4 w-16 bg-gray-200 rounded dark:bg-white/15" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const MOVEMENT_BAR_WIDTHS = ["88%", "70%", "56%", "42%", "28%"];

/**
 * Matches <StockMovementChart /> — a header above rows of
 * "label + horizontal progress bar".
 */
export function StockMovementChartSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-gray-200 shadow-sm p-5 flex-1 animate-pulse dark:border-white/15">
      <div className="mb-6">
        <HeaderSkeleton titleWidth="w-40" subWidth="w-56" />
      </div>

      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-3 w-15 bg-gray-200 rounded shrink-0 dark:bg-white/15" />
            <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden dark:bg-white/10">
              <div
                className="h-4 bg-gray-200 rounded-full dark:bg-white/15"
                style={{
                  width: MOVEMENT_BAR_WIDTHS[i % MOVEMENT_BAR_WIDTHS.length],
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Matches <InventoryMovementAnalysis /> — a header above category blocks
 * separated by dividers.
 */
export function InventoryMovementAnalysisSkeleton({
  rows = 4,
}: {
  rows?: number;
}) {
  return (
    <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-gray-200 shadow-sm p-5 flex-1 animate-pulse dark:border-white/15">
      <div className="mb-6">
        <HeaderSkeleton titleWidth="w-48" subWidth="w-60" />
      </div>

      <div className="space-y-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="border-b border-gray-100 pb-4 last:border-0 last:pb-0 dark:border-white/10"
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-gray-200 dark:bg-white/15" />
                <div className="h-3 w-28 bg-gray-200 rounded dark:bg-white/15" />
              </div>
              <div className="h-3 w-16 bg-gray-100 rounded dark:bg-white/10" />
            </div>
            <div className="w-full h-2 bg-gray-100 rounded-full dark:bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Matches <PredictiveRestockingSuggestions /> — a header above a 4-column
 * restocking table.
 */
export function PredictiveRestockingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-gray-200 shadow-sm p-5 animate-pulse dark:border-white/15">
      <div className="mb-6">
        <HeaderSkeleton titleWidth="w-52" subWidth="w-72" />
      </div>

      <div className="bg-white dark:bg-[#161d2e] rounded-xl border border-gray-200 shadow-sm overflow-x-auto dark:border-white/15">
        <table className="w-full text-sm min-w-[700px]">
          <thead>
            <tr className="border-b border-gray-100 dark:border-white/10">
              {["w-24", "w-20", "w-20", "w-24"].map((w, i) => (
                <th key={i} className="pb-3 pt-3 px-4">
                  <div
                    className={`h-3 ${w} bg-gray-100 rounded dark:bg-white/10 ${
                      i > 0 ? "ml-auto" : ""
                    }`}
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
                <td className="py-3 px-4">
                  <div className="h-3 w-32 bg-gray-200 rounded dark:bg-white/15" />
                </td>
                <td className="py-3 px-4">
                  <div className="h-3 w-16 bg-gray-100 rounded ml-auto dark:bg-white/10" />
                </td>
                <td className="py-3 px-4">
                  <div className="h-3 w-16 bg-gray-100 rounded ml-auto dark:bg-white/10" />
                </td>
                <td className="py-3 px-4">
                  <div className="h-5 w-20 bg-gray-100 rounded-full ml-auto dark:bg-white/10" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
