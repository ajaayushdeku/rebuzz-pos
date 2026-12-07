"use client";

import Link from "next/link";
import { useState } from "react";
import { LayoutDashboard, LoaderCircle } from "lucide-react";

export function DashboardNavLink() {
  const [isNavigating, setIsNavigating] = useState(false);

  return (
    <Link
      href="/dashboard"
      aria-label={isNavigating ? "Loading dashboard" : "Go to Dashboard"}
      aria-busy={isNavigating}
      onNavigate={() => setIsNavigating(true)}
      className="
        group inline-flex h-8 md:h-9
        items-center justify-center gap-2
        rounded-md border border-transparent
        bg-transparent px-2.5 md:px-3
        text-sm font-medium tracking-wide
        text-gray-600 dark:text-[#A8B8CC]
        transition-all duration-200 ease-out
        hover:-translate-y-px
        hover:border-[#244074]/20
        hover:bg-[#244074]
        hover:text-white
        hover:shadow-sm hover:shadow-[#244074]/15
        active:translate-y-0 active:scale-[0.98]
        focus-visible:outline-none
        focus-visible:ring-2 focus-visible:ring-[#244074]/40
        focus-visible:ring-offset-2
        dark:hover:border-[#7BA2CA]/20
        dark:hover:bg-[#243b5d]
        dark:hover:text-white
        dark:focus-visible:ring-[#7BA2CA]/40
        dark:focus-visible:ring-offset-[#161d2e]
      "
    >
      {isNavigating ? (
        <LoaderCircle
          size={16}
          strokeWidth={2.5}
          className="shrink-0 animate-spin"
          aria-hidden="true"
        />
      ) : (
        <LayoutDashboard
          size={16}
          strokeWidth={2.2}
          className="shrink-0 transition-transform duration-200 group-hover:scale-105"
          aria-hidden="true"
        />
      )}

      <span className="hidden md:inline">
        {isNavigating ? "Loading…" : "Dashboard"}
      </span>
    </Link>
  );
}
