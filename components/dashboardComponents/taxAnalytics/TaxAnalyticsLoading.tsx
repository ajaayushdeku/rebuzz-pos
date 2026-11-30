import ChartSkeleton from "@/components/ui/chartskeleton";

export default function TaxAnalyticsLoading() {
  return (
    <div className="flex min-h-screen flex-col gap-6">
      {/* Taxable vs Non-Taxable */}
      <ChartSkeleton />

      {/* Tax Breakdown */}
      <ChartSkeleton />

      {/* Highest Tax Generated + Tax by Category */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>

      {/* Tax on Refunded Bills */}
      <ChartSkeleton />

      {/* What You Actually Owe */}
      <ChartSkeleton />

      {/* VAT Statistics */}
      <ChartSkeleton />

      {/* What Changed & Why */}
      <ChartSkeleton />

      {/* Monthly Tax Trend + VAT Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>

      {/* VAT Return Summary + Filing Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>

      {/* TDS on Rent */}
      <ChartSkeleton />

      {/* VAT Unclaimed + No VAT Purchases */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>

      {/* TDS Receivable */}
      <ChartSkeleton />

      {/* Income Tax */}
      <div className="flex flex-col gap-4">
        <div className="h-4 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
        <ChartSkeleton />
      </div>

      {/* Advance Tax Installments */}
      <ChartSkeleton />

      {/* Reconciliation & Audit */}
      <div className="flex flex-col gap-4">
        <div className="h-4 w-44 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
