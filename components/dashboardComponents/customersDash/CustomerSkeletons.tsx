/**
 * Loading skeletons for the Customers dashboard. Each mirrors the layout of the
 * component it stands in for, so the page doesn't shift when the server-awaited
 * data arrives.
 */

import { cn } from "@/lib/utils";
import { STAT_ROW_ITEM } from "../overviewDash/statRow";

const CARD_FRAME =
  "relative w-full rounded-2xl border border-[#e3e3e3] bg-white px-6 pb-5 pt-5 animate-pulse dark:bg-[#161d2e] dark:border-white/10";

/** Title + subtitle + icon stack, matching <ComponentHeader />. */
function HeaderSkeleton({
  titleWidth = "w-44",
  subWidth = "w-64",
}: {
  titleWidth?: string;
  subWidth?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {/* Icon placeholder */}
      <div className="h-9 w-9 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

      {/* Title + subtitle */}
      <div className="min-w-0 space-y-1.5">
        <div
          className={`h-4 ${titleWidth} max-w-full rounded bg-gray-200 dark:bg-white/15`}
        />
        <div
          className={`h-3 ${subWidth} max-w-full rounded bg-gray-100 dark:bg-white/10`}
        />
      </div>
    </div>
  );
}
const BAR_HEIGHTS = [58, 82, 46, 90, 68, 74, 52, 86];

function BarsSkeleton() {
  return (
    <div className="flex h-full w-full items-end gap-2 pt-4">
      {BAR_HEIGHTS.map((height, index) => (
        <div
          key={index}
          className="flex-1 rounded-t bg-gray-100 dark:bg-white/10"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  );
}

export function CustomerStatSkeleton() {
  return (
    <div
      className={cn(
        "w-full rounded-2xl border border-[#e3e3e3] bg-white px-3 py-4 animate-pulse md:px-6 md:py-6 dark:border-white/10 dark:bg-[#161d2e]",
        STAT_ROW_ITEM,
      )}
    >
      {/* Label + icon row */}
      <div className="flex items-end justify-between">
        <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10" />
        <div className="mb-1 h-4 w-4 rounded bg-gray-100 dark:bg-white/10" />
      </div>

      {/* Value */}
      <div className="pt-4">
        <div className="mb-3 h-7 w-32 rounded bg-gray-200 dark:bg-white/15" />
      </div>
    </div>
  );
}

/** Matches <LoyaltyTierChart /> — header then a bar chart. */
export function LoyaltyTierChartSkeleton() {
  return (
    <div className={cn(CARD_FRAME, "min-w-0")}>
      <div className="mb-5">
        <HeaderSkeleton titleWidth="w-40" subWidth="w-56" />
      </div>

      <div className="h-44 sm:h-56 md:h-64">
        <BarsSkeleton />
      </div>
    </div>
  );
}

/** Matches <CustomerSegmentationChart /> — donut above a 2-column legend. */
export function CustomerSegmentationSkeleton() {
  return (
    <div className={cn(CARD_FRAME, "min-w-0")}>
      <div className="mb-5">
        <HeaderSkeleton titleWidth="w-44" subWidth="w-52" />
      </div>

      <div className="flex flex-col">
        <div className="flex h-40 items-center justify-center sm:h-60">
          <div className="h-40 w-40 rounded-full border-[26px] border-gray-100 dark:border-white/10" />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex min-w-0 items-center justify-center gap-2"
            >
              <div className="h-2.5 w-2.5 shrink-0 rounded-full bg-gray-200 dark:bg-white/15" />
              <div className="h-3 w-16 max-w-full rounded bg-gray-100 dark:bg-white/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Matches <CustomerTrendChart /> — header then a 240px trend chart. */
export function CustomerTrendChartSkeleton() {
  return (
    <div className={CARD_FRAME}>
      <div className="mb-5">
        <HeaderSkeleton titleWidth="w-48" subWidth="w-72" />
      </div>

      <div className="h-[240px]">
        <BarsSkeleton />
      </div>
    </div>
  );
}

/**
 * Shared table-card skeleton for <TopCustomer /> and <AtRiskCustomer /> —
 * both render a 3-column table at min-w-[600px].
 */
export function CustomerTableSkeleton({
  rows = 5,
  titleWidth = "w-40",
  withBadge = false,
}: {
  rows?: number;
  titleWidth?: string;
  withBadge?: boolean;
}) {
  return (
    <div className={cn(CARD_FRAME, "overflow-hidden")}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <HeaderSkeleton titleWidth={titleWidth} subWidth="w-64" />

        {withBadge && (
          <div className="h-6 w-20 shrink-0 rounded-full border border-[#e3e3e3] bg-gray-100 dark:border-white/10 dark:bg-white/10" />
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b border-[#e8eaed] dark:border-white/10">
              {["w-8", "w-24", "w-20"].map((width, index) => (
                <th key={index} className="px-4 pb-3 pt-3">
                  <div
                    className={cn(
                      "h-3 rounded bg-gray-100 dark:bg-white/10",
                      width,
                      index === 2 && "mx-auto",
                    )}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: rows }).map((_, index) => (
              <tr
                key={index}
                className="border-b border-[#f0f1f2] last:border-0 dark:border-white/5"
              >
                <td className="px-4 py-3">
                  <div className="h-3 w-4 rounded bg-gray-100 dark:bg-white/10" />
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 shrink-0 rounded-full bg-gray-200 dark:bg-white/15" />

                    <div className="min-w-0 space-y-1.5">
                      <div className="h-3 w-28 max-w-full rounded bg-gray-200 dark:bg-white/15" />
                      <div className="h-2.5 w-20 max-w-full rounded bg-gray-100 dark:bg-white/10" />
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3">
                  <div className="mx-auto h-5 w-20 rounded-full bg-gray-100 dark:bg-white/10" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
