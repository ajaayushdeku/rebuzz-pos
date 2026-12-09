import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { periodApiUrl, readAiError } from "@/lib/ai-insights/posAiApi.server";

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

  const { actionType, productId, previousValue, appliedValue } = body ?? {};

  if (
    !["price-updated", "cost-price-updated"].includes(actionType) ||
    typeof productId !== "string" ||
    typeof previousValue !== "number" ||
    typeof appliedValue !== "number"
  ) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD" },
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
      body: JSON.stringify({
        actionType,
        productId,
        previousValue,
        appliedValue,
      }),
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

  console.log("[Sales Recommendations] Completion upstream response:", {
    status: res.status,
    body: json,
  });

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
