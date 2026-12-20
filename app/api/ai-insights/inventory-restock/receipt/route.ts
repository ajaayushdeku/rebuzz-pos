import { NextRequest, NextResponse } from "next/server";

import { readSectionRequest } from "@/lib/ai-insights/sections/posData.server";
import { aiApiUrl } from "@/lib/ai-insights/posAiApi.server";

/**
 * Records received stock against today's predictive restocking suggestion.
 *
 * The POS stock update must succeed before the browser calls this route.
 * Authentication and forwarding to the AI backend remain server-side.
 */
export async function POST(req: NextRequest) {
  const request = await readSectionRequest(req);

  if (!request.ok) {
    return request.response;
  }

  const { token } = request;

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID_RECEIPT_DATA" },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const { stockUnitId, receiptId, receivedQuantity } =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  if (
    typeof stockUnitId !== "string" ||
    !stockUnitId.trim() ||
    typeof receiptId !== "string" ||
    !receiptId.trim() ||
    typeof receivedQuantity !== "number" ||
    !Number.isSafeInteger(receivedQuantity) ||
    receivedQuantity <= 0
  ) {
    return NextResponse.json(
      { error: "INVALID_RECEIPT_DATA" },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const url = aiApiUrl("/ai-insights/inventory-restock/receipt");

  if (!url) {
    return NextResponse.json(
      { error: "AI_SERVICE_UNAVAILABLE" },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        stockUnitId,
        receiptId,
        receivedQuantity,
      }),
      cache: "no-store",
    });

    const data = await response.json().catch(() => null);

    return NextResponse.json(
      data && typeof data === "object"
        ? data
        : {
            error: "INVENTORY_RESTOCK_RECEIPT_FAILED",
          },
      {
        status: response.status,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error(
      "[ai-insights/inventory-restock/receipt] Request failed:",
      error instanceof Error ? error.message : error,
    );

    return NextResponse.json(
      { error: "INVENTORY_RESTOCK_RECEIPT_FAILED" },
      {
        status: 502,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
