function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function ProviderPickerSkeleton() {
  return (
    <section>
      {/* Section heading */}
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-64 max-w-full" />
      </div>

      {/* Provider cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="relative flex min-h-[218px] flex-col overflow-hidden rounded-[20px] border border-slate-200 bg-white dark:border-[#293750] dark:bg-[#182338]"
          >
            {/* Brand accent strip */}
            <Skeleton className="h-1 w-full rounded-none" />

            {/* Main content */}
            <div className="flex flex-1 flex-col p-4">
              {/* Logo and status */}
              <div className="flex items-start justify-between gap-3">
                <Skeleton className="size-[72px] shrink-0 rounded-[20px]" />

                <div className="flex flex-col items-end gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="size-7 rounded-full" />
                </div>
              </div>

              {/* Provider details */}
              <div className="mt-5 min-w-0">
                <Skeleton className="h-4 w-32 max-w-full" />
                <Skeleton className="mt-2 h-3 w-24 max-w-full" />

                <div className="mt-3 space-y-1.5">
                  <Skeleton className="h-2.5 w-full" />
                  <Skeleton className="h-2.5 w-4/5 max-w-full" />
                </div>
              </div>
            </div>

            {/* Bottom capability bar */}
            <div className="flex min-h-[43px] items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.025]">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                <Skeleton className="h-2.5 w-24 max-w-full" />
                <Skeleton className="h-2.5 w-28 max-w-full" />
              </div>

              <Skeleton className="h-3 w-16 shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ApiKeyFormSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#161d2e]">
      <div className="mb-6 flex items-center gap-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-56 max-w-full" />
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>

        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>

        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
    </div>
  );
}

function ProviderGuideSkeleton() {
  return (
    <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#161d2e]">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-48 max-w-full" />
        </div>
      </div>

      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-3 w-32 max-w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProviderFactsSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#161d2e]">
      <Skeleton className="mb-4 h-4 w-36" />

      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="mt-0.5 h-4 w-4 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AiTroubleNoteSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#161d2e]">
      <div className="flex items-start gap-3">
        <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      </div>
    </div>
  );
}

export default function ApiKeysSettingsSkeleton() {
  return (
    <div className="min-h-screen mx-auto w-full bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="w-full">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Date filter and Manage Employees button */}
          <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
            <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

        {/* ApiKeysScreen */}
        <div className="mt-6 space-y-6">
          <ProviderPickerSkeleton />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
            <div className="min-w-0">
              <ApiKeyFormSkeleton />
            </div>

            <div className="min-w-0 lg:row-span-2">
              <ProviderGuideSkeleton />
            </div>

            <div className="min-w-0">
              <ProviderFactsSkeleton />
            </div>
          </div>

          <AiTroubleNoteSkeleton />
        </div>
      </div>
    </div>
  );
}
