import { NextRequest, NextResponse } from "next/server";

import { generateInventoryRestock } from "@/lib/ai-insights/inventory-restock/generate.server";
import { readSectionRequest } from "@/lib/ai-insights/sections/posData.server";

/**
 * Predictive Restocking Suggestions.
 *
 * The browser only requests today's suggestions or explicitly requests
 * regeneration. Inventory collection, AI generation and validation
 * remain server-side.
 */
export async function POST(req: NextRequest) {
  const request = await readSectionRequest(req);

  if (!request.ok) {
    return request.response;
  }

  const { token, refresh } = request;

  try {
    const result = await generateInventoryRestock({
      token,
      refresh,
    });

    if (!result.ok) {
      return result.response;
    }

    return NextResponse.json(
      { data: result.data },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error(
      "[ai-insights/inventory-restock] Generation failed:",
      error instanceof Error ? error.message : error,
    );

    return NextResponse.json(
      {
        error: "INVENTORY_RESTOCK_FAILED",
      },
      {
        status: 502,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
