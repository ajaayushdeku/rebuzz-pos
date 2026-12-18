import { mapRawProductToProduct, Product } from "@/lib/types/product";

export interface ProductVariantOption {
  _id?: string;
  title: string;
  values: string[];
  [key: string]: unknown;
}

export interface ProductVariantItem {
  _id: string;
  optionValues: string[];
  price: number;
  costPrice?: number;
  inStock?: number;
  lowStock?: number;
  isAvailable?: boolean;
  [key: string]: unknown;
}

export interface ProductVariantConfig {
  options: ProductVariantOption[];
  variantItems: ProductVariantItem[];
}

/**
 * Pull the most useful message out of a failed response.
 *
 * The product API routes are passthroughs, so on a backend rejection the body
 * is whatever the backend sent — usually `{ message }`, sometimes `{ error }`
 * or a validation array. Reading it means the user sees "A product named
 * 'Coke' already exists" instead of a generic "Failed to create product".
 *
 * Falls back to the caller's text plus the status code, since that is the only
 * signal left when the body is empty or unparseable.
 */
async function readErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  const body = (await res.json().catch(() => null)) as {
    message?: unknown;
    error?: unknown;
    errors?: unknown;
    data?: { message?: unknown } | null;
  } | null;

  const str = (v: unknown): string | undefined =>
    typeof v === "string" && v.trim() ? v.trim() : undefined;

  const fromError =
    str(body?.error) ??
    (body?.error && typeof body.error === "object"
      ? str((body.error as { message?: unknown }).message)
      : undefined);

  // Validation errors often arrive as a list of strings or { message } objects.
  const fromErrors = Array.isArray(body?.errors)
    ? body.errors
        .map((e) => str(e) ?? str((e as { message?: unknown } | null)?.message))
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    str(body?.message) ??
    fromError ??
    (fromErrors || undefined) ??
    str(body?.data?.message) ??
    `${fallback} (${res.status})`
  );
}

export async function fetchProductsListClient(): Promise<Product[]> {
  const res = await fetch("/api/products");

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to fetch products");
  }
  const payload = await res.json();

  const rawProducts = payload?.data?.products || [];

  return rawProducts.map(mapRawProductToProduct);
}

export async function createProduct(
  productData: Record<string, unknown> & { image?: File | null },
): Promise<Product> {
  const formData = new FormData();
  const append = (key: string, value: unknown) => {
    if (value !== undefined && value !== null) {
      formData.append(key, String(value));
    }
  };

  append("name", productData.name);
  append("price", productData.price);
  append("costPrice", productData.costPrice);
  append("description", productData.description ?? "");
  append("isTaxable", productData.isTaxable);
  append("usesStocks", productData.usesStocks);
  append("soldBy", productData.soldBy);
  append("showInOrdering", productData.showInOrdering);
  append("orderingPrice", productData.orderingPrice);
  append("isAiImageEnabled", productData.isAiImageEnabled);
  append("isUnsplashImageEnabled", productData.isUnsplashImageEnabled);
  append("discountType", productData.discountType);
  append("categories", productData.categories);
  // Append each discount as its own form field entry (matches backend expectation)
  if (productData.discounts !== undefined) {
    const discounts = Array.isArray(productData.discounts)
      ? productData.discounts
      : String(productData.discounts).split(",").filter(Boolean);
    discounts.forEach((id: unknown) =>
      formData.append("discounts", String(id)),
    );
  }
  if (productData.usesStocks) {
    append("inStock", productData.inStock);
    append("lowStock", productData.lowStock);
  }
  if (productData.image instanceof File) {
    formData.append("image", productData.image);
  }

  // Append each addon as its own form field entry
  if (Array.isArray(productData.addons)) {
    productData.addons.forEach((id) => {
      formData.append("addons", String(id));
    });
  }

  // Forward any additional fields (e.g. variant options/items) as-is
  const knownKeys = new Set([
    "name",
    "price",
    "costPrice",
    "description",
    "isTaxable",
    "usesStocks",
    "soldBy",
    "showInOrdering",
    "orderingPrice",
    "isAiImageEnabled",
    "isUnsplashImageEnabled",
    "discountType",
    "categories",
    "discounts",
    "addons", // Add this
    "inStock",
    "lowStock",
    "image",
  ]);
  Object.entries(productData).forEach(([key, value]) => {
    if (!knownKeys.has(key) && value !== undefined && value !== null) {
      formData.append(key, String(value));
    }
  });

  const res = await fetch("/api/products", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to create product"));
  }

  const result = await res.json();
  return mapRawProductToProduct(result.data.products);
}

export async function updateProduct(
  productId: string,
  fields: Partial<{
    name: string;
    price: number;
    costPrice: number;
    description: string;
    categories: string;
    sku: string;
    isTaxable: boolean;
    usesStocks: boolean;
    lowStock: number;
    showInOrdering: boolean;
    orderingPrice: number;
    soldBy: string;
    inStock: number;
    image: File | null;
    discounts: string[];
    addons: string[];
    discountType: string;
  }> &
    Record<string, unknown>,
): Promise<Product> {
  const formData = new FormData();

  if (fields.name !== undefined) formData.append("name", fields.name);
  if (fields.discountType !== undefined)
    formData.append("discountType", fields.discountType);
  if (fields.price !== undefined)
    formData.append("price", String(fields.price));
  if (fields.costPrice !== undefined)
    formData.append("costPrice", String(fields.costPrice));
  if (fields.description !== undefined)
    formData.append("description", fields.description);
  if (fields.categories !== undefined)
    formData.append("categories", fields.categories);
  if (fields.sku !== undefined) formData.append("sku", fields.sku);
  if (fields.isTaxable !== undefined)
    formData.append("isTaxable", String(fields.isTaxable));
  if (fields.usesStocks !== undefined)
    formData.append("usesStocks", String(fields.usesStocks));
  if (fields.soldBy !== undefined) formData.append("soldBy", fields.soldBy);
  if (fields.showInOrdering !== undefined) {
    formData.append("showInOrdering", String(fields.showInOrdering));
  }
  if (fields.orderingPrice !== undefined) {
    formData.append("orderingPrice", String(fields.orderingPrice));
  }
  if (fields.inStock !== undefined)
    formData.append("inStock", String(fields.inStock));
  if (fields.lowStock !== undefined)
    formData.append("lowStock", String(fields.lowStock));
  if (fields.image instanceof File) formData.append("image", fields.image);
  // Append each discount as its own form field entry (matches backend expectation)
  if (fields.discounts !== undefined) {
    fields.discounts.forEach((id: string) => formData.append("discounts", id));
  }
  // Only send valid addon IDs.
  // An empty array is handled separately by the dedicated remove endpoint.
  if (fields.addons?.length) {
    fields.addons.forEach((id) => {
      formData.append("addons", String(id));
    });
  }

  // Forward any additional fields (e.g. variant options/items) as-is
  const knownKeys = new Set([
    "name",
    "price",
    "costPrice",
    "description",
    "categories",
    "sku",
    "isTaxable",
    "usesStocks",
    "lowStock",
    "soldBy",
    "showInOrdering",
    "orderingPrice",
    "inStock",
    "image",
    "discounts",
    "addons", // Add this
    "discountType",
  ]);
  Object.entries(fields).forEach(([key, value]) => {
    if (!knownKeys.has(key) && value !== undefined && value !== null) {
      formData.append(key, String(value));
    }
  });

  console.log("Addon FormData:", formData.getAll("addons"));

  const res = await fetch(`/api/products/${productId}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Failed to update product"));
  }
  const result = await res.json();
  return mapRawProductToProduct(result.data.products ?? result.data);
}

export async function updateProductTaxable(
  productId: string,
  isTaxable: boolean,
): Promise<void> {
  await updateProduct(productId, { isTaxable });
}

export async function deleteProduct(productId: string): Promise<void> {
  const res = await fetch(`/api/products/${productId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to delete product");
  }
}

// export async function bulkUpdateStock(
//   products: { productId: string; stockQuantity: number }[],
// ): Promise<void> {
//   const res = await fetch("/api/products/bulk-stock", {
//     method: "PUT",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({ products }),
//   });

//   if (!res.ok) {
//     const errorData = await res.json().catch(() => ({}));
//     throw new Error(errorData.message || "Failed to bulk update stock");
//   }
// }

export type BulkStockUpdateItem =
  | { id: string; inStock: number; lowStock: number; isVariant?: false }
  | { isVariant: true; variantId: string; inStock: number; lowStock: number };

export type BulkStockUpdateResult = {
  status: string;
  message: string;
  totalItemsProcessed: number;
  totalItemsUpdated: number;
  productsUpdated: number;
  variantsUpdated: number;
  notFoundCount: number;
  notFound: (
    | { type: "product" | "variant"; id: string }
    | { index: number; reason: string }
  )[];
};

export async function bulkUpdateStock(
  stockUpdates: BulkStockUpdateItem[],
): Promise<BulkStockUpdateResult> {
  if (!stockUpdates.length) {
    throw new Error("No items to update");
  }

  const res = await fetch("/api/products/bulk-stock", {
    method: "PUT", // ← was POST
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stockUpdates }), // ← was { products }
  });

  const result = await res.json();

  if (!res.ok) {
    // 400 has only `message`; 500 has `status` + `message`/`error`
    throw new Error(
      result.message || result.error || "Failed to bulk update stock",
    );
  }

  return result as BulkStockUpdateResult;
}

export async function removeProductAddons(
  productId: string,
  addonIds: string[],
): Promise<Product> {
  const res = await fetch(`/api/products/${productId}/addons`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      remove: addonIds,
    }),
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, "Failed to remove product addons"),
    );
  }

  const result = await res.json();

  return mapRawProductToProduct(result.data.product);
}

export async function removeProductDiscounts(
  productId: string,
  discountIds: string[],
): Promise<Product> {
  const res = await fetch(`/api/products/${productId}/discounts`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      remove: discountIds,
    }),
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, "Failed to remove product discounts"),
    );
  }

  const result = await res.json();

  return mapRawProductToProduct(result.data.product);
}

export async function applyProductDiscount(
  productId: string,
  existingDiscountIds: string[],
  newDiscountId: string,
): Promise<Product> {
  const discountIds = Array.from(
    new Set([...existingDiscountIds, newDiscountId]),
  );

  return updateProduct(productId, {
    discounts: discountIds,
  });
}

export async function fetchProductVariant(
  productId: string,
): Promise<ProductVariantConfig> {
  const res = await fetch(`/api/products/${productId}/get-variant`, {
    method: "GET",
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, "Failed to fetch product variants"),
    );
  }

  const json = await res.json();

  const rawConfig = json?.data?.productVariant;

  // Backend returns productVariant as an array.
  const config = Array.isArray(rawConfig) ? rawConfig[0] : rawConfig;

  if (
    !config ||
    !Array.isArray(config.options) ||
    !Array.isArray(config.variantItems)
  ) {
    throw new Error("Invalid product variant configuration received.");
  }

  return config as ProductVariantConfig;
}

export async function updateProductVariant(
  productId: string,
  payload: ProductVariantConfig,
) {
  const res = await fetch(`/api/products/${productId}/update-variant`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, "Failed to update product variant"),
    );
  }

  return res.json();
}
