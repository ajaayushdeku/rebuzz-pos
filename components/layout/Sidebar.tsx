"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronsLeft, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { useSidebar } from "@/providers/SidebarProvider";
import { useHasSavedAiKey } from "@/hooks/useAiKey";
import { useBusiness } from "@/hooks/useBusiness";
import { navigationConfig, NavigationItem } from "@/lib/config/navigation";

import { Button } from "../ui/button";
import SidebarItem from "./SidebarItem";
import SidebarSection from "./SidebarSection";
import ServerEnvBadge from "../ServerEnvBadge";
import ThemeToggle from "../ui/ThemeToggle";
import SidebarUser from "./SidebarUser";

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, toggle } = useSidebar();

  const hasAiKey = useHasSavedAiKey();
  const { data: businessData } = useBusiness();

  // Entries for features the business has not set up are left out entirely.
  const visibleNavigation = navigationConfig
    .map((item) => {
      if (item.type === "single") {
        return item.requiresAiKey && !hasAiKey ? null : item;
      }

      const visibleItems = item.items.filter(
        (subItem) => !subItem.requiresAiKey || hasAiKey,
      );

      return {
        ...item,
        items: visibleItems,
      };
    })
    .filter(
      (item): item is NavigationItem =>
        item !== null && (item.type === "single" || item.items.length > 0),
    );

  const activeSectionFromUrl = navigationConfig.find(
    (item) =>
      item.type === "section" &&
      item.items.some((subItem) => subItem.href === pathname),
  );

  const [openSectionLabel, setOpenSectionLabel] = useState<string | null>(() =>
    activeSectionFromUrl?.type === "section"
      ? activeSectionFromUrl.label
      : null,
  );

  const handleToggle = (label: string) => {
    setOpenSectionLabel((prev) => (prev === label ? null : label));
  };

  return (
    <aside
      className={cn(
        "relative flex h-full flex-col overflow-hidden",
        "border-r border-[#EDF1F8] bg-[#FDFEFF]",
        "dark:border-white/10 dark:bg-background",
        "transition-[width] duration-300 ease-in-out",
        "motion-reduce:transition-none",
        isCollapsed ? "w-12" : "w-70 md:w-60",
      )}
    >
      {/* Sidebar topbar */}
      <div className="shrink-0 border-b border-[#dce5f3] pt-2 pb-1 dark:border-white/10">
        {/* Branding */}
        <div
          className={cn(
            "flex h-12 min-w-0 items-center overflow-visible transition-all duration-300",
            isCollapsed ? "justify-center" : "gap-2 px-2",
          )}
        >
          <Link
            href="/"
            aria-label="ReBuzz IQ home"
            className={cn(
              "flex shrink-0 items-center",
              isCollapsed ? "justify-center" : "gap-2 px-2",
            )}
          >
            <span className="relative inline-flex h-[30px] w-[30px] shrink-0">
              <Image
                src="/rebuzz.png"
                alt="ReBuzz Logo"
                width={30}
                height={30}
                className="h-[30px] w-[30px] rounded-lg object-contain"
              />

              {isCollapsed && (
                <span className="absolute -right-1 -bottom-2 z-20">
                  <ServerEnvBadge compact />
                </span>
              )}
            </span>

            {!isCollapsed && (
              <span className="whitespace-nowrap text-[17px] font-bold tracking-tight">
                <span className="text-[#244074] dark:text-[#7ba2e3]">Re</span>
                <span className="text-[#E26924]">Buzz</span>
                <span className="ml-1.5 text-[13px] font-semibold uppercase tracking-[1.5px] text-gray-400 dark:text-gray-500">
                  IQ
                </span>
              </span>
            )}
          </Link>

          {/* {!isCollapsed && (
            <div className="ml-auto shrink-0">
              <ServerEnvBadge />
            </div>
          )} */}
        </div>

        {/* Create Invoice and collapse button */}
        <div
          className={cn(
            "flex items-center px-3",
            isCollapsed ? "justify-center" : "justify-between gap-1",
          )}
        >
          {!isCollapsed && (
            <Link href="/invoices/add" className="min-w-0 flex-1">
              <button
                type="button"
                className="group flex w-full cursor-pointer items-center gap-1 rounded-lg  py-2 text-left text-blue-500 transition-all duration-200 hover:bg-[#244074]/[0.09] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#244074]/50 dark:text-[#7ba2e3] dark:hover:bg-[#7ba2e3]/[0.12] dark:focus:ring-[#7ba2e3]/50"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-blue-500 transition-colors dark:text-[#7ba2e3]">
                  <Plus size={15} strokeWidth={2.5} />
                </span>

                <span className="text-[13px] font-semibold tracking-[0.01em]">
                  Create Invoice
                </span>
              </button>
            </Link>
          )}

          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 shrink-0 cursor-pointer text-blue-500 hover:bg-[#244074]/10 hover:text-blue-600 dark:text-[#7ba2e3] dark:hover:bg-white/10 dark:hover:text-[#a8c4ee]",
              "transition-transform duration-300 ease-in-out motion-reduce:transition-none",
              isCollapsed ? "rotate-180" : "rotate-0",
            )}
            onClick={toggle}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Navigation */}
      <nav
        className={cn(
          "min-h-0 flex-1 pt-2 overflow-x-hidden overflow-y-auto px-2",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "transition-[padding] duration-300 ease-in-out motion-reduce:transition-none",
        )}
      >
        <div className="space-y-1">
          {visibleNavigation.map((item) => {
            const isOpen = openSectionLabel === item.label;

            return item.type === "single" ? (
              <SidebarItem
                key={item.href}
                {...item}
                isCollapsed={isCollapsed}
              />
            ) : (
              <SidebarSection
                key={item.label}
                label={item.label}
                icon={item.icon}
                items={item.items}
                isOpen={isOpen}
                onToggle={() => handleToggle(item.label)}
                isCollapsed={isCollapsed}
              />
            );
          })}
        </div>
      </nav>

      {/* Bottom section */}
      <div className="mt-auto shrink-0 border-t border-[#dce5f3] px-1.5 py-2 dark:border-white/10">
        {/* Theme toggle */}
        <div
          className={cn(
            "mb-2 flex items-center",
            isCollapsed ? "justify-center" : "justify-between px-2",
          )}
        >
          {!isCollapsed && (
            <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500">
              Appearance
            </span>
          )}

          <ThemeToggle />
        </div>

        <SidebarUser
          initialBusinessName={businessData?.businessName || "My Business"}
          businessLogo={businessData?.logo ?? null}
          isCollapsed={isCollapsed}
        />
      </div>
    </aside>
  );
}
