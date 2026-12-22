"use client";

import { useEffect, useState } from "react";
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
import SidebarAnimatedText from "./SidebarAnimatedText";
import ServerEnvBadge from "../ServerEnvBadge";
import ThemeToggle from "../ui/ThemeToggle";
import SidebarUser from "./SidebarUser";

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, toggle } = useSidebar();

  const hasAiKey = useHasSavedAiKey();
  const { data: businessData } = useBusiness();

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

  // Track the dark theme reactively so the "Dark Mode / Light Mode" text
  // updates immediately when ThemeToggle (or anything else) flips the `dark`
  // class on <html>, without requiring a page reload.
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const updateTheme = () => {
      setDark(document.documentElement.classList.contains("dark"));
    };

    updateTheme();

    const observer = new MutationObserver(updateTheme);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  return (
    <aside
      className={cn(
        "relative flex h-full flex-col overflow-hidden",
        "border-r border-[#EDF1F8] bg-[#FDFEFF]",
        "dark:border-white/10 dark:bg-background",
        "transition-[width] duration-[450ms] ease-in-out",
        "motion-reduce:transition-none",
        isCollapsed ? "w-12" : "w-60",
      )}
    >
      {/* Sidebar topbar */}
      <div className="shrink-0 border-b border-[#dce5f3] pt-2 pb-1 dark:border-white/10">
        {/* Branding */}
        <div
          className={cn(
            "flex h-12 min-w-0 items-center overflow-visible",
            "px-2",
          )}
        >
          <Link
            href="/"
            aria-label="ReBuzz IQ home"
            className="flex min-w-0 items-center gap-2"
          >
            {/* Fixed logo position */}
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

            {/* Animated brand title */}
            <span
              className={cn(
                "inline-flex min-w-0 items-baseline overflow-hidden whitespace-nowrap",
                "transition-[max-width,opacity] duration-[420ms] ease-in-out",
                "motion-reduce:transition-none",
                isCollapsed ? "max-w-0 opacity-0" : "max-w-[150px] opacity-100",
              )}
            >
              <span className="inline-flex text-[17px] font-bold tracking-tight">
                <SidebarAnimatedText
                  text="Re"
                  collapsed={isCollapsed}
                  delay={40}
                  className="text-[#244074] dark:text-[#7ba2e3]"
                />

                <SidebarAnimatedText
                  text="Buzz"
                  collapsed={isCollapsed}
                  delay={80}
                  className="text-[#E26924]"
                />
              </span>

              <SidebarAnimatedText
                text="IQ"
                collapsed={isCollapsed}
                delay={140}
                className="ml-1.5 text-[13px] font-semibold uppercase tracking-[1.5px] text-gray-400 dark:text-gray-500"
              />
            </span>
          </Link>
        </div>
        {/* Create Invoice and collapse button */}
        <div
          className={cn(
            "flex items-center px-3",
            isCollapsed ? "justify-center" : "justify-between gap-1",
          )}
        >
          {/* Keep mounted so the content doesn't abruptly disappear */}
          <Link
            href="/invoices/add"
            aria-label="Create Invoice"
            tabIndex={isCollapsed ? -1 : 0}
            className={cn(
              "min-w-0 overflow-hidden",
              "transition-[max-width,opacity] duration-300 ease-in-out",
              "motion-reduce:transition-none",
              isCollapsed
                ? "pointer-events-none max-w-0 flex-none opacity-0"
                : "max-w-[190px] flex-1 opacity-100",
            )}
          >
            <span
              className="
                group flex w-full cursor-pointer items-center gap-1
                whitespace-nowrap rounded-lg py-2 text-left
                text-blue-500 transition-colors duration-200
                hover:bg-[#244074]/[0.09]
                active:scale-[0.98]
                dark:text-[#7ba2e3]
                dark:hover:bg-[#7ba2e3]/[0.12]
              "
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md">
                <Plus size={15} strokeWidth={2.5} />
              </span>

              <SidebarAnimatedText
                text="Create Invoice"
                collapsed={isCollapsed}
                delay={70}
                className="text-[13px] font-semibold tracking-[0.01em]"
              />
            </span>
          </Link>

          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 shrink-0 cursor-pointer text-blue-500",
              "hover:bg-[#244074]/10 hover:text-blue-600",
              "dark:text-[#7ba2e3] dark:hover:bg-white/10 dark:hover:text-[#a8c4ee]",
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
          "min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pt-2",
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
            "mb-2 flex h-9 min-w-0 items-center justify-between",
            "transition-[padding] duration-300 ease-in-out",
            "motion-reduce:transition-none",
            isCollapsed ? "px-0" : "px-2",
          )}
        >
          <SidebarAnimatedText
            text={dark ? "Dark Mode" : "Light Mode"}
            collapsed={isCollapsed}
            delay={80}
            className="min-w-0 flex-1 text-[11px] font-medium text-gray-400 dark:text-gray-500"
          />

          {dark}

          <div className="ml-auto flex shrink-0 items-center justify-center">
            <ThemeToggle />
          </div>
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
