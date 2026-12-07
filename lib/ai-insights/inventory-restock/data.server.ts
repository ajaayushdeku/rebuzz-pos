import { mapInventoryProduct } from "@/lib/inventory/mapInventoryProduct";

type InventoryItem = ReturnType<typeof mapInventoryProduct>;

export type RestockSalesRow = {
  itemName: string;
  count: number;
};

export type RestockSalesWindows = {
  days7: RestockSalesRow[];
  days14: RestockSalesRow[];
  days30: RestockSalesRow[];
  seasonalLastYear: RestockSalesRow[];
};

export type RestockStockUnit = {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  category: string[];
  displayName: string;
  optionValues: string[];
  inStock: number;
  lowStock: number;
  price: number;
  costPrice: number;
  sales: {
    days7: number;
    days14: number;
    days30: number;
    seasonalLastYear: number;
  };
};

type MatchResult =
  | { status: "matched"; unitId: string }
  | {
      status: "ambiguous" | "unmatched";
      reason: string;
    };

export type RestockSalesDiagnostics = {
  matchedRows: number;
  ambiguousRows: number;
  unmatchedRows: number;
  ambiguousItems: Array<{ itemName: string; count: number; reason: string }>;
  unmatchedItems: Array<{ itemName: string; count: number; reason: string }>;
};

const DIAGNOSTIC_SAMPLE_LIMIT = 20;

const getProductCategories = (product: InventoryItem): string[] => {
  if (!Array.isArray(product.categories)) return [];

  return product.categories
    .filter((category): category is string => typeof category === "string")
    .map((category) => category.trim())
    .filter(Boolean);
};

const normalize = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

const getVariantBaseName = (value: string) => {
  const match = value.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);

  if (!match) return null;

  const rawBaseName = match[1].trim();
  const variantLabel = match[2].trim();

  // Remove parentheses only when they repeat the bracketed variant.
  const repeatedVariant = rawBaseName.match(/^(.*?)\s*\(([^()]*)\)\s*$/);

  const baseName =
    repeatedVariant && normalize(repeatedVariant[2]) === normalize(variantLabel)
      ? repeatedVariant[1].trim()
      : rawBaseName;

  return { baseName, variantLabel };
};

const matchesVariant = (label: string, optionValues: string[]): boolean => {
  const normalizedLabel = normalize(label);
  const normalizedOptions = optionValues.map(normalize);

  // A single option value may itself contain commas.
  // Example: ["red, blue ,pink"] or ["s,m,l"]
  if (
    normalizedOptions.length === 1 &&
    normalizedLabel === normalizedOptions[0]
  ) {
    return true;
  }

  if (normalizedOptions.length <= 1) return false;

  // Support the separators used by the POS sales labels.
  const separators = ["/", "·"];

  return separators.some((separator) => {
    const parts = label.split(separator).map(normalize);

    return (
      parts.length === normalizedOptions.length &&
      parts.every((part, index) => part === normalizedOptions[index])
    );
  });
};

function createDiagnostics(): RestockSalesDiagnostics {
  return {
    matchedRows: 0,
    ambiguousRows: 0,
    unmatchedRows: 0,
    ambiguousItems: [],
    unmatchedItems: [],
  };
}

export function prepareRestockData(
  inventory: InventoryItem[],
  salesWindows: RestockSalesWindows,
) {
  const units: RestockStockUnit[] = [];

  const unitsById = new Map<string, RestockStockUnit>();

  const productsByName = new Map<string, InventoryItem[]>();

  // Index all products, including non-stock products.
  // This prevents a sale from accidentally matching another
  // stock-tracked product with the same name.
  for (const product of inventory) {
    const key = normalize(product.name);
    const existing = productsByName.get(key) ?? [];

    existing.push(product);
    productsByName.set(key, existing);

    if (!product.isAvailable) continue;

    if (product.variants?.length) {
      // Variant products are tracked independently.
      // Parent stock and parent lowStock are intentionally ignored.
      for (const variant of product.variants) {
        if (!variant.isAvailable) continue;

        const unit: RestockStockUnit = {
          id: `${product.id}:${variant.id}`,
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          category: getProductCategories(product),
          displayName: `${product.name} (${variant.optionValues.join(" / ")})`,
          optionValues: variant.optionValues,
          inStock: variant.inStock,
          lowStock: variant.lowStock,
          price: variant.price,
          costPrice: variant.costPrice,
          sales: {
            days7: 0,
            days14: 0,
            days30: 0,
            seasonalLastYear: 0,
          },
        };

        units.push(unit);
        unitsById.set(unit.id, unit);
      }

      continue;
    }

    // Regular products must have stock tracking enabled.
    if (!product.usesStocks) continue;

    const unit: RestockStockUnit = {
      id: product.id,
      productId: product.id,
      name: product.name,
      category: getProductCategories(product),
      displayName: product.name,
      optionValues: [],
      inStock: product.inStock,
      lowStock: product.lowStock,
      price: product.price,
      costPrice: product.costPrice,
      sales: {
        days7: 0,
        days14: 0,
        days30: 0,
        seasonalLastYear: 0,
      },
    };

    units.push(unit);
    unitsById.set(unit.id, unit);
  }

  const resolveSalesItem = (itemName: string): MatchResult => {
    const variantInfo = getVariantBaseName(itemName);

    const productName = variantInfo
      ? normalize(variantInfo.baseName)
      : normalize(itemName);

    const products = productsByName.get(productName) ?? [];

    if (products.length === 0) {
      return {
        status: "unmatched",
        reason: "product_not_found",
      };
    }

    if (products.length > 1) {
      return {
        status: "ambiguous",
        reason: "duplicate_product_names",
      };
    }

    const product = products[0];

    if (!product.isAvailable) {
      return {
        status: "unmatched",
        reason: "product_unavailable",
      };
    }

    if (product.variants?.length) {
      if (!variantInfo) {
        return {
          status: "ambiguous",
          reason: "variant_not_identified",
        };
      }

      const matches = product.variants.filter(
        (variant) =>
          variant.isAvailable &&
          matchesVariant(variantInfo.variantLabel, variant.optionValues),
      );

      if (matches.length === 0) {
        return {
          status: "ambiguous",
          reason: "variant_not_identified",
        };
      }

      if (matches.length > 1) {
        return {
          status: "ambiguous",
          reason: "multiple_variant_matches",
        };
      }

      const unitId = `${product.id}:${matches[0].id}`;

      if (!unitsById.has(unitId)) {
        return {
          status: "unmatched",
          reason: "variant_not_stock_tracked",
        };
      }

      return { status: "matched", unitId };
    }

    // A regular product should not need a variant suffix.
    if (variantInfo) {
      return {
        status: "unmatched",
        reason: "unexpected_variant_label",
      };
    }

    if (!product.usesStocks) {
      return {
        status: "unmatched",
        reason: "product_not_stock_tracked",
      };
    }

    return {
      status: "matched",
      unitId: product.id,
    };
  };

  const diagnostics: Record<
    keyof RestockSalesWindows,
    RestockSalesDiagnostics
  > = {
    days7: createDiagnostics(),
    days14: createDiagnostics(),
    days30: createDiagnostics(),
    seasonalLastYear: createDiagnostics(),
  };

  const processWindow = (
    rows: RestockSalesRow[],
    window: keyof RestockSalesWindows,
  ) => {
    const report = diagnostics[window];

    for (const row of rows) {
      const count = Number(row.count);

      if (!Number.isFinite(count) || count <= 0) {
        continue;
      }

      const result = resolveSalesItem(row.itemName);

      if (result.status === "matched") {
        const unit = unitsById.get(result.unitId)!;

        unit.sales[window] += count;
        report.matchedRows++;
        continue;
      }

      if (result.status === "ambiguous") {
        report.ambiguousRows++;

        if (report.ambiguousItems.length < DIAGNOSTIC_SAMPLE_LIMIT) {
          report.ambiguousItems.push({
            itemName: row.itemName,
            count,
            reason: result.reason,
          });
        }

        continue;
      }

      report.unmatchedRows++;

      if (report.unmatchedItems.length < DIAGNOSTIC_SAMPLE_LIMIT) {
        report.unmatchedItems.push({
          itemName: row.itemName,
          count,
          reason: result.reason,
        });
      }
    }
  };

  processWindow(salesWindows.days7, "days7");
  processWindow(salesWindows.days14, "days14");
  processWindow(salesWindows.days30, "days30");
  processWindow(salesWindows.seasonalLastYear, "seasonalLastYear");

  return {
    stockUnits: units,
    diagnostics,
  };
}
