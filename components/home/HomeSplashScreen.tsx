import Image from "next/image";

export default function HomeSplashScreen() {
  return (
    <div
      className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-hidden bg-white px-6 dark:bg-[#0f1420]"
      role="status"
      aria-live="polite"
      aria-label="Preparing ReBuzz IQ"
    >
      {/* Subtle background accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#244074]/[0.035] blur-[100px] dark:bg-[#7ba2e3]/[0.05]"
      />

      <div className="relative flex w-full max-w-[260px] flex-col items-center">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <Image
            src="/rebuzz.png"
            alt=""
            width={38}
            height={38}
            className="rounded-[11px]"
            priority
          />

          <span className="text-[25px] font-bold tracking-tight text-gray-900 dark:text-[#e8ecf4]">
            <span className="text-[#244074] dark:text-[#7ba2e3]">Re</span>
            <span className="text-[#E26924]">Buzz</span>
            <span className="ml-1.5 align-middle text-[12px] font-semibold uppercase tracking-[2.5px] text-gray-400 dark:text-gray-500">
              IQ
            </span>
          </span>
        </div>

        {/* Progress */}
        <div className="mt-11 w-full">
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.08]">
            <div className="h-full w-[35%] animate-splash-progress rounded-full bg-[#244074] dark:bg-[#7ba2e3]" />
          </div>

          <div className="mt-3 flex items-center justify-between">
            <span className="text-[10px] font-medium tracking-[1.5px] text-gray-400 dark:text-gray-500">
              INITIALIZING
            </span>

            <span className="text-[10px] font-medium tracking-[1.5px] text-gray-400 dark:text-gray-500">
              REBUZZ IQ
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
