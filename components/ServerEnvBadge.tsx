"use client";

import {
  FlaskConical,
  ShieldCheck,
  Laptop,
  HelpCircle,
  type LucideIcon,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

type EnvInfo = {
  label: string;
  className: string;
  compactClassName: string;
  dot: string;
  icon: LucideIcon;
};

function resolveEnv(): EnvInfo {
  if (API_URL.includes("api.beta.")) {
    return {
      label: "Testing Server",
      className:
        "bg-blue-50 text-blue-700 border-blue-200 dark:bg-white/10 dark:text-[#7BA2CA] dark:border-[#7BA2CA]",
      compactClassName:
        "border-blue-500 bg-blue-500 text-blue-50 dark:border-[#7BA2CA] dark:bg-[#7BA2CA] dark:text-white",
      dot: "bg-blue-500 dark:bg-[#7BA2CA]",
      icon: FlaskConical,
    };
  }

  if (API_URL.includes("appapi.")) {
    return {
      label: "Production Server",
      className:
        "bg-green-50 text-green-700 border-green-200 dark:bg-white/10 dark:text-[#00D492] dark:border-[#00D492]",
      compactClassName:
        "border-emerald-500 bg-emerald-500 text-emerald-100 dark:border-emerald-400/30 dark:bg-[#00D492] dark:text-white",
      dot: "bg-green-500 dark:bg-[#00D492]",
      icon: ShieldCheck,
    };
  }

  if (API_URL.includes("localhost") || API_URL.includes("127.0.0.1")) {
    return {
      label: "Local Server",
      className: "bg-gray-100 text-gray-600 border-gray-200",
      compactClassName:
        "border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-400/30 dark:bg-slate-400/15 dark:text-slate-300",
      dot: "bg-gray-400",
      icon: Laptop,
    };
  }

  return {
    label: "Unknown Server",
    className: "bg-gray-100 text-gray-600 border-gray-200",
    compactClassName:
      "border-orange-200 bg-orange-100 text-orange-700 dark:border-orange-400/30 dark:bg-orange-400/15 dark:text-orange-300",
    dot: "bg-gray-400",
    icon: HelpCircle,
  };
}

export default function ServerEnvBadge({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const env = resolveEnv();
  const Icon = env.icon;

  // Compact icon-only version for collapsed sidebar
  if (compact) {
    return (
      <span
        title={env.label}
        role="img"
        aria-label={env.label}
        className={`relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border shadow-sm ${env.compactClassName} ${className}`}
      >
        <Icon size={11} strokeWidth={2.3} aria-hidden="true" />
      </span>
    );
  }

  // Full badge version for navbar and expanded sidebar
  return (
    <span
      title={API_URL || "No API URL configured"}
      className={`inline-flex items-center gap-2 md:gap-1.5 rounded-full border px-2.5 py-1 md:py-0.5 text-xs font-semibold whitespace-nowrap ${env.className} ${className}`}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 motion-reduce:animate-none ${env.dot}`}
        />
        <span
          className={`relative inline-flex h-1.5 w-1.5 rounded-full ${env.dot}`}
        />
      </span>

      <Icon size={12} className="shrink-0" aria-hidden="true" />

      <span className="hidden md:block">{env.label}</span>
    </span>
  );
}
