import {
  InventoryAlertsSkeleton,
  ProductCardGridSkeleton,
  FastSlowMovingItemsSkeleton,
  StockMovementChartSkeleton,
  InventoryMovementAnalysisSkeleton,
  PredictiveRestockingSkeleton,
} from "@/components/dashboardComponents/inventoryDash/InventorySkeletons";

export default function InventoryLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-gray-200 dark:bg-gray-800" />
        </div>

        {/* Date filter and Add Stock button */}
        <div className="flex items-center gap-2">
          <div className="h-10 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          <div className="h-10 w-28 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        </div>
      </div>

      <div className="space-y-6">
        {/* Inventory valuation */}
        <div className="h-36 w-full animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />

        {/* Inventory alerts */}
        <InventoryAlertsSkeleton />

        {/* Product cards */}
        <ProductCardGridSkeleton />

        {/* Fast / slow moving items */}
        <FastSlowMovingItemsSkeleton />

        {/* Stock movement */}
        <StockMovementChartSkeleton />

        {/* Predictive restocking and movement analysis */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PredictiveRestockingSkeleton />
          <InventoryMovementAnalysisSkeleton />
        </div>
      </div>
    </div>
  );
}
