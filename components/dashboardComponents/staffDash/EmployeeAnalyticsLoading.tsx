import {
  StaffStatsSkeleton,
  StaffSalesChartSkeleton,
  StaffRevenueSkeleton,
  LatestShiftsSkeleton,
} from "@/components/dashboardComponents/staffDash/StaffSkeletons";

export default function EmployeeAnalyticsLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
        </div>

        {/* Date filter and Manage Employees button */}
        <div className="flex items-center justify-between gap-3">
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        </div>
      </div>

      {/* Analytics sections */}
      <div className="flex flex-col gap-6">
        <StaffStatsSkeleton />

        <StaffSalesChartSkeleton />

        <LatestShiftsSkeleton />

        <StaffRevenueSkeleton />
      </div>
    </div>
  );
}
