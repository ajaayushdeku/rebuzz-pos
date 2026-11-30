import { StaffDetailSkeleton } from "./StaffDetailSkeletons";

function StaffDetailHeaderSkeleton() {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-pulse">
      {/* Employee information */}
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 shrink-0 rounded-full bg-gray-200 dark:bg-white/10" />

        <div className="space-y-2">
          <div className="h-5 w-36 rounded bg-gray-200 dark:bg-white/15" />
          <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10" />
        </div>
      </div>

      {/* Date range filter */}
      <div className="flex items-center gap-2">
        <div className="h-10 w-32 rounded-xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5" />
        <div className="h-10 w-32 rounded-xl border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/5" />
      </div>
    </div>
  );
}

export default function StaffDetailLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <StaffDetailHeaderSkeleton />
      <StaffDetailSkeleton />
    </div>
  );
}
