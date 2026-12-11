import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { periodApiUrl, readAiError } from "@/lib/ai-insights/posAiApi.server";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

function isValidObjectId(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID_REGEX.test(value);
}

export async function PATCH(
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

  if (section !== "sales-recommendations") {
    return NextResponse.json({ error: "INVALID_SECTION" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
      { status: 400 },
    );
  }

  const {
    actionType,
    productId,
    discountId,
    offerId,
    previousValue,
    appliedValue,
  } = body;

  let actionPayload: Record<string, unknown>;

  switch (actionType) {
    case "price-updated":
    case "cost-price-updated": {
      if (
        !isValidObjectId(productId) ||
        typeof previousValue !== "number" ||
        !Number.isFinite(previousValue) ||
        previousValue < 0 ||
        typeof appliedValue !== "number" ||
        !Number.isFinite(appliedValue) ||
        appliedValue <= 0 ||
        previousValue === appliedValue
      ) {
        return NextResponse.json(
          { error: "INVALID_ACTION_PAYLOAD" },
          { status: 400 },
        );
      }

      actionPayload = {
        actionType,
        productId,
        previousValue,
        appliedValue,
      };

      break;
    }

    case "discount-applied": {
      if (!isValidObjectId(productId) || !isValidObjectId(discountId)) {
        return NextResponse.json(
          { error: "INVALID_ACTION_PAYLOAD" },
          { status: 400 },
        );
      }

      actionPayload = {
        actionType,
        productId,
        discountId,
      };

      break;
    }

    case "promotion-created": {
      if (!isValidObjectId(offerId)) {
        return NextResponse.json(
          { error: "INVALID_ACTION_PAYLOAD" },
          { status: 400 },
        );
      }

      actionPayload = {
        actionType,
        offerId,
      };

      break;
    }

    default:
      return NextResponse.json(
        { error: "INVALID_ACTION_TYPE" },
        { status: 400 },
      );
  }

  const url = periodApiUrl(
    `/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/${encodeURIComponent(section)}/${encodeURIComponent(promptVersion)}/items/${encodeURIComponent(suggestionId)}/complete`,
  );

  if (!url) {
    return NextResponse.json(
      { error: "PERIOD_INSIGHTS_UNAVAILABLE" },
      { status: 503 },
    );
  }

  let res: Response;

  try {
    res = await fetch(url, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(actionPayload),
      cache: "no-store",
    });
  } catch (error) {
    console.error(
      "[period-insights] PATCH completion failed:",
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
