"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useSidebar } from "@/providers/SidebarProvider";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import SidebarAnimatedText from "./SidebarAnimatedText";

interface SidebarSectionProps {
  label: string;
  icon: LucideIcon;
  items: { label: string; href: string; icon: LucideIcon }[];
  isOpen: boolean;
  onToggle: () => void;
  isCollapsed?: boolean;
}

export default function SidebarSection({
  label,
  icon: Icon,
  items,
  isOpen,
  onToggle,
  isCollapsed = false,
}: SidebarSectionProps) {
  const pathname = usePathname();
  const isAnyActive = items.some((item) => pathname === item.href);
  const { toggle } = useSidebar();

  const baseClass = cn(
    "flex w-full min-w-0 items-center gap-3",
    "whitespace-nowrap rounded-md px-2 py-2",
    "text-sm font-medium text-foreground",
    "transition-colors duration-200",
    "hover:bg-blue-50 hover:text-blue-600",
    "dark:hover:bg-white/10 dark:hover:text-[#a8c4ee]",
    isAnyActive &&
      !isOpen &&
      "bg-blue-50 text-blue-600 dark:bg-white/10 dark:text-[#a8c4ee]",
  );

  return (
    <div className="mb-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={isCollapsed ? toggle : onToggle}
            aria-expanded={!isCollapsed ? isOpen : undefined}
            aria-label={isCollapsed ? label : undefined}
            className={baseClass}
          >
            {/* Fixed icon position */}
            <Icon className="h-4 w-4 shrink-0" />

            {/* Animated section label */}
            <SidebarAnimatedText
              text={label}
              collapsed={isCollapsed}
              delay={50}
              className="flex-1 text-left"
            />

            {/* Keep arrow mounted but animate its visibility */}
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0",
                "transition-[transform,opacity] duration-300 ease-in-out",
                "motion-reduce:transition-none",
                !isOpen && "-rotate-90",
                isCollapsed
                  ? "pointer-events-none scale-75 opacity-0"
                  : "scale-100 opacity-100",
              )}
            />
          </button>
        </TooltipTrigger>

        {isCollapsed && (
          <TooltipContent side="right" sideOffset={8}>
            {label}
          </TooltipContent>
        )}
      </Tooltip>

      {/* Submenu */}
      <div
        aria-hidden={isCollapsed || !isOpen}
        className={cn(
          "grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-in-out",
          "motion-reduce:transition-none",
          !isCollapsed && isOpen
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={cn(
              "ml-7 mt-1 space-y-1",
              "transition-transform duration-300 ease-in-out",
              "motion-reduce:transition-none",
              isOpen && !isCollapsed ? "translate-y-0" : "-translate-y-1",
            )}
          >
            {items.map((item, index) => {
              const isActive = pathname === item.href;
              const SubIcon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  tabIndex={isOpen && !isCollapsed ? 0 : -1}
                  className={cn(
                    "flex min-w-0 items-center gap-2",
                    "whitespace-nowrap rounded-md px-3 py-2 text-sm",
                    "transition-colors duration-200",
                    isActive
                      ? "bg-blue-50 font-medium text-blue-600 dark:bg-white/10 dark:text-[#a8c4ee]"
                      : "text-muted-foreground hover:bg-accent hover:text-blue-600 dark:hover:text-[#a8c4ee]",
                  )}
                >
                  <SubIcon className="h-3.5 w-3.5 shrink-0" />

                  <SidebarAnimatedText
                    text={item.label}
                    collapsed={isCollapsed}
                    delay={70 + index * 15}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
