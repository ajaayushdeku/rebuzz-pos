import {
  normalizeName,
  num,
  round1,
  type MenuProduct,
  type MenuVariant,
  type SalesByItemRow,
} from "./ai-insights/sections/shared";

export interface VariantDemand {
  variantId: string;
  optionValues: string[];
  units: number;
  sales: number;
  stock: number;
  isAvailable: boolean;
  price: number;
  costPrice: number;
}

export interface UnmatchedVariantDemand {
  name: string;
  units: number;
  sales: number;
}

export interface ProductDemand {
  productId: string;
  productName: string;
  category: string | null;

  /** Current parent-product stock. */
  stock: number | null;

  /** Whether the product uses stock tracking. */
  usesStocks: boolean;

  /** Total demand, including matched and unmatched variants. */
  units: number;
  sales: number;

  /** Sales that did not specify a variant. */
  productLevelUnits: number;

  /** Historical demand successfully matched to inventory variants. */
  variants: VariantDemand[];

  /** Variant sales that could not be matched safely. */
  unmatchedVariantUnits: number;
  unmatchedVariants: UnmatchedVariantDemand[];
}

export interface ProductDemandWindows {
  days7: ProductDemand[];
  days14: ProductDemand[];
  days30: ProductDemand[];
}

interface ParsedSalesItem {
  productName: string;
  variantName: string | null;
}

/**
 * Separates the product and variant from:
 * "Jelly [red, blue, pink]" -> Jelly + red, blue, pink
 *
 * Product names that do not have a trailing bracket remain unchanged.
 */
function parseSalesItemName(itemName: string): ParsedSalesItem {
  const name = itemName.trim();
  const match = name.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);

  if (!match) {
    return {
      productName: name,
      variantName: null,
    };
  }

  return {
    productName: match[1].trim(),
    variantName: match[2].trim(),
  };
}

/**
 * Normalizes option values so harmless differences in whitespace
 * and ordering do not prevent a variant match.
 */
function optionKey(values: string[]): string {
  return values.map(normalizeName).filter(Boolean).sort().join("|");
}

/**
 * Matches a sales row to a menu product.
 *
 * Exact names are preferred. Prefix matching is only a fallback,
 * and the longest matching product name wins.
 */
function findMenuProduct(
  productName: string,
  products: MenuProduct[],
): MenuProduct | null {
  const key = normalizeName(productName);

  if (!key) return null;

  const exactMatches = products.filter(
    (product) => normalizeName(product.name) === key,
  );

  if (exactMatches.length === 1) return exactMatches[0];
  if (exactMatches.length > 1) return null;

  const matches = products
    .filter((product) => {
      const name = normalizeName(product.name);

      if (!name || !key.startsWith(name)) return false;

      const boundary = key.charAt(name.length);

      return boundary === "" || !/[a-z0-9]/.test(boundary);
    })
    .sort((a, b) => b.name.length - a.name.length);

  if (matches.length === 0) return null;

  // Avoid guessing if equally specific product names are ambiguous.
  if (matches.length > 1 && matches[0].name.length === matches[1].name.length) {
    return null;
  }

  return matches[0];
}

/**
 * Matches a sales variant name against the inventory's optionValues.
 *
 * Example:
 * Sales:     "red, blue, pink"
 * Inventory: ["red", "blue", "pink"]
 */
function findMenuVariant(
  variantName: string,
  variants: MenuVariant[],
): MenuVariant | null {
  const key = optionKey(variantName.split(",").map((value) => value.trim()));

  if (!key) return null;

  const matches = variants.filter(
    (variant) => optionKey(variant.optionValues) === key,
  );

  return matches.length === 1 ? matches[0] : null;
}

interface MutableVariantDemand {
  variant: MenuVariant;
  units: number;
  sales: number;
}

/**
 * Aggregates product and variant sales independently.
 *
 * Rows split by payment method or selling price are combined.
 * Variant demand is only assigned when the inventory match is exact.
 */
export function aggregateProductDemand(
  rows: SalesByItemRow[],
  products: MenuProduct[],
): ProductDemand[] {
  const totals = new Map<
    string,
    {
      product: MenuProduct;
      units: number;
      sales: number;
      productLevelUnits: number;
      variants: Map<string, MutableVariantDemand>;
      unmatchedVariants: Map<string, UnmatchedVariantDemand>;
    }
  >();

  for (const row of rows) {
    const itemName = row.itemName?.trim();

    if (!itemName) continue;

    const parsed = parseSalesItemName(itemName);

    const product = findMenuProduct(parsed.productName, products);

    if (!product || !product.isAvailable) continue;

    const units = num(row.count);
    const sales = num(row.totalRevenue) - num(row.totalTax);

    const entry = totals.get(product.id) ?? {
      product,
      units: 0,
      sales: 0,
      productLevelUnits: 0,
      variants: new Map<string, MutableVariantDemand>(),
      unmatchedVariants: new Map<string, UnmatchedVariantDemand>(),
    };

    // Always retain the full product-level demand.
    entry.units += units;
    entry.sales += sales;

    if (!parsed.variantName) {
      entry.productLevelUnits += units;
      totals.set(product.id, entry);
      continue;
    }

    const variant = findMenuVariant(parsed.variantName, product.variants ?? []);

    if (variant) {
      const variantEntry = entry.variants.get(variant.id) ?? {
        variant,
        units: 0,
        sales: 0,
      };

      variantEntry.units += units;
      variantEntry.sales += sales;

      entry.variants.set(variant.id, variantEntry);
    } else {
      const key = normalizeName(parsed.variantName);

      const unmatched = entry.unmatchedVariants.get(key) ?? {
        name: parsed.variantName,
        units: 0,
        sales: 0,
      };

      unmatched.units += units;
      unmatched.sales += sales;

      entry.unmatchedVariants.set(key, unmatched);
    }

    totals.set(product.id, entry);
  }

  return [...totals.values()]
    .map((entry) => ({
      productId: entry.product.id,
      productName: entry.product.name,
      category: entry.product.categoryName,
      stock: entry.product.stock,
      usesStocks: entry.product.usesStocks,
      units: round1(entry.units),
      sales: round1(entry.sales),
      productLevelUnits: round1(entry.productLevelUnits),

      variants: [...entry.variants.values()]
        .map(({ variant, units, sales }) => ({
          variantId: variant.id,
          optionValues: variant.optionValues,
          units: round1(units),
          sales: round1(sales),
          stock: variant.stock,
          isAvailable: variant.isAvailable,
          price: variant.price,
          costPrice: variant.costPrice,
        }))
        .sort((a, b) => b.units - a.units),

      unmatchedVariantUnits: round1(
        [...entry.unmatchedVariants.values()].reduce(
          (sum, item) => sum + item.units,
          0,
        ),
      ),

      unmatchedVariants: [...entry.unmatchedVariants.values()].map((item) => ({
        ...item,
        units: round1(item.units),
        sales: round1(item.sales),
      })),
    }))
    .sort((a, b) => b.units - a.units);
}

/**
 * Builds three independent product-demand windows.
 *
 * Each window must contain its own sales report response.
 * Do not combine the 7-day, 14-day and 30-day rows together.
 */
export function buildProductDemandWindows(
  days7: SalesByItemRow[],
  days14: SalesByItemRow[],
  days30: SalesByItemRow[],
  products: MenuProduct[],
): ProductDemandWindows {
  return {
    days7: aggregateProductDemand(days7, products),
    days14: aggregateProductDemand(days14, products),
    days30: aggregateProductDemand(days30, products),
  };
}

export function selectProductDemandCandidates(
  windows: ProductDemandWindows,
  limit = 30,
): ProductDemand[] {
  const productsById = new Map<string, ProductDemand>();

  // Keep the strongest candidates from each window.
  // These windows overlap, so their units are never added together.
  for (const window of [windows.days7, windows.days30]) {
    for (const product of window) {
      const existing = productsById.get(product.productId);

      if (!existing) {
        productsById.set(product.productId, product);
      }
    }
  }

  const days7ById = new Map(
    windows.days7.map((product) => [product.productId, product]),
  );

  const days30ById = new Map(
    windows.days30.map((product) => [product.productId, product]),
  );

  return [...productsById.values()]
    .sort((a, b) => {
      const a7 = days7ById.get(a.productId)?.units ?? 0;
      const b7 = days7ById.get(b.productId)?.units ?? 0;

      const a30 = (days30ById.get(a.productId)?.units ?? 0) / 30;
      const b30 = (days30ById.get(b.productId)?.units ?? 0) / 30;

      // Compare recent daily sales rates rather than adding overlapping windows.
      const aScore = Math.max(a7 / 7, a30);
      const bScore = Math.max(b7 / 7, b30);

      return bScore - aScore;
    })
    .slice(0, limit);
}
