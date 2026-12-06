import ChartSkeleton from "@/components/ui/chartskeleton";
import TableSkeleton from "@/components/ui/tableskeleton";

import {
  ProfitStatsSkeleton,
  ProfitPerProductSkeleton,
  DayTimeProfitHeatmapSkeleton,
} from "@/components/dashboardComponents/profitcostDash/ProfitCostSkeletons";
import { PageHeaderSkeleton } from "@/components/ui/PageHeader";

export default function ProfitCostLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Page Header */}
      <PageHeaderSkeleton />

      <div className="flex flex-col gap-6 ">
        {/* Profit Statistics */}
        <ProfitStatsSkeleton />

        {/* Gross Profit Trend */}
        <ChartSkeleton />

        {/* Gross Profit vs COGS vs Net Profit */}
        <ChartSkeleton />

        {/* Profit Per Product */}
        <ProfitPerProductSkeleton />

        {/* Refund Analysis */}
        <TableSkeleton rows={4} />

        {/* Profit Waterfall and Variance */}
        <ChartSkeleton />
        <ChartSkeleton />

        {/* Menu Engineering and Margin Forecast */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>

        {/* Revenue Flow */}
        <ChartSkeleton />

        {/* Prime Cost and Unit Economics */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>

        {/* Break Even Margin Safety */}
        <ChartSkeleton />

        {/* Day Time Profit Heatmap */}
        <DayTimeProfitHeatmapSkeleton />

        {/* What If Scenario Planner */}
        <ChartSkeleton />

        {/* Refund Breakdown */}
        <ChartSkeleton />
      </div>
    </div>
  );
}
