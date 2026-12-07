"use client";

import { cn } from "@/lib/utils";

interface SidebarAnimatedTextProps {
  text: string;
  collapsed?: boolean;
  className?: string;
  delay?: number;
}

export default function SidebarAnimatedText({
  text,
  collapsed = false,
  className,
  delay = 0,
}: SidebarAnimatedTextProps) {
  const characters = Array.from(text);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex min-w-0 shrink overflow-hidden whitespace-nowrap",
        "transition-[max-width,opacity] duration-[420ms] ease-in-out",
        "motion-reduce:transition-none",
        collapsed ? "max-w-0 opacity-0" : "max-w-[240px] opacity-100",
        className,
      )}
      style={{
        maxWidth: collapsed ? 0 : 240,
      }}
    >
      {characters.map((character, index) => {
        const characterDelay = collapsed
          ? (characters.length - index - 1) * 10
          : delay + index * 14;

        return (
          <span
            key={`${index}-${character}`}
            className={cn(
              "inline-block shrink-0",
              collapsed
                ? "animate-[sidebarCharOut_180ms_ease-in_both]"
                : "animate-[sidebarCharIn_240ms_ease-out_both]",
              "motion-reduce:animate-none",
            )}
            style={{
              animationDelay: `${characterDelay}ms`,
            }}
          >
            {character === " " ? "\u00A0" : character}
          </span>
        );
      })}
    </span>
  );
}
