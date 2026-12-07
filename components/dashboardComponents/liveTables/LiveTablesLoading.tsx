import { LiveTablesSkeleton } from "@/components/dashboardComponents/liveTables/LiveTablesSkeletons";
import { PageHeaderSkeleton } from "@/components/ui/PageHeader";

export default function LiveTablesLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto flex w-full flex-col">
        <PageHeaderSkeleton />

        <div className="flex flex-col gap-4">
          {/* View toggle */}
          <div className="flex w-fit items-center gap-1 rounded-xl bg-[#e4f2fe] p-1 dark:bg-white/10">
            <div className="h-9 w-24 animate-pulse rounded-lg bg-white dark:bg-white/15" />
            <div className="h-9 w-28 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-700" />
          </div>

          {/* Table content */}
          <LiveTablesSkeleton />
        </div>
      </div>
    </div>
  );
}
