import StatSkeleton from "@/components/ui/statskeleton";
import PieChartSkeleton from "@/components/ui/piechartskeleton";
import WinningStatSkeleton from "@/components/ui/winningstatskeleton";
import StorySkeleton from "@/components/ui/storyskeleton";
import TableSkeleton from "@/components/ui/tableskeleton";

import {
  WeeklyRevenueChartSkeleton,
  HourlySalesTrendSkeleton,
  TopItemsSkeleton,
  RecentTransactionsSkeleton,
} from "@/components/dashboardComponents/overviewDash/OverviewSkeletons";

import {
  STAT_ROW,
  STAT_ROW_ITEM,
} from "@/components/dashboardComponents/overviewDash/statRow";

export default function OverviewLoading() {
  return (
    <div className="w-full dark:bg-[#0f1420]">
      <div className="flex flex-col gap-6">
        {/* Overview statistics */}
        <div className={STAT_ROW}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={STAT_ROW_ITEM}>
              <StatSkeleton />
            </div>
          ))}
        </div>

        {/* Winning statistics */}
        <div className={STAT_ROW}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={STAT_ROW_ITEM}>
              <WinningStatSkeleton />
            </div>
          ))}
        </div>

        {/* Revenue and sales category */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
          <WeeklyRevenueChartSkeleton />
          <PieChartSkeleton />
        </div>

        {/* Hourly sales */}
        <HourlySalesTrendSkeleton />

        {/* Top items and payment methods */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
          <TopItemsSkeleton />
          <PieChartSkeleton />
        </div>

        {/* Transactions and low stock */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <RecentTransactionsSkeleton />
          <TableSkeleton rows={3} />
        </div>

        {/* AI insights */}
        <StorySkeleton />
      </div>
    </div>
  );
}
