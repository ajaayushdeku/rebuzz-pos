"use client";

import {
  useInventoryQuery,
  useInventorySuspenseQuery,
  useSalesByItemSuspenseQuery,
} from "@/hooks/useInventory";

import InventoryValueSummary from "@/components/dashboardComponents/inventoryDash/InventoryValueSummary";
import InventoryAlerts from "@/components/dashboardComponents/inventoryDash/InventoryAlerts";
import ProductCardGrid, {
  type ProductGridFilters,
} from "@/components/dashboardComponents/inventoryDash/ProductCardGrid";
import FastSlowMovingItems from "@/components/dashboardComponents/inventoryDash/FastSlowMovingItems";
import StockMovementChart from "@/components/dashboardComponents/inventoryDash/StockMovementChart";
import InventoryMovementAnalysis from "@/components/dashboardComponents/inventoryDash/InventoryMovementAnalysis";
import PredictiveRestockingSuggestions from "@/components/dashboardComponents/inventoryDash/PredictiveRestockingSuggestions";
import ProductStockEditModal from "@/components/dashboardComponents/inventoryDash/ProductStockEditModal";

/**
 * Wrappers for the inventory dashboard components.
 * Data-driven wrappers use suspense query hooks.
 * The modal uses the non-suspense hook to render immediately.
 */

interface DateRangeProps {
  startDate: string;
  endDate: string;
}

export type ProductGridView = "grid" | "list";

export const InventoryValueSummaryWrapper = ({
  startDate,
  endDate,
}: DateRangeProps) => {
  return <InventoryValueSummary startDate={startDate} endDate={endDate} />;
};

export const InventoryAlertsWrapper = () => {
  const { data: inventory } = useInventorySuspenseQuery();
  return <InventoryAlerts items={inventory} />;
};

export const ProductCardGridWrapper = ({
  startDate,
  endDate,
  filters,
  view = "grid",
}: DateRangeProps & {
  filters: ProductGridFilters;
  view?: ProductGridView;
}) => {
  const { data: inventory } = useInventorySuspenseQuery();

  return (
    <ProductCardGrid
      items={inventory}
      startDate={startDate}
      endDate={endDate}
      filters={filters}
      view={view}
    />
  );
};

export const FastSlowMovingItemsWrapper = () => {
  const { data: sales } = useSalesByItemSuspenseQuery();
  const { data: inventory } = useInventorySuspenseQuery();

  return <FastSlowMovingItems items={sales} inventory={inventory} />;
};

export const StockMovementChartWrapper = () => {
  const { data: inventory } = useInventorySuspenseQuery();
  const { data: sales } = useSalesByItemSuspenseQuery();

  return <StockMovementChart inventory={inventory} sales={sales} />;
};

export const InventoryMovementAnalysisWrapper = () => {
  const { data: sales } = useSalesByItemSuspenseQuery();
  return <InventoryMovementAnalysis items={sales} />;
};

export const PredictiveRestockingSuggestionsWrapper = () => {
  const { data: inventory } = useInventorySuspenseQuery();
  const { data: sales } = useSalesByItemSuspenseQuery();

  return (
    <PredictiveRestockingSuggestions inventory={inventory} sales={sales} />
  );
};

export const ProductStockEditModalWrapper = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { data: inventory = [] } = useInventoryQuery();

  return (
    <ProductStockEditModal
      open={open}
      onOpenChange={onOpenChange}
      items={inventory}
    />
  );
};
