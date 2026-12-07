import { cn } from "@/lib/utils";

function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-muted dark:bg-white/10",
        className,
      )}
    />
  );
}

function SectionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 dark:bg-[#151d2b] sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-52 max-w-full" />
        </div>
      </div>

      <div className="space-y-4">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OfferPageLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        {/* Page header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Mobile Build / Preview tabs */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1 sm:rounded-xl xl:hidden">
            <div className="h-9 w-24 animate-pulse rounded-lg bg-gray-200 dark:bg-white/10" />
            <div className="h-9 w-24 animate-pulse rounded-lg bg-gray-200 dark:bg-white/10" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className=" h-px w-full bg-gray-200 dark:bg-white/10" />

        {/* Builder and preview */}
        <div className="grid grid-cols-1 items-start gap-6 pt-4 xl:grid-cols-[1fr_350px]">
          {/* Offer builder */}
          <div className="mt-2 min-w-0 space-y-5">
            <SectionSkeleton rows={3} />
            <SectionSkeleton rows={3} />
            <SectionSkeleton rows={4} />
            <SectionSkeleton rows={2} />

            {/* Footer actions */}
            <div className="flex flex-wrap justify-end gap-3">
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-32 rounded-lg" />
            </div>
          </div>

          {/* Phone preview */}
          <div className="mt-2 hidden min-w-0 xl:sticky xl:top-4 xl:block">
            <div className="rounded-xl border border-border bg-card p-5 dark:bg-[#151d2b]">
              <Skeleton className="mx-auto mb-5 h-5 w-36" />

              <div className="mx-auto w-full max-w-[280px] rounded-[2rem] border-[5px] border-muted p-3 dark:border-white/10">
                <Skeleton className="mb-4 h-5 w-20 rounded-full" />
                <Skeleton className="mb-4 aspect-[4/3] w-full rounded-xl" />

                <div className="space-y-3">
                  <Skeleton className="h-5 w-4/5" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
