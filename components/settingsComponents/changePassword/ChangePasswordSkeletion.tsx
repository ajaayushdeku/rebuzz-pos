function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

export default function ChangePasswordSkeleton() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

        {/* Main content */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Account security form */}
          <div className="overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white dark:border-white/10 dark:bg-[#161d2e]">
            {/* Card heading */}
            <div className="flex items-center gap-3 px-6 pt-6 pb-3">
              <Skeleton className="h-8 w-8 shrink-0 rounded-lg sm:h-11 sm:w-11 sm:rounded-xl" />

              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
            </div>

            {/* Password fields */}
            <div className="space-y-5 p-6">
              {["current", "new", "confirm"].map((field) => (
                <div key={field} className="space-y-2">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-[52px] w-full rounded-lg" />

                  {/* Extra space for the new password strength area */}
                  {field === "new" && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-3 w-16" />
                        <Skeleton className="h-3 w-12" />
                      </div>

                      <div className="flex gap-1.5">
                        {[1, 2, 3, 4].map((item) => (
                          <Skeleton
                            key={item}
                            className="h-2 flex-1 rounded-full"
                          />
                        ))}
                      </div>

                      <div className="grid grid-cols-1 gap-x-4 gap-y-2 rounded-xl border border-[#e3e3e3] p-3 sm:grid-cols-2 dark:border-white/10">
                        {[1, 2, 3, 4, 5].map((item) => (
                          <div key={item} className="flex items-center gap-2">
                            <Skeleton className="h-3.5 w-3.5 shrink-0 rounded-full" />
                            <Skeleton className="h-3 w-32 max-w-full" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Submit area */}
            <div className="border-t border-[#e8eaed] bg-[#f8f9fa] px-6 py-4 dark:border-white/10 dark:bg-[#1b2436]">
              <Skeleton className="h-[48px] w-full rounded-lg" />
            </div>
          </div>

          {/* Password guidance */}
          <div className="space-y-5 rounded-2xl border border-[#e3e3e3] bg-white p-6 dark:border-white/10 dark:bg-[#161d2e]">
            <Skeleton className="h-4 w-36" />

            {[1, 2, 3].map((item) => (
              <div key={item} className="flex gap-3">
                <Skeleton className="mt-0.5 h-4 w-4 shrink-0 rounded" />

                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3 w-40 max-w-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-4/5 max-w-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
