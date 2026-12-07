import TableSkeleton from "@/components/ui/tableskeleton";
import ChartSkeleton from "@/components/ui/chartskeleton";

import {
  PeakHoursAnalysisSkeleton,
  PeakDaysAnalysisSkeleton,
} from "@/components/dashboardComponents/salesRevenue/SalesRevenueSkeletons";
import { PageHeaderSkeleton } from "@/components/ui/PageHeader";

export default function SalesRevenueLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Page Header */}
      <PageHeaderSkeleton />

      <div className="flex flex-col gap-6">
        {/* Revenue vs Profit */}
        <ChartSkeleton />

        {/* Sales Trend */}
        <ChartSkeleton />

        {/* Forecast and Target Tracker */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 gap-4">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>

        {/* Peak Hours and Peak Days */}
        <PeakHoursAnalysisSkeleton />
        <PeakDaysAnalysisSkeleton />

        {/* Top and Slow Products */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 gap-4">
          <TableSkeleton rows={5} />
          <TableSkeleton rows={5} />
        </div>

        {/* Time-wise Product Analysis */}
        <ChartSkeleton />

        {/* Campaign and Price Change Analysis */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 gap-4">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      </div>
    </div>
  );
}
