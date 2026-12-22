import type { InventoryItem } from "@/services/apiInventory";

/**
 * Where every product list that needs stock figures is read from.
 */
export const INVENTORY_PRODUCTS_PATH = "/business/products/popular";

/**
 * Normalize API timestamps into ISO strings.
 * Invalid or missing values return null.
 */
function dateOrNull(value: unknown): string | null {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Map one raw product from the inventory endpoint.
 * Shared by the browser's inventory hook and server-side AI briefings.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapInventoryProduct(p: any): InventoryItem {
  return {
    id: p._id,
    name: p.name ?? "Unnamed Product",
    description: p.description ?? "No Description",
    unit: p.soldBy ?? "each",
    inStock: typeof p.inStock === "number" ? p.inStock : 0,
    lowStock: typeof p.lowStock === "number" ? p.lowStock : 0,
    usesStocks: Boolean(p.usesStocks),
    isTaxable: Boolean(p.isTaxable),
    isAvailable: p.isAvailable !== undefined ? Boolean(p.isAvailable) : true,
    orderedCount: typeof p.orderedCount === "number" ? p.orderedCount : 0,
    costPrice: typeof p.costPrice === "number" ? p.costPrice : 0,
    price: typeof p.price === "number" ? p.price : 0,
    showInOrdering: Boolean(p.showInOrdering),
    orderingPrice:
      typeof p.orderingPrice === "number" ? p.orderingPrice : undefined,
    categories: p.categories,
    discounts: Array.isArray(p.discounts)
      ? p.discounts.filter((d: unknown): d is string => typeof d === "string")
      : undefined,
    image:
      typeof p.image === "string" && p.image
        ? p.image
        : (p.images?.[0] ?? undefined),
    images: Array.isArray(p.images)
      ? p.images.filter((s: unknown): s is string => typeof s === "string")
      : undefined,

    // Preserve product-level timestamps.
    createdAt: dateOrNull(p.createdAt),
    updatedAt: dateOrNull(p.updatedAt),

    variants:
      Array.isArray(p.variants?.variantItems) &&
      p.variants.variantItems.length > 0
        ? p.variants.variantItems.map((v: Record<string, unknown>) => ({
            id: String(v._id ?? ""),
            optionValues: Array.isArray(v.optionValues)
              ? (v.optionValues as string[])
              : [],
            price: typeof v.price === "number" ? v.price : 0,
            costPrice: typeof v.costPrice === "number" ? v.costPrice : 0,
            orderingPrice:
              typeof v.orderingPrice === "number" ? v.orderingPrice : undefined,
            inStock: typeof v.inStock === "number" ? v.inStock : 0,
            lowStock: typeof v.lowStock === "number" ? v.lowStock : 0,
            isAvailable:
              v.isAvailable !== undefined ? Boolean(v.isAvailable) : true,

            // Preserve each individual variant combination's timestamps.
            createdAt: dateOrNull(v.createdAt),
            updatedAt: dateOrNull(v.updatedAt),
          }))
        : undefined,
  };
}
