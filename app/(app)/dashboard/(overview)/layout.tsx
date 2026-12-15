"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, LayoutDashboard, Plus, TrendingUp } from "lucide-react";
import { CalendarDateFilter } from "@/components/dashboardComponents/staffDash/CalendarDateFilter";
import { useQuery } from "@tanstack/react-query";
import { fetchUserData } from "@/services/apiProfile";
import HeaderActionButton from "@/components/ui/HeaderActionButton";
import PageHeader from "@/components/ui/PageHeader";
import DashboardHeaderSkeleton from "@/components/dashboardComponents/overviewDash/OverviewSkeletons";

const tabs = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Growth Tracker",
    href: "/dashboard/growth-tracker",
    icon: TrendingUp,
  },
  { label: "Heatmap", href: "/dashboard/heatmap", icon: Flame },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: fetchUserData,
  });

  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Shared dashboard header */}
      {isLoading ? (
        <DashboardHeaderSkeleton />
      ) : (
        <>
          <PageHeader
            title="Dashboard Overview"
            subtitle={
              <>
                Welcome back, {profile?.name}. Here&rsquo;s what&rsquo;s
                happening with Rebuzz POS
              </>
            }
            actions={
              <HeaderActionButton
                variant="dashed"
                icon={Plus}
                label="Create Order"
                href="/invoices/add"
                hideLabelOnMobile={true}
              />
            }
            spaceBelow={false}
          />

          {/* Tabs + Calendar sticky bar */}
          <div className="sticky -top-2.5 z-30 bg-transparent pt-4">
            <div className="flex items-center justify-between gap-2">
              <nav
                aria-label="Dashboard sections"
                className="inline-flex min-w-0 items-center gap-1 overflow-x-auto rounded-full bg-[#e4f2fe] p-1 scrollbar-none dark:bg-white/10"
              >
                {tabs.map(({ label, href, icon: Icon }) => {
                  const active = pathname === href;

                  return (
                    <Link
                      key={href}
                      href={href}
                      title={label}
                      aria-current={active ? "page" : undefined}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#e4f2fe] md:px-4 dark:focus-visible:ring-offset-[#242a38] ${
                        active
                          ? "bg-white font-bold text-blue-950 shadow-sm dark:bg-white/15 dark:text-[#e8ecf4] dark:shadow-none"
                          : "font-semibold text-blue-800 hover:text-blue-950 dark:text-[#a8c4ee] dark:hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="hidden md:block">{label}</span>
                    </Link>
                  );
                })}
              </nav>

              {pathname === "/dashboard" && (
                <div className="shrink-0">
                  <CalendarDateFilter />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Content ── */}
      <div>{children}</div>
    </div>
  );
}
