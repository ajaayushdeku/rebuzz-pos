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

  if (!request.ok) return request.response;

  const { token, refresh } = request;

  let result;

  try {
    result = await generateInventoryRestock({
      token,
      refresh,
    });
  } catch (error) {
    console.error(
      "[ai-insights/inventory-restock] Generation failed:",
      (error as Error)?.message,
    );

    return NextResponse.json(
      { error: "INVENTORY_RESTOCK_FAILED" },
      { status: 502 },
    );
  }

  if (!result.ok) return result.response;

  return NextResponse.json(
    { data: result.data },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
