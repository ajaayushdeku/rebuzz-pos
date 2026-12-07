function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

function SearchBandSkeleton() {
  return (
    <section className="rounded-3xl border border-[#e3ecfd] bg-gradient-to-br from-[#f4f8ff] via-white to-[#faf6ff] px-6 py-9 dark:border-white/10 dark:from-[#182039] dark:via-[#161d2e] dark:to-[#1e1a33] md:px-10 md:py-11">
      <div className="mx-auto flex max-w-2xl flex-col items-center">
        <Skeleton className="h-6 w-64 max-w-full" />
        <Skeleton className="mt-3 h-3 w-72 max-w-full" />

        {/* Search input */}
        <Skeleton className="mt-5 h-12 w-full rounded-full" />

        {/* Section shortcut pills */}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>

        {/* Video tutorials link */}
        <div className="mt-5 flex w-full items-center justify-center gap-2 border-t border-[#e3ecfd] pt-5 dark:border-white/10">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-28 rounded-full" />
        </div>
      </div>
    </section>
  );
}

function SectionHeadingSkeleton({
  kickerWidth = "w-16",
  titleWidth = "w-48",
}: {
  kickerWidth?: string;
  titleWidth?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-3 w-5" />
        <Skeleton className="h-px w-2" />
        <Skeleton className={`h-3 ${kickerWidth}`} />
      </div>
      <Skeleton className={`mt-3 h-6 ${titleWidth}`} />
      <Skeleton className="mt-2 h-3 w-full max-w-xl" />
    </div>
  );
}

function GuideSectionSkeleton() {
  return (
    <section>
      <SectionHeadingSkeleton kickerWidth="w-12" titleWidth="w-36" />

      <div className="mt-5 divide-y divide-[#e8eaed] border-y border-[#e8eaed] dark:divide-white/10 dark:border-white/10">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-4">
            <Skeleton className="h-4 w-4 shrink-0 rounded" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-48 max-w-full" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton className="h-4 w-4 shrink-0 rounded" />
          </div>
        ))}
      </div>
    </section>
  );
}

function DirectorySectionSkeleton() {
  return (
    <section>
      <SectionHeadingSkeleton kickerWidth="w-14" titleWidth="w-64" />

      <div className="mt-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 border-t border-[#e8eaed] py-4 dark:border-white/10 sm:flex-row sm:gap-8"
          >
            <div className="w-full shrink-0 space-y-2 sm:w-52">
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqSectionSkeleton() {
  return (
    <section>
      <SectionHeadingSkeleton kickerWidth="w-12" titleWidth="w-48" />

      <div className="mt-5 flex flex-col gap-8">
        {Array.from({ length: 2 }).map((_, groupIndex) => (
          <div key={groupIndex}>
            <Skeleton className="mb-3 h-3 w-24" />
            <div className="border-t border-[#e8eaed] dark:border-white/10">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 border-b border-[#e8eaed] py-3.5 dark:border-white/10"
                >
                  <Skeleton className="h-3 w-full max-w-sm" />
                  <Skeleton className="h-4 w-4 shrink-0 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function TextListSectionSkeleton({ titleWidth }: { titleWidth: string }) {
  return (
    <section>
      <SectionHeadingSkeleton titleWidth={titleWidth} />

      <div className="mt-5 flex flex-col gap-7">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2 sm:flex-row sm:gap-8">
            <Skeleton className="h-4 w-full max-w-44 shrink-0 sm:w-52" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              {i === 1 && (
                <Skeleton className="mt-2 h-9 w-full max-w-lg rounded-sm" />
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ContactSectionSkeleton() {
  return (
    <section>
      <SectionHeadingSkeleton kickerWidth="w-20" titleWidth="w-36" />

      <div className="mt-5">
        {/* AskPanel placeholder */}
        <div className="space-y-4">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-10 w-32 rounded-full" />
        </div>

        {/* Contact strip */}
        <div className="mt-8 rounded-2xl bg-[#202124] px-6 py-6">
          <Skeleton className="h-4 w-36 bg-white/15" />
          <Skeleton className="mt-2 h-3 w-full max-w-md bg-white/10" />

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-20 bg-white/15" />
                <Skeleton className="h-3 w-32 max-w-full bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HelpPageSkeleton() {
  return (
    <div className="min-h-full bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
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

        {/* HelpScreen */}
        <div className="flex flex-col gap-8">
          <SearchBandSkeleton />

          <div className="flex items-start gap-10">
            {/* Section navigation rail */}
            <aside className="sticky top-6 hidden w-52 shrink-0 lg:block">
              <Skeleton className="mb-4 h-3 w-24" />
              <div className="space-y-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 border-l-2 border-[#e8eaed] py-2 pl-3 dark:border-white/10"
                  >
                    <Skeleton className="h-3 w-5" />
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="ml-auto h-3 w-4" />
                  </div>
                ))}
              </div>
            </aside>

            {/* Document content */}
            <div className="flex min-w-0 flex-1 flex-col gap-14">
              <GuideSectionSkeleton />
              <DirectorySectionSkeleton />
              <FaqSectionSkeleton />
              <TextListSectionSkeleton titleWidth="w-36" />
              <TextListSectionSkeleton titleWidth="w-52" />
              <TextListSectionSkeleton titleWidth="w-56" />
              <ContactSectionSkeleton />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
