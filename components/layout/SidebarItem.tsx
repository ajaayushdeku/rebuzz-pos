"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useSidebar } from "@/providers/SidebarProvider";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import SidebarAnimatedText from "./SidebarAnimatedText";

interface SidebarItemProps {
  label: string;
  href: string;
  icon: LucideIcon;
  isCollapsed?: boolean;
}

export default function SidebarItem({
  label,
  href,
  icon: Icon,
  isCollapsed = false,
}: SidebarItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href;
  const { toggle, closeMobile } = useSidebar();

  const isDisabled = label === "Receipt AI";

  const baseClass = cn(
    "flex w-full min-w-0 items-center gap-3",
    "whitespace-nowrap rounded-md px-2 py-2",
    "text-sm font-medium text-foreground",
    "transition-colors duration-200",
    "hover:bg-blue-50 hover:text-blue-600",
    "dark:hover:bg-white/10 dark:hover:text-[#a8c4ee]",
    isActive && "bg-accent text-accent-foreground",
    isDisabled && "cursor-not-allowed opacity-50",
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={isDisabled ? "#" : href}
          aria-label={isCollapsed ? label : undefined}
          aria-disabled={isDisabled || undefined}
          tabIndex={isCollapsed ? 0 : undefined}
          onClick={(event) => {
            if (isCollapsed) {
              event.preventDefault();
              toggle();
              return;
            }

            if (isDisabled) {
              event.preventDefault();
              return;
            }

            closeMobile();
          }}
          className={cn(baseClass, isCollapsed && "justify-start")}
        >
          {/* Fixed icon position in both states */}
          <Icon className="h-4 w-4 shrink-0" />

          {/* Animated label */}
          <SidebarAnimatedText
            text={label}
            collapsed={isCollapsed}
            delay={50}
            className={cn("flex-1", isDisabled && "line-through")}
          />
        </Link>
      </TooltipTrigger>

      {isCollapsed && (
        <TooltipContent side="right" sideOffset={8}>
          {label}
        </TooltipContent>
      )}
    </Tooltip>
  );
}
