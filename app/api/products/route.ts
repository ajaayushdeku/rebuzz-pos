import axios from "axios";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { INVENTORY_PRODUCTS_PATH } from "@/lib/inventory/mapInventoryProduct";

const BASE = process.env.NEXT_PUBLIC_API_URL;

export const GET = async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  // The list with each variant's stock — see INVENTORY_PRODUCTS_PATH.
  const res = await axios.get(`${BASE}${INVENTORY_PRODUCTS_PATH}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  const data = res.data;

  return NextResponse.json(data, {
    status: res.status,
  });
};

export const POST = async (request: Request) => {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    // The client sends multipart/form-data so the (optional) product image
    // survives the proxy. Rebuild it here to apply defaults for missing fields.
    const incoming = await request.formData();
    const str = (key: string, fallback = "") => {
      const v = incoming.get(key);
      return v == null || v instanceof File ? fallback : String(v);
    };
    const usesStocks = str("usesStocks", "false") === "true";

    const formData = new FormData();

    formData.append("name", str("name"));
    formData.append("price", str("price", "0"));
    formData.append("costPrice", str("costPrice", "0"));
    formData.append("description", str("description"));
    formData.append("isTaxable", str("isTaxable", "false"));
    formData.append("usesStocks", String(usesStocks));
    formData.append("showInOrdering", str("showInOrdering", "false"));
    formData.append("orderingPrice", str("orderingPrice", "0"));
    formData.append("showInOrdering", str("showInOrdering", "false"));
    formData.append("isAiImageEnabled", str("isAiImageEnabled", "false"));
    formData.append(
      "isUnsplashImageEnabled",
      str("isUnsplashImageEnabled", "false"),
    );
    formData.append("discountType", str("discountType", "applyEverytime"));

    // Multiple `discounts` fields — append each one separately
    const allDiscounts = incoming.getAll("discounts");
    allDiscounts.forEach((d) => {
      if (typeof d === "string" && d.trim()) {
        formData.append("discounts", d.trim());
      }
    });
    // Multiple `addons` fields — append each one separately
    const allAddons = incoming.getAll("addons");

    allAddons.forEach((addon) => {
      if (typeof addon === "string" && addon.trim()) {
        formData.append("addons", addon.trim());
      }
    });

    const soldBy = str("soldBy");
    if (soldBy) {
      formData.append("soldBy", soldBy);
    }

    const categories = str("categories");
    if (categories) {
      formData.append("categories", categories);
    }

    if (usesStocks) {
      formData.append("inStock", str("inStock", "0"));
      formData.append("lowStock", str("lowStock", "0"));
    }

    // Forward variant option/item fields (e.g. options[0][title], variantItems[0][price])
    for (const [key, value] of incoming.entries()) {
      if (
        (key.startsWith("options[") || key.startsWith("variantItems[")) &&
        typeof value === "string"
      ) {
        formData.append(key, value);
      }
    }

    const image = incoming.get("image");
    if (image instanceof File && image.size > 0) {
      formData.append("image", image, image.name || "product_image.jpg");
    }

    const res = await fetch(`${BASE}/business/products`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        // ❌ Do NOT manually set Content-Type for FormData
      },
      body: formData,
    });

    const data = await res.json();

    return NextResponse.json(data, {
      status: res.status,
    });
  } catch (error) {
    console.error("Create product error:", error);

    return NextResponse.json(
      {
        message: "Internal server error",
      },
      {
        status: 500,
      },
    );
  }
};
