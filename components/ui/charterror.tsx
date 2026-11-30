import { AlertCircle, RefreshCw } from "lucide-react";

interface ChartErrorProps {
  resetErrorBoundary?: () => void;
}

const ChartError = ({ resetErrorBoundary }: ChartErrorProps) => {
  return (
    <div
      className="
        flex h-64 w-full flex-col items-center justify-center
        rounded-2xl border border-[#e8ebf0] bg-white px-6 py-8
        text-center
        dark:border-white/10 dark:bg-[#161d2e]
      "
    >
      <div
        className="
          mb-4 flex h-11 w-11 items-center justify-center
          rounded-xl border border-amber-200/70 bg-amber-50
          text-amber-600
          dark:border-amber-400/20 dark:bg-amber-400/10
          dark:text-amber-300
        "
      >
        <AlertCircle size={21} strokeWidth={1.8} />
      </div>

      <h3 className="text-sm font-semibold text-[#303846] dark:text-[#e8ecf4]">
        Chart unavailable
      </h3>

      <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-[#89909c] dark:text-[#9ca9bc]">
        We couldn&lsquo;t load this chart. Please try again.
      </p>

      {resetErrorBoundary && (
        <button
          type="button"
          onClick={resetErrorBoundary}
          className="
            mt-5 inline-flex items-center gap-2 rounded-lg
            border border-[#dce4f0] bg-[#f5f8fc]
            px-3.5 py-2 text-xs font-semibold text-[#244074]
            transition-all duration-200
            hover:border-[#b9c9e2] hover:bg-[#eaf0f9]
            active:scale-[0.98]
            focus-visible:outline-none focus-visible:ring-2
            focus-visible:ring-blue-500/40 focus-visible:ring-offset-2

            dark:border-[#34445e] dark:bg-[#202d43]
            dark:text-[#a9c5f5]
            dark:hover:border-[#49658d] dark:hover:bg-[#293a55]
            dark:focus-visible:ring-offset-[#161d2e]
          "
        >
          <RefreshCw size={13} strokeWidth={2} />
          Try again
        </button>
      )}
    </div>
  );
};

export default ChartError;
