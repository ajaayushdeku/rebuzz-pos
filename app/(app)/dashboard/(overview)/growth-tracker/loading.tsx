import {
  GrowthStatsSkeleton,
  TargetVsActualSkeleton,
  YearOverYearSkeleton,
  GrowthByCategorySkeleton,
} from "@/components/dashboardComponents/overviewDash/growthtracker/GrowthSkeletons";

export default function Loading() {
  return (
    <div className="py-4 px-2 md:py-8 md:px-4">
      <div className="mb-4">
        <div className="space-y-2">
          <div className="h-6 w-40 animate-pulse rounded-md bg-gray-200 dark:bg-white/10" />
          <div className="h-3.5 w-72 max-w-full animate-pulse rounded-md bg-gray-100 dark:bg-white/[0.06]" />
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <GrowthStatsSkeleton />
        <TargetVsActualSkeleton />
        <YearOverYearSkeleton />
        <GrowthByCategorySkeleton />
      </div>
    </div>
  );
}
