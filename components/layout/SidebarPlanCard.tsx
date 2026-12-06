"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  Crown,
  Gem,
  Leaf,
  Printer,
  type LucideIcon,
} from "lucide-react";

import { parseSubscription, planTone, type PlanTier } from "@/lib/config/plans";
import { useSubscriptionType } from "@/hooks/useSubscriptionType";
import { useSidebar } from "@/providers/SidebarProvider";

const TIER_ICONS: Record<PlanTier, LucideIcon> = {
  free: Leaf,
  standard: Gem,
  lifetime: Crown,
};

export default function SidebarPlanCard() {
  const { subscriptionType, isLoading } = useSubscriptionType();
  const { isCollapsed, closeMobile } = useSidebar();

  const { tier, hasPrinter, label, raw } = parseSubscription(subscriptionType);

  const name = tier ? label : raw || "Free";
  const Icon = tier ? TIER_ICONS[tier] : Gem;
  const tone = planTone(subscriptionType);

  if (isLoading) {
    return (
      <div
        aria-hidden
        className={
          isCollapsed
            ? "mx-auto mb-2 h-8 w-8 animate-pulse rounded-lg bg-gray-100 dark:bg-white/10"
            : "mx-1 mb-1 flex items-center gap-2.5 rounded-lg px-2 py-2"
        }
      >
        {isCollapsed ? null : (
          <>
            <span className="h-8 w-8 shrink-0 animate-pulse rounded-lg bg-gray-100 dark:bg-white/10" />
            <span className="h-3 w-20 animate-pulse rounded bg-gray-100 dark:bg-white/10" />
          </>
        )}
      </div>
    );
  }

  if (isCollapsed) {
    return (
      <Link
        href="/subscriptions"
        title={`Current plan: ${name}`}
        aria-label={`Current plan: ${name}`}
        onClick={closeMobile}
        className={`mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${tone.icon}`}
      >
        <Icon className="h-4 w-4 shrink-0" />
      </Link>
    );
  }

  const isLifetime = tier === "lifetime";
  const action = isLifetime ? "View plan details" : "View plans & upgrade";
  const ActionIcon = isLifetime ? ChevronRight : ArrowUpRight;

  return (
    <Link
      href="/subscriptions"
      onClick={closeMobile}
      title={`Current plan: ${name}. ${action}`}
      className="group mx-1 mb-1 flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.06]"
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.tile}`}
      >
        <Icon size={16} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-[9px] font-semibold uppercase tracking-[0.1em] text-gray-400 dark:text-gray-500">
          Current plan
        </span>

        <span className="flex items-center gap-1.5">
          <span className="truncate text-[12px] font-semibold text-gray-800 dark:text-gray-200">
            {name}
          </span>

          {hasPrinter && (
            <span
              title="Includes the printer bundle"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400"
            >
              <Printer size={10} />
            </span>
          )}
        </span>
      </span>

      <ActionIcon
        size={14}
        className={`shrink-0 transition-colors ${
          isLifetime
            ? "text-yellow-500"
            : "text-gray-400 group-hover:text-[#244074] dark:text-gray-500 dark:group-hover:text-[#7ba2e3]"
        }`}
      />
    </Link>
  );
}
