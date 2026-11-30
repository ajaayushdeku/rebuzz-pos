function HeaderSkeleton() {
  return (
    <div className="mb-6 space-y-2">
      <div className="h-7 w-40 animate-pulse rounded bg-gray-200 dark:bg-white/10" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded bg-gray-200 dark:bg-white/10" />
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white dark:border-white/10 dark:bg-[#161d2e]">
      <div className="flex flex-col items-center gap-4 px-6 pb-6 pt-10">
        <div className="h-36 w-36 animate-pulse rounded-full bg-gray-100 dark:bg-white/10" />
        <div className="h-6 w-52 animate-pulse rounded bg-gray-100 dark:bg-white/10" />
        <div className="flex gap-2">
          <div className="h-6 w-24 animate-pulse rounded-full bg-gray-100 dark:bg-white/10" />
          <div className="h-6 w-36 animate-pulse rounded-full bg-gray-100 dark:bg-white/10" />
        </div>
      </div>

      {[{ fields: 2 }, { fields: 2 }, { fields: 1 }].map((section, index) => (
        <div
          key={index}
          className="border-t border-[#e8eaed] px-6 py-5 dark:border-white/10"
        >
          <div className="mb-4 space-y-2">
            <div className="h-4 w-32 animate-pulse rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-3 w-64 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/10" />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: section.fields }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-24 animate-pulse rounded bg-gray-100 dark:bg-white/10" />
                <div className="h-4 w-40 max-w-full animate-pulse rounded bg-gray-100 dark:bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Loading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        <HeaderSkeleton />
        <ProfileSkeleton />
      </div>
    </div>
  );
}
