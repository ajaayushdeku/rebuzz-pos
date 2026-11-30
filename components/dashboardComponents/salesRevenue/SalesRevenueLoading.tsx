import TableSkeleton from "@/components/ui/tableskeleton";
import ChartSkeleton from "@/components/ui/chartskeleton";

import {
  PeakHoursAnalysisSkeleton,
  PeakDaysAnalysisSkeleton,
} from "@/components/dashboardComponents/salesRevenue/SalesRevenueSkeletons";

export default function SalesRevenueLoading() {
  return (
    <div className="flex min-h-screen flex-col gap-6">
      {/* Revenue vs Profit */}
      <ChartSkeleton />

      {/* Sales Trend */}
      <ChartSkeleton />

      {/* Forecast and Target Tracker */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>

      {/* Peak Hours and Peak Days */}
      <PeakHoursAnalysisSkeleton />
      <PeakDaysAnalysisSkeleton />

      {/* Top and Slow Products */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TableSkeleton rows={5} />
        <TableSkeleton rows={5} />
      </div>

      {/* Time-wise Product Analysis */}
      <ChartSkeleton />

      {/* Campaign and Price Change Analysis */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
