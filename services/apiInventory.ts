import { cookies } from "next/headers";
import {
  INVENTORY_PRODUCTS_PATH,
  mapInventoryProduct,
} from "@/lib/inventory/mapInventoryProduct";
import { authHeaders } from "./authServices/session";

const BASE = process.env.NEXT_PUBLIC_API_URL;

// ── Types ─────────────────────────────────────────────────────────────────

export type InventoryItem = {
  id: string;
  name: string;
  description?: string;
  unit: string;
  inStock: number;
  lowStock: number;
  usesStocks: boolean;
  isTaxable: boolean;
  isAvailable: boolean;
  orderedCount: number;
  costPrice: number;
  price: number;
  showInOrdering?: boolean;
  orderingPrice?: number;
  categories?: string;
  discounts?: string[];
  image?: string;
  images?: string[];

  /** Product creation and last-update timestamps. */
  createdAt?: string | null;
  updatedAt?: string | null;

  /** Variants of this product, if any. */
  variants?: InventoryVariant[];
};

export type InventoryVariant = {
  id: string;
  optionValues: string[];
  orderingPrice?: number;

  price: number;
  costPrice: number;
  inStock: number;
  lowStock: number;
  isAvailable: boolean;

  /** Individual variant combination timestamps. */
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type SalesItem = {
  itemName: string;
  totalRevenue: number;
  netProfit: number;
  count: number;
  category: string | null;
  itemDiscount: number;
};

export type MergedSalesItem = {
  id?: string;
  name: string;
  count: number;
  totalRevenue: number;
  netProfit: number;
  category: string;
};

// ── Fetch product cards (popular products) ────────────────────────────────

export async function fetchInventoryProducts(): Promise<InventoryItem[]> {
  const res = await fetch(`${BASE}${INVENTORY_PRODUCTS_PATH}`, {
    headers: await authHeaders(),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch inventory products: ${res.status}`);
  }

  const json = await res.json();
  const raw = json?.data?.products ?? [];

  return raw.map(mapInventoryProduct);
}

// ── Fetch sales by item (for chart + analysis) ────────────────────────────

export async function fetchSalesByItem(): Promise<MergedSalesItem[]> {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const res = await fetch(
    `${BASE}/business/report/salesByItem?startDate=${startDate}&endDate=${endDate}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      next: { revalidate: 3600 },
    },
  );

  if (!res.ok) throw new Error(`Failed to fetch sales by item: ${res.status}`);

  const json = await res.json();
  const rawItems: SalesItem[] = json?.data ?? [];

  if (rawItems.length === 0) return [];

  const merged = rawItems.reduce<
    Record<
      string,
      {
        count: number;
        totalRevenue: number;
        netProfit: number;
        category: string;
      }
    >
  >((acc, item) => {
    if (acc[item.itemName]) {
      acc[item.itemName].count += item.count;
      acc[item.itemName].totalRevenue += item.totalRevenue;
      acc[item.itemName].netProfit += item.netProfit;
    } else {
      acc[item.itemName] = {
        count: item.count,
        totalRevenue: item.totalRevenue,
        netProfit: item.netProfit,
        category: item.category ?? "Uncategorized",
      };
    }

    return acc;
  }, {});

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
