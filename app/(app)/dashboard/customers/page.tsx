import { Suspense } from "react";
import TableSkeleton from "@/components/ui/tableskeleton";
import ChartErrorBoundary from "@/components/ui/charterrorboundary";
import CreateCustomerButton from "@/components/customer/CreateCustomerButton";
import CustomerHeader from "@/components/dashboardComponents/customersDash/CustomerHeader";
import {
  CustomerStatsWrapper,
  AtRiskCustomerWrapper,
  CustomerSegmentationChartWrapper,
  CustomerTrendChartWrapper,
  LoyaltyTierChartWrapper,
  TopCustomersWrapper,
  ReferralTrackingWrapper,
} from "@/components/componentWrappers/CustomersWrapper";
import {
  LoyaltyTierChartSkeleton,
  CustomerSegmentationSkeleton,
  CustomerTrendChartSkeleton,
  CustomerTableSkeleton,
  CustomerStatSkeleton,
} from "@/components/dashboardComponents/customersDash/CustomerSkeletons";
import PageHeader from "@/components/ui/PageHeader";
import { STAT_ROW } from "@/components/dashboardComponents/overviewDash/statRow";

function getPresetRange(range: string): { startDate: string; endDate: string } {
  const today = new Date();
  const end = today.toISOString().split("T")[0];
  let start: Date;

  switch (range) {
    case "24h":
      start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      break;
    case "week": {
      // start = new Date(today);
      // start.setDate(today.getDate() - today.getDay());
      start = new Date(today);
      start.setDate(today.getDate() - 6);
      break;
    }
    case "month":
      // start = new Date(today.getFullYear(), today.getMonth(), 1);
      start = new Date(today);
      start.setDate(today.getDate() - 29);
      break;
    case "threemonth": {
      start = new Date(today);
      start.setDate(today.getDate() - 89);
      break;
    }
    case "sixmonth": {
      start = new Date(today);
      start.setDate(today.getDate() - 179);
      break;
    }
    case "year":
      start = new Date(today.getFullYear(), 0, 1);
      break;
    default:
      start = new Date(today.getFullYear(), today.getMonth(), 1);
  }

  return { startDate: start.toISOString().split("T")[0], endDate: end };
}

// const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    startDate?: string;
    endDate?: string;
  }>;
}) {
  // TEMPORARY: Test loading.tsx
  // await delay(30000);

  const params = await searchParams;
  const range = params.range ?? "";
  const startDate = params.startDate ?? "";
  const endDate = params.endDate ?? "";
  const hasCustomDates = !!startDate && !!endDate;

  let effectiveStartDate: string | undefined;
  let effectiveEndDate: string | undefined;

  if (hasCustomDates) {
    effectiveStartDate = startDate;
    effectiveEndDate = endDate;
  } else if (range) {
    const preset = getPresetRange(range);
    effectiveStartDate = preset.startDate;
    effectiveEndDate = preset.endDate;
  }

  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <PageHeader
        title="Customer Analytics"
        subtitle="Insights into customer behavior and retention."
        actions={
          <div className="flex flex-row sm:items-center justify-between gap-3 ">
            <div className="self-end">
              <CustomerHeader />
            </div>
            <CreateCustomerButton />
          </div>
        }
      />

      <div className="flex flex-col gap-6">
        <Suspense
          fallback={
            <div className={STAT_ROW}>
              {Array.from({ length: 4 }).map((_, i) => (
                <CustomerStatSkeleton key={i} />
              ))}
            </div>
          }
        >
          <CustomerStatsWrapper
            startDate={effectiveStartDate}
            endDate={effectiveEndDate}
            range={range || undefined}
          />
        </Suspense>

        <div className="grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-6">
          <ChartErrorBoundary>
            <Suspense fallback={<LoyaltyTierChartSkeleton />}>
              <LoyaltyTierChartWrapper />
            </Suspense>
          </ChartErrorBoundary>

          <ChartErrorBoundary>
            <Suspense fallback={<CustomerSegmentationSkeleton />}>
              <CustomerSegmentationChartWrapper />
            </Suspense>
          </ChartErrorBoundary>
        </div>

        <ChartErrorBoundary>
          <Suspense fallback={<CustomerTrendChartSkeleton />}>
            <CustomerTrendChartWrapper />
          </Suspense>
        </ChartErrorBoundary>

        <ChartErrorBoundary>
          <Suspense fallback={<CustomerTableSkeleton titleWidth="w-36" />}>
            <TopCustomersWrapper />
          </Suspense>
        </ChartErrorBoundary>

        <ChartErrorBoundary>
          <Suspense
            fallback={<CustomerTableSkeleton titleWidth="w-40" withBadge />}
          >
            <AtRiskCustomerWrapper />
          </Suspense>
        </ChartErrorBoundary>

        <ChartErrorBoundary>
          <Suspense fallback={<TableSkeleton rows={5} />}>
            <ReferralTrackingWrapper />
          </Suspense>
        </ChartErrorBoundary>
      </div>
    </div>
  );
}
