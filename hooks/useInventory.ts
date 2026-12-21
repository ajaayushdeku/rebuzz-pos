import { useCallback } from "react";
import {
  useQueries,
  useQuery,
  useSuspenseQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  InventoryItem,
  InventoryVariant,
  MergedSalesItem,
} from "@/services/apiInventory";

import { mapInventoryProduct } from "@/lib/inventory/mapInventoryProduct";

export const INVENTORY_KEY = ["inventory"] as const;
const SALES_KEY = ["salesByItem"] as const;
const STOCK_MOVEMENT_KEY = ["stockMovement"] as const;

/** Shared freshness behaviour for standard queries. */
const STALE_TIME = 5 * 1000;

/** Keep individual product history cached longer to avoid unnecessary refetches. */
const STOCK_MOVEMENT_STALE_TIME = 5 * 60 * 1000;
const STOCK_MOVEMENT_GC_TIME = 30 * 60 * 1000;

// ── Stock movement types ──────────────────────────────────────────────────

/**
 * An individual chart item representing either a parent product
 * or one of its variants.
 */
export interface StockMovementProduct {
  /** Unique chart item ID. */
  id: string;

  /** Actual parent product ID used in the API route. */
  productId: string;

  /** Actual variant ID; undefined for a parent product. */
  variantId?: string;

  /** Display name used by the chart and filters. */
  name: string;

  category: string;
}

export interface StockMovementItem extends MergedSalesItem {
  id: string;
  productId: string;
  variantId?: string;
  dailySales: {
    date: string;
    quantitySold: number;
  }[];
}

// ── Date helpers ──────────────────────────────────────────────────────────

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Stock Movement Chart always displays the latest 30 calendar days,
 * including today.
 */
function getStockMovementDateRange() {
  const end = new Date();
  const start = new Date(end);

  start.setDate(start.getDate() - 29);

  return {
    startDate: formatLocalDate(start),
    endDate: formatLocalDate(end),
  };
}

// ── Inventory fetcher ─────────────────────────────────────────────────────

async function fetchInventoryClient(): Promise<InventoryItem[]> {
  const res = await fetch("/api/products");

  if (!res.ok) {
    throw new Error(`Failed to fetch inventory: ${res.status}`);
  }

  const json = await res.json();
  const raw = json?.data?.products ?? [];

  return raw.map(mapInventoryProduct);
}

// ── Sales-by-item fetcher ─────────────────────────────────────────────────

async function fetchSalesByItemClient(
  startDate?: string,
  endDate?: string,
): Promise<MergedSalesItem[]> {
  const params = new URLSearchParams();

  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);

  const qs = params.toString();

  const res = await fetch(`/api/report/salesByItem${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch sales: ${res.status}`);
  }

  const json = await res.json();
  const rawItems: any[] = json?.data ?? [];

  if (rawItems.length === 0) return [];

  // Merge duplicate entries for the same product.
  // The existing endpoint does not reliably provide product IDs,
  // so itemName remains the grouping key.
  const merged: Record<
    string,
    {
      count: number;
      totalRevenue: number;
      netProfit: number;
      category: string;
    }
  > = {};

  for (const item of rawItems) {
    const name = String(item.itemName ?? "Unknown item");

    if (merged[name]) {
      merged[name].count += Number(item.count ?? 0);
      merged[name].totalRevenue += Number(item.totalRevenue ?? 0);
      merged[name].netProfit += Number(item.netProfit ?? 0);
    } else {
      merged[name] = {
        count: Number(item.count ?? 0),
        totalRevenue: Number(item.totalRevenue ?? 0),
        netProfit: Number(item.netProfit ?? 0),
        category: item.category ?? "Uncategorized",
      };
    }
  }

  return Object.entries(merged)
    .sort(([, a], [, b]) => b.count - a.count)
    .map(([name, { count, totalRevenue, netProfit, category }]) => ({
      name,
      count,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      netProfit: Math.round(netProfit * 100) / 100,
      category,
    }));
}

// ── Flatten inventory for stock movement chart ────────────────────────────

/**
 * Converts inventory products into individual stock movement chart items.
 *
 * Products with variants include:
 * - The parent product
 * - Each individual variant
 *
 * Products without variants include only the parent product.
 */
export function getStockMovementProducts(
  inventory: InventoryItem[],
): StockMovementProduct[] {
  return inventory.flatMap((product) => {
    const hasVariants =
      Array.isArray(product.variants) && product.variants.length > 0;

    const parentProduct: StockMovementProduct = {
      id: product.id,
      productId: product.id,
      name: product.name,
      category: product.categories ?? "Uncategorized",
    };

    if (!hasVariants) {
      return [parentProduct];
    }

    const variantProducts: StockMovementProduct[] = product.variants!.map(
      (variant: InventoryVariant) => {
        const variantName = variant.optionValues.filter(Boolean).join(" / ");

        return {
          id: `${product.id}::variant::${variant.id}`,
          productId: product.id,
          variantId: variant.id,
          name: `${product.name} — ${variantName || "Variant"}`,
          category: product.categories ?? "Uncategorized",
        };
      },
    );

    return [parentProduct, ...variantProducts];
  });
}

// ── Stock movement sales-history fetcher ──────────────────────────────────

type ItemSalesHistoryResponse = {
  status?: string;
  data?: {
    summary?: {
      totalQuantitySold?: number;
      totalRevenue?: number;
      netProfit?: number;
    };
    dailySales?: {
      date: string;
      quantitySold: number;
    }[];
  };
};

/**
 * Fetches the sales history of one parent product or variant.
 *
 * Parent products use their product ID.
 * Variants use the parent product ID in the route and variantId in the query.
 */
async function fetchSingleStockMovementClient(
  product: StockMovementProduct,
  startDate: string,
  endDate: string,
): Promise<StockMovementItem> {
  const params = new URLSearchParams({
    startDate,
    endDate,
  });

  if (product.variantId) {
    params.set("variantId", product.variantId);
  }

  const res = await fetch(
    `/api/report/item/${encodeURIComponent(product.productId)}/salesHistory?${params.toString()}`,
    { cache: "no-store" },
  );

  if (!res.ok) {
    throw new Error(
      `Failed to fetch sales history for ${product.name}: ${res.status}`,
    );
  }

  const json: ItemSalesHistoryResponse = await res.json();
  const summary = json?.data?.summary;

  return {
    id: product.id,
    productId: product.productId,
    variantId: product.variantId,
    name: product.name,
    count: Number(summary?.totalQuantitySold ?? 0),
    totalRevenue: Number(summary?.totalRevenue ?? 0),
    netProfit: Number(summary?.netProfit ?? 0),
    category: product.category,
    dailySales: (json?.data?.dailySales ?? []).map((day) => ({
      date: day.date,
      quantitySold: Number(day.quantitySold ?? 0),
    })),
  };
}

/**
 * Fetches sales history independently for each selected product or variant.
 *
 * Each item has its own React Query cache entry using its product ID,
 * variant ID, and date range.
 */
export function useStockMovementQueries(products: StockMovementProduct[]) {
  const { startDate, endDate } = getStockMovementDateRange();

  return useQueries({
    queries: products.map((product) => ({
      queryKey: [
        ...STOCK_MOVEMENT_KEY,
        product.productId,
        product.variantId ?? null,
        startDate,
        endDate,
      ],
      queryFn: () =>
        fetchSingleStockMovementClient(product, startDate, endDate),
      staleTime: STOCK_MOVEMENT_STALE_TIME,
      gcTime: STOCK_MOVEMENT_GC_TIME,
      refetchOnWindowFocus: false,
      enabled: Boolean(product.productId),
    })),
  });
}

// ── Product totals ────────────────────────────────────────────────────────

export interface ProductTotals {
  totalSellingPrice: number;
  totalCostPrice: number;

  /** Parent products — a product with variants still counts once. */
  productCount: number;

  /** Variants across all products; products without variants contribute 0. */
  variantCount: number;

  /**
   * Products and variants holding a negative count,
   * left out of the valuation above.
   */
  negativeStockCount: number;
}

/**
 * Stock-weighted selling/cost value plus product and variant counts,
 * derived from the inventory list rather than a second fetch.
 */
export function computeProductTotals(items: InventoryItem[]): ProductTotals {
  let totalSellingPrice = 0;
  let totalCostPrice = 0;
  let productCount = 0;
  let variantCount = 0;
  let negativeStockCount = 0;

  const valuableStock = (raw: unknown): number => {
    const stock = typeof raw === "number" ? raw : 0;

    if (stock < 0) {
      negativeStockCount += 1;
      return 0;
    }

    return stock;
  };

  for (const p of items) {
    const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
    const tracked = p.usesStocks;

    if (hasVariants) {
      for (const v of p.variants!) {
        const stock = tracked ? valuableStock(v.inStock) : 0;

        totalSellingPrice +=
          (typeof v.price === "number" ? v.price : 0) * stock;

        totalCostPrice +=
          (typeof v.costPrice === "number" ? v.costPrice : 0) * stock;
      }

      productCount += 1;
      variantCount += p.variants!.length;
    } else {
      const stock = tracked ? valuableStock(p.inStock) : 0;

      totalSellingPrice += (typeof p.price === "number" ? p.price : 0) * stock;

      totalCostPrice +=
        (typeof p.costPrice === "number" ? p.costPrice : 0) * stock;

      productCount += 1;
    }
  }

  return {
    totalSellingPrice: Math.round(totalSellingPrice * 100) / 100,
    totalCostPrice: Math.round(totalCostPrice * 100) / 100,
    productCount,
    variantCount,
    negativeStockCount,
  };
}

// ── Standard queries ─────────────────────────────────────────────────────

export function useProductTotalsQuery() {
  return useQuery({
    queryKey: INVENTORY_KEY,
    queryFn: fetchInventoryClient,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: true,
    select: computeProductTotals,
  });
}

export function useInventoryQuery() {
  return useQuery({
    queryKey: INVENTORY_KEY,
    queryFn: fetchInventoryClient,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: true,
  });
}

export function useSalesByItemQuery(startDate?: string, endDate?: string) {
  return useQuery({
    queryKey: [...SALES_KEY, startDate ?? null, endDate ?? null],
    queryFn: () => fetchSalesByItemClient(startDate, endDate),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: true,
  });
}

// ── Suspense queries ─────────────────────────────────────────────────────

export function useInventorySuspenseQuery() {
  return useSuspenseQuery({
    queryKey: INVENTORY_KEY,
    queryFn: fetchInventoryClient,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: true,
  });
}

export function useProductTotalsSuspenseQuery() {
  return useSuspenseQuery({
    queryKey: INVENTORY_KEY,
    queryFn: fetchInventoryClient,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: true,
    select: computeProductTotals,
  });
}

export function useSalesByItemSuspenseQuery(
  startDate?: string,
  endDate?: string,
) {
  return useSuspenseQuery({
    queryKey: [...SALES_KEY, startDate ?? null, endDate ?? null],
    queryFn: () => fetchSalesByItemClient(startDate, endDate),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: true,
  });
}

// ── Inventory invalidation ────────────────────────────────────────────────

export function useInvalidateInventory() {
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({
      queryKey: INVENTORY_KEY,
    });
}

// ── Optimistic inventory updates ─────────────────────────────────────────

type InventoryKey = InventoryItem[] | undefined;

export function useOptimisticInventory() {
  const queryClient = useQueryClient();

  const snapshot = useCallback(
    () => queryClient.getQueryData<InventoryItem[]>(INVENTORY_KEY),
    [queryClient],
  );

  const applyOptimistic = useCallback(
    (
      updates: {
        id: string;
        inStock: number;
        lowStock: number;
        usesStocks?: boolean;
      }[],
    ) => {
      queryClient.setQueryData<InventoryItem[]>(INVENTORY_KEY, (old) => {
        if (!old) return old;

        const updateMap = new Map(updates.map((u) => [u.id, u]));

        return old.map((item) => {
          const update = updateMap.get(item.id);

          if (!update) return item;

          return {
            ...item,
            inStock: update.inStock,
            lowStock: update.lowStock,
            ...(update.usesStocks !== undefined
              ? { usesStocks: update.usesStocks }
              : {}),
          };
        });
      });
    },
    [queryClient],
  );

  const rollback = useCallback(
    (previous: InventoryKey) => {
      queryClient.setQueryData<InventoryKey>(INVENTORY_KEY, previous);
    },
    [queryClient],
  );

  return {
    snapshot,
    applyOptimistic,
    rollback,
  } as const;
}

// ── Sales invalidation ───────────────────────────────────────────────────

export function useInvalidateSales() {
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({
      queryKey: SALES_KEY,
    });
}
