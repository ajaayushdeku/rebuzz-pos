import { LiveTablesSkeleton } from "@/components/dashboardComponents/liveTables/LiveTablesSkeletons";

export default function LiveTablesLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto flex w-full flex-col">
        {/* Header */}
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-7 w-40 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
          </div>

          {/* Add Table button */}
          <div className="h-10 w-28 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        </div>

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
