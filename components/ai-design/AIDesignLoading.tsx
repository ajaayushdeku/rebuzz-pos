function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-muted dark:bg-white/10 ${className}`}
    />
  );
}

function WorkflowStepSkeleton() {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2.5 rounded-xl border border-border/80 bg-background/60 p-2.5 sm:flex-row sm:gap-3 sm:p-3">
      <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
      <div className="hidden min-w-0 flex-1 space-y-2 sm:block">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-3 w-12 sm:hidden" />
    </div>
  );
}

export default function AIDesignLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        {/* Page header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-40" />
          </div>

          {/* Create / Designs / Settings tabs */}
          <div className="flex items-center gap-1 overflow-hidden rounded-lg border border-border bg-muted/50 p-1 sm:rounded-xl">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-10 rounded-lg sm:w-24" />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-8 pt-4">
        {/* Design tab header */}
        <div className="space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-7 w-64 max-w-full" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-3/4 max-w-md" />
        </div>

        {/* Three-step workflow */}
        <div className="grid grid-cols-3 gap-4 sm:gap-10">
          {Array.from({ length: 3 }).map((_, index) => (
            <WorkflowStepSkeleton key={index} />
          ))}
        </div>

        {/* Chat and output */}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
          {/* Main chat panel */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {/* Chat header */}
            <div className="flex flex-col gap-3 border-b border-border bg-muted/30 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 shrink-0 rounded-2xl" />

                <div className="space-y-2">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-52 max-w-full" />
                  <Skeleton className="h-3 w-36" />
                </div>
              </div>

              <div className="flex flex-row-reverse items-center justify-between gap-3 sm:flex-col sm:items-end">
                <Skeleton className="h-8 w-24 rounded-full" />
                <Skeleton className="h-7 w-40 max-w-full rounded-full" />
              </div>
            </div>

            {/* Welcome message */}
            <div className="min-h-[300px] max-h-[520px] space-y-5 overflow-hidden p-4 sm:p-6">
              <div className="flex gap-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <div className="max-w-[85%] space-y-2 rounded-2xl bg-muted p-4">
                  <Skeleton className="h-3 w-52 max-w-full" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                  <Skeleton className="h-3 w-44 max-w-full" />
                </div>
              </div>
            </div>

            {/* Prompt suggestions */}
            <div className="border-t border-border bg-muted/20 px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
                <Skeleton className="h-4 w-4" />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/80 p-3"
                  >
                    <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3 w-28 max-w-full" />
                      <Skeleton className="h-3 w-36 max-w-full" />
                    </div>
                    <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
                  </div>
                ))}
              </div>
            </div>

            {/* Message input */}
            <div className="border-t border-border bg-muted/30 p-4 sm:p-6">
              <Skeleton className="mb-3 h-4 w-48" />
              <div className="mb-3 flex flex-wrap gap-3">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-28" />
              </div>

              <div className="rounded-xl border border-border bg-background p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="mt-3 h-4 w-1/2" />

                <div className="mt-5 flex items-center justify-between">
                  <div className="flex gap-2">
                    <Skeleton className="h-9 w-9 rounded-lg" />
                    <Skeleton className="h-9 w-9 rounded-lg" />
                  </div>
                  <Skeleton className="h-9 w-24 rounded-lg" />
                </div>
              </div>

              <Skeleton className="mt-3 h-3 w-3/4 max-w-md" />
            </div>
          </div>

          {/* Design output placeholder */}
          <aside className="xl:sticky xl:top-6">
            <div className="rounded-2xl border border-dashed border-border bg-card/70 p-6 sm:p-8">
              <div className="mx-auto max-w-sm space-y-3 text-center">
                <Skeleton className="mx-auto h-11 w-11 rounded-xl" />
                <Skeleton className="mx-auto h-4 w-48" />
                <Skeleton className="mx-auto h-3 w-full max-w-xs" />
                <Skeleton className="mx-auto h-3 w-4/5 max-w-xs" />
              </div>
            </div>
          </aside>
        </div>

        {/* How it works */}
        <section className="space-y-5">
          <div className="space-y-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="rounded-xl border border-border bg-card p-5"
              >
                <Skeleton className="h-4 w-8" />
                <Skeleton className="mt-4 h-4 w-32 max-w-full" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-4/5" />
              </div>
            ))}
          </div>
        </section>

        {/* Helpful tip */}
        <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/20">
          <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-full max-w-2xl" />
            <Skeleton className="h-3 w-4/5 max-w-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
