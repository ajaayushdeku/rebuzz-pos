import TableSkeleton from "@/components/ui/tableskeleton";
import {
  LoyaltyTierChartSkeleton,
  CustomerSegmentationSkeleton,
  CustomerTrendChartSkeleton,
  CustomerTableSkeleton,
  CustomerStatSkeleton,
} from "@/components/dashboardComponents/customersDash/CustomerSkeletons";
import { STAT_ROW } from "@/components/dashboardComponents/overviewDash/statRow";

export default function CustomerAnalyticsLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full min-w-0 space-y-3">
          <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
          <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
        </div>

        {/* Date filter and Manage Employees button */}
        <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        </div>
      </div>

      {/* PageHeader divider */}
      <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

      <div className="flex flex-col gap-6">
        {/* Customer statistics */}
        <div className={STAT_ROW}>
          {Array.from({ length: 4 }).map((_, i) => (
            <CustomerStatSkeleton key={i} />
          ))}
        </div>

        {/* Loyalty tiers and customer segmentation */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[3fr_2fr]">
          <LoyaltyTierChartSkeleton />
          <CustomerSegmentationSkeleton />
        </div>

        {/* Customer trends */}
        <CustomerTrendChartSkeleton />

        {/* Top customers */}
        <CustomerTableSkeleton titleWidth="w-36" />

        {/* At-risk customers */}
        <CustomerTableSkeleton titleWidth="w-40" withBadge />

        {/* Referral tracking */}
        <TableSkeleton rows={5} />
      </div>
    </div>
  );
}
