/**
 * Loading skeleton for <AIBusinessStory />.
 *
 * Matches the full-width story card:
 * - Header with icon, title, subtitle and actions.
 * - Status chips and summary counters.
 * - Story paragraphs and priority callout.
 * - Separated footer.
 *
 * Uses the shared hairline-border card styling, without shadows.
 */

const CARD_FRAME =
  "relative w-full overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white animate-pulse dark:bg-[#161d2e] dark:border-white/10";

export default function StorySkeleton() {
  return (
    <div className={CARD_FRAME}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
        {/* Icon + title */}
        <div className="flex min-w-0 items-start gap-3">
          <div className="h-10 w-10 shrink-0 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-400/10 dark:bg-blue-400/10" />

          <div className="min-w-0 space-y-2 pt-0.5">
            <div className="h-4 w-40 max-w-full rounded bg-gray-200 dark:bg-white/15" />
            <div className="h-3 w-28 max-w-full rounded bg-gray-100 dark:bg-white/10" />
          </div>
        </div>

        {/* Header actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="h-8 w-8 rounded-lg border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/5" />
          <div className="h-8 w-8 rounded-lg border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/5" />
        </div>
      </div>

      {/* Status strip */}
      <div className="flex flex-wrap items-center gap-2 px-5 pb-4 sm:px-6">
        <div className="h-6 w-24 rounded-full bg-gray-100 dark:bg-white/10" />
        <div className="h-6 w-20 rounded-full bg-gray-100 dark:bg-white/10" />
        <div className="h-6 w-24 rounded-full bg-gray-100 dark:bg-white/10" />
        <div className="h-6 w-24 rounded-full bg-gray-100 dark:bg-white/10" />
      </div>

      {/* Story body */}
      <div className="space-y-4 px-5 pb-5 sm:px-6">
        {/* First paragraph */}
        <div className="space-y-2.5">
          <div className="h-3 w-full rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-3 w-11/12 max-w-full rounded bg-gray-100 dark:bg-white/10" />
        </div>

        {/* Second paragraph */}
        <div className="space-y-2.5">
          <div className="h-3 w-full rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-3 w-10/12 max-w-full rounded bg-gray-100 dark:bg-white/10" />
          <div className="h-3 w-2/3 max-w-full rounded bg-gray-100 dark:bg-white/10" />
        </div>

        {/* Priority callout */}
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-white/10 dark:bg-white/[0.035]">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-5 w-5 shrink-0 rounded-md bg-gray-200 dark:bg-white/15" />
            <div className="h-3 w-24 rounded bg-gray-200 dark:bg-white/15" />
          </div>

          <div className="space-y-2">
            <div className="h-3 w-full rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-3 w-4/5 max-w-full rounded bg-gray-100 dark:bg-white/10" />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e8eaed] bg-gray-50/60 px-5 py-3 sm:px-6 dark:border-white/10 dark:bg-white/[0.025]">
        <div className="h-3 w-32 rounded bg-gray-100 dark:bg-white/10" />
        <div className="h-3 w-36 rounded bg-gray-100 dark:bg-white/10" />
      </div>
    </div>
  );
}
