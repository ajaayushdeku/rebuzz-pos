import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { periodApiUrl, readAiError } from "@/lib/ai-insights/posAiApi.server";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

function isValidObjectId(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID_REGEX.test(value);
}

const VALID_SECTIONS = new Set([
  "no-sales-items",
  "slow-items",
  "pricing",
  "menu-suggestions",
]);

const VALID_ACTION_TYPES = new Set([
  "price-updated",
  "cost-price-updated",
  "discount-removed",
  "promotion-created",
  "discount-created",
  "catalogue-item-created",
  "addon-created",
  "addon-added",
  "inventory-updated",
]);

export async function POST(
  req: Request,
  {
    params,
  }: {
    params: Promise<{
      kind: string;
      id: string;
      section: string;
      promptVersion: string;
      suggestionId: string;
    }>;
  },
) {
  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { kind, id, section, promptVersion, suggestionId } = await params;

  if (!VALID_SECTIONS.has(section)) {
    return NextResponse.json({ error: "INVALID_SECTION" }, { status: 400 });
  }

  // if (!isValidObjectId(id)) {
  //   return NextResponse.json({ error: "INVALID_PERIOD_ID" }, { status: 400 });
  // }

  if (
    typeof suggestionId !== "string" ||
    !suggestionId.trim() ||
    typeof promptVersion !== "string" ||
    !promptVersion.trim()
  ) {
    return NextResponse.json({ error: "INVALID_SUGGESTION" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  const {
    actionId,
    actionType,
    expectedActionCount,
    productId,
    variantId,
    discountId,
    offerId,
    addonId,
    previousValue,
    appliedValue,
    details,
  } = body;

  console.log("[insight-action] Incoming payload:", body);

  if (
    typeof actionId !== "string" ||
    !actionId.trim() ||
    !VALID_ACTION_TYPES.has(actionType) ||
    ![1, 2].includes(expectedActionCount)
  ) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  const optionalIds = [productId, variantId, discountId, offerId, addonId];

  if (optionalIds.some((value) => value != null && !isValidObjectId(value))) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  if (
    previousValue != null &&
    (typeof previousValue !== "number" || !Number.isFinite(previousValue))
  ) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  if (
    appliedValue != null &&
    (typeof appliedValue !== "number" || !Number.isFinite(appliedValue))
  ) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  if (
    details != null &&
    (typeof details !== "object" || Array.isArray(details))
  ) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  const actionPayload = {
    suggestionId,
    actionId,
    actionType,
    expectedActionCount,
    ...(productId ? { productId } : {}),
    ...(variantId ? { variantId } : {}),
    ...(discountId ? { discountId } : {}),
    ...(offerId ? { offerId } : {}),
    ...(addonId ? { addonId } : {}),
    ...(previousValue != null ? { previousValue } : {}),
    ...(appliedValue != null ? { appliedValue } : {}),
    ...(details != null ? { details } : {}),
  };

  const url = periodApiUrl(
    `/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/${encodeURIComponent(section)}/${encodeURIComponent(promptVersion)}/items/${encodeURIComponent(suggestionId)}/actions/complete`,
  );

  console.log("[insight-action] Forwarding payload:", actionPayload);
  console.log("[insight-action] Backend URL:", url);

  if (!url) {
    return NextResponse.json(
      { error: "PERIOD_INSIGHTS_UNAVAILABLE" },
      { status: 503 },
    );
  }

  let res: Response;

  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(actionPayload),
      cache: "no-store",
    });
  } catch (error) {
    console.error(
      "[period-insights] POST action completion failed:",
      (error as Error)?.message,
    );

    return NextResponse.json(
      { error: "AI service is unreachable — is it running?" },
      { status: 503 },
    );
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    const { error, detail, retryAfter } = readAiError(json);
    console.error("[insight-action] Backend rejected request:", {
      status: res.status,
      response: json,
    });
    return NextResponse.json(
      { error, detail, retryAfter },
      { status: res.status },
    );
  }

  const normalizedData =
    json?.status === "success" && json.data !== undefined ? json.data : json;

  return NextResponse.json(normalizedData, {
    status: res.status,
  });
}
