// "use client";

// import { cn } from "@/lib/utils";
// import { useSidebar } from "@/providers/SidebarProvider";

// export default function MainContent({
//   children,
// }: {
//   children: React.ReactNode;
// }) {
//   const { isCollapsed } = useSidebar();

//   return (
//     <main
//       // The page's scroll container, and the only thing on the shell that
//       // scrolls. `data-app-scroll` is how `useLockAppScroll` finds it.
//       //
//       // Offset by a margin rather than padding so it starts below the fixed
//       // navbar, and `dvh` rather than `vh` so a mobile URL bar does not push
//       // the bottom off-screen.
//       //
//       // `scrollbar-hide` leaves the scrollbar out of the layout entirely: with
//       // nothing drawn, there is nothing to appear on one page and vanish on
//       // the next. Wheel, touch, keyboard and drag-select all still scroll it;
//       // what is lost is the position indicator, which the page's own content
//       // has to carry instead.
//       data-app-scroll
//       className={cn(
//         "scrollbar-hide mt-(--navbar-height) h-[calc(100dvh-var(--navbar-height))] overflow-y-auto transition-all duration-300",
//         isCollapsed ? "md:pl-12" : "md:pl-60",
//       )}
//     >
//       {children}
//     </main>
//   );
// }

// "use client";

// import { cn } from "@/lib/utils";
// import { useSidebar } from "@/providers/SidebarProvider";

// export default function MainContent({
//   children,
// }: {
//   children: React.ReactNode;
// }) {
//   const { isCollapsed } = useSidebar();

//   return (
//     <main
//       // The page's scroll container, and the only thing on the shell that
//       // scrolls. `data-app-scroll` is how `useLockAppScroll` finds it.
//       //
//       // Offset by a margin rather than padding so it starts below the fixed
//       // navbar, and `dvh` rather than `vh` so a mobile URL bar does not push
//       // the bottom off-screen.
//       //
//       // `scrollbar-hide` leaves the scrollbar out of the layout entirely: with
//       // nothing drawn, there is nothing to appear on one page and vanish on
//       // the next. Wheel, touch, keyboard and drag-select all still scroll it;
//       // what is lost is the position indicator, which the page's own content
//       // has to carry instead.
//       data-app-scroll
//       className={cn(
//         "scrollbar-hide mt-(--navbar-height) h-[calc(100dvh-var(--navbar-height))] overflow-y-auto transition-all duration-300",
//         isCollapsed ? "md:pl-12" : "md:pl-60",
//       )}
//     >
//       {children}
//     </main>
//   );
// }

"use client";

import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { useSidebar } from "@/providers/SidebarProvider";

export default function MainContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isCollapsed, toggleMobile, isMobileOpen } = useSidebar();
  return (
    <main
      data-app-scroll
      className={cn(
        "scrollbar-hide relative h-dvh overflow-y-auto transition-all duration-300",
        isCollapsed ? "md:pl-12" : "md:pl-60",
      )}
    >
      {/* Floating mobile menu button */}

      <button
        type="button"
        onClick={toggleMobile}
        aria-label="Open navigation menu"
        className={cn(
          "fixed left-0 top-1/2 z-50 flex h-10 w-8 -translate-y-1/2 items-center justify-center cursor-pointer",
          "rounded-r-xl border border-l-0 border-[#b8cbed] bg-white text-[#244074]",
          "shadow-[0_0_0_4px_rgba(36,64,116,0.08),0_4px_12px_rgba(36,64,116,0.15)]",
          "transition-all duration-200",
          "hover:w-10 hover:bg-[#F1F5FC] active:scale-95 md:hidden",
          "animate-[menuAttention_2.5s_ease-in-out_infinite] motion-reduce:animate-none",
          "dark:border-[#7ba2e3]/40 dark:bg-[#1c2432] dark:text-[#7ba2e3]",
        )}
      >
        <ChevronRight
          size={20}
          strokeWidth={2.5}
          className={cn(
            "transition-transform duration-300 ease-in-out",
            isMobileOpen && "rotate-180",
          )}
        />
      </button>

      {children}
    </main>
  );
}
