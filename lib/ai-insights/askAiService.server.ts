import { NextResponse } from "next/server";
import type { AiInsightsEnvelope } from "@/lib/ai-insights/contract";
import { aiApiUrl, readAiError } from "@/lib/ai-insights/posAiApi.server";

export interface AskAiServiceInput {
  token: string;
  briefing: string;
  systemInstruction: string;
  responseSchema: object;
  cacheKey?: string;
  refresh?: boolean;
  endpoint?: string;
}

export type AskAiServiceResult<TInsights = AiInsightsEnvelope["insights"]> =
  | {
      ok: true;
      data: Omit<AiInsightsEnvelope, "insights"> & {
        insights: TInsights;
        cached?: boolean;
      };
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function askAiService<TInsights = AiInsightsEnvelope["insights"]>(
  input: AskAiServiceInput,
): Promise<AskAiServiceResult<TInsights>> {
  const endpoint = input.endpoint ?? "/ai-insights";
  const url = aiApiUrl(endpoint);

  if (!url) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "AI service URL is not configured." },
        { status: 503 },
      ),
    };
  }

  let res: Response;

  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        briefing: input.briefing,
        systemInstruction: input.systemInstruction,
        responseSchema: input.responseSchema,
        ...(input.cacheKey ? { cacheKey: input.cacheKey } : {}),
        ...(input.refresh ? { refresh: true } : {}),
      }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("[askAiService] AI service request failed:", error);

    return {
      ok: false,
      response: NextResponse.json(
        { error: "AI service is unreachable — is it running?" },
        { status: 503 },
      ),
    };
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    const retryAfter = res.headers.get("retry-after");
    const { error, retryAfter: retryAfterSec } = readAiError(json);

    return {
      ok: false,
      response: NextResponse.json(
        { error, retryAfter: retryAfterSec },
        {
          status: res.status,
          headers: retryAfter ? { "Retry-After": retryAfter } : undefined,
        },
      ),
    };
  }

  return {
    ok: true,
    data: json.data as AskAiServiceResult<TInsights> extends {
      ok: true;
      data: infer TData;
    }
      ? TData
      : never,
  };
}
