import { NextRequest, NextResponse } from "next/server";

import {
  draftSection,
  fetchPeriodContext,
  generateSection,
  periodSlices,
  periodWindows,
  storeEmptyPeriod,
  storeSection,
} from "@/lib/ai-insights/periodData.server";
import {
  getBuilder,
  isEmptySection,
} from "@/lib/ai-insights/sections/builders.server";
import { salesDataUnavailable } from "@/lib/ai-insights/sections/posData.server";
import { aiApiUrl } from "@/lib/ai-insights/posAiApi.server";

/**
 * Generate one section for one analytics period.
 *
 * 1. Check whether a result is already stored.
 * 2. Read the POS data for the period.
 * 3. Handle empty sections:
 *    - NO_SALES: generate and store AI guidance.
 *    - NOTHING_FLAGGED: store the empty result without an AI call.
 * 4. Generate, join, and store normal insights.
 */

const EMPTY_STATE_GUIDANCE_PROMPT = `
You help small business owners understand their business analytics.

A specific analytics section could not generate insights because its minimum
data requirements were not met.

Your task is to explain why this happened and provide practical actions that
can help make future analysis more useful.

Return exactly two fields:

1. explanation:
- Briefly explain why this section could not generate reliable insights.
- Use the actual period, section, reason, and available data provided.
- Clearly describe the specific data limitation.
- Do not assume the business had zero sales unless the supplied data confirms it.
- Keep the explanation clear, informative, and concise.

2. recommendations:
- Provide exactly 3 practical, actionable recommendations.
- Each recommendation must be a separate, concise sentence.
- Focus on what the business owner can do to improve the relevant data.
- Make every recommendation specific to the analytics section.
- Avoid repeating the explanation.
- Do not invent business figures, products, customers, employees, targets,
  offers, or business events.
- Do not suggest changing AI providers, API keys, or technical settings.

Additional rules:
- Use only the supplied information.
- Refer to the selected period, not the current date.
- Be encouraging and easy to understand.
- Do not promise that taking an action will guarantee a particular result.
- Do not include greetings, markdown, headings, or additional fields.

Return valid structured JSON matching the provided response schema.
`;

const EMPTY_STATE_GUIDANCE_SCHEMA = {
  type: "object",
  properties: {
    explanation: {
      type: "string",
      description:
        "A concise explanation of why the analytics section could not generate reliable insights for the selected period.",
    },
    recommendations: {
      type: "array",
      description:
        "Exactly three practical, section-specific recommendations for improving future analysis.",
      items: {
        type: "string",
      },
    },
  },
  required: ["explanation", "recommendations"],
  additionalProperties: false,
};

const EMPTY_STATE_SECTION_LABELS: Record<string, string> = {
  pricing: "Pricing Opportunities",
  "slow-items": "Slow Movers",
  "no-sales-items": "No Sales Items",
  "menu-suggestions": "Menu Ideas",
  "sales-recommendations": "Sales Recommendations",
  "top-items": "Top Items",
  retention: "Customer Retention",
  "hour-playbook": "Hour Playbook",
  staffing: "Staffing",
};

function buildEmptyStateGuidanceBriefing({
  section,
  period,
  reason,
  basis,
}: {
  section: string;
  period: {
    kind: string;
    label: string;
    from: string;
    to: string;
  };
  reason: string;
  basis?: Record<string, unknown>;
}) {
  return JSON.stringify(
    {
      section: {
        id: section,
        name: EMPTY_STATE_SECTION_LABELS[section] ?? section,
      },
      period: {
        type: period.kind,
        label: period.label,
        from: period.from,
        to: period.to,
      },
      reason,
      availableData: basis ?? {},
    },
    null,
    2,
  );
}

export async function POST(
  req: NextRequest,
  {
    params,
  }: { params: Promise<{ kind: string; id: string; section: string }> },
) {
  const { kind, id, section } = await params;

  const builder = getBuilder(section);

  if (!builder) {
    // Festival-prep is intentionally excluded from period-scoped insights.
    return NextResponse.json({ error: "INVALID_SECTION" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));

  const mode: "ensure" | "regenerate" | "more" =
    body?.mode === "regenerate" || body?.mode === "more" ? body.mode : "ensure";

  const exclude: string[] = Array.isArray(body?.exclude) ? body.exclude : [];

  // ── 1. What is already stored ──────────────────────────────────────────

  const context = await fetchPeriodContext(kind, id);

  if (!context.ok) return context.response;

  const { token, context: periodContext } = context;
  const { period, sections } = periodContext;

  const stored = sections?.[section];

  if (stored && mode === "ensure") {
    // Reuse the existing result without fetching POS data or calling AI.
    return NextResponse.json(
      { data: stored },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // Top Items uses zero-based batch indexes:
  // 0 = initial batch, 1 = second batch, and so on.
  // The stored batches count is one-based, so it is also the next index.
  const batch =
    ["top-items", "sales-recommendations"].includes(section) && mode === "more"
      ? Number((stored as { batches?: number } | undefined)?.batches ?? 1)
      : 0;

  const excludeCandidateIds =
    section === "sales-recommendations" && mode === "more"
      ? ((stored as { items?: unknown[] } | undefined)?.items ?? [])
          .map((item) => {
            if (
              typeof item === "object" &&
              item !== null &&
              "candidateId" in item &&
              typeof item.candidateId === "string"
            ) {
              return item.candidateId;
            }

            return null;
          })
          .filter((id): id is string => id !== null)
      : [];

  // ── 2. Build the section using the period's own data ───────────────────

  let built;

  try {
    built = await builder({
      token,
      period,
      windows: periodWindows(period),
      slices: periodSlices(period),
      exclude,
      excludeCandidateIds,
      batch,
    });
  } catch (error) {
    // A POS data failure should not be mistaken for an AI provider failure.
    return salesDataUnavailable(section, error);
  }

  // ── 3. Handle sections without actionable analysis ────────────────────

  if (isEmptySection(built)) {
    // Sales Recommendations can run out of unique candidates during Generate More.
    if (
      ["top-items", "sales-recommendations"].includes(section) &&
      mode === "more" &&
      (section === "top-items" || built.reason === "NOTHING_FLAGGED")
    ) {
      const result = await storeSection({
        token,
        kind: period.kind,
        id: period.id,
        section,
        promptVersion: built.promptVersion,
        mode: "more",
        batch,
        noMore: true,
        items: [],
        extra: {
          completionReason: "EXHAUSTED",
          ...(built.basis ?? {}),
        },
      });

      if (!result.ok) return result.response;

      return NextResponse.json(
        { data: result.data },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    // NOTHING_FLAGGED means sufficient data was available, but the analysis
    // found no actionable results. Preserve the existing no-AI behavior.
    if (built.reason !== "NO_SALES") {
      const result = await storeEmptyPeriod({
        token,
        kind: period.kind,
        id: period.id,
        section,
        promptVersion: built.promptVersion,
        reason: built.reason,
        basis: built.basis,
      });

      if (!result.ok) return result.response;

      return NextResponse.json(
        { data: result.data },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    // Additional batches are not supported for empty-state guidance.
    if (mode === "more") {
      return NextResponse.json(
        { error: "MORE_NOT_SUPPORTED" },
        { status: 400 },
      );
    }

    // NO_SALES means this section lacks sufficient relevant data.
    // Generate guidance explaining the limitation and how to improve
    // the available data for future analysis.
    const drafted = await draftSection({
      token,
      kind: period.kind,
      id: period.id,
      section,
      promptVersion: built.promptVersion,
      purpose: "empty_state_guidance",
      mode,
      systemInstruction: EMPTY_STATE_GUIDANCE_PROMPT,
      responseSchema: EMPTY_STATE_GUIDANCE_SCHEMA,
      briefing: buildEmptyStateGuidanceBriefing({
        section,
        period,
        reason: built.reason,
        basis: built.basis,
      }),
    });

    if (!drafted.ok) return drafted.response;

    const answer = drafted.draft.answer as {
      explanation?: unknown;
      recommendations?: unknown;
    } | null;

    const explanation =
      typeof answer?.explanation === "string" ? answer.explanation.trim() : "";

    const recommendations = Array.isArray(answer?.recommendations)
      ? answer.recommendations
          .filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0,
          )
          .map((item) => item.trim())
      : [];

    if (
      !explanation ||
      !Array.isArray(answer?.recommendations) ||
      recommendations.length !== 3 ||
      recommendations.length !== answer.recommendations.length
    ) {
      console.error(
        "[Period Insights] Empty-state guidance returned an invalid answer:",
        {
          section,
          period: `${period.kind}:${period.id}`,
        },
      );

      return NextResponse.json(
        { error: "INVALID_GUIDANCE_RESPONSE" },
        { status: 502 },
      );
    }

    // Store guidance using the same period/section identity as normal insights.
    const result = await storeSection({
      token,
      kind: period.kind,
      id: period.id,
      section,
      promptVersion: built.promptVersion,
      mode,
      resultType: "empty_state_guidance",
      items: [],
      extra: {
        reason: built.reason,
        explanation,
        recommendations,
      },
      basis: built.basis,
      model: drafted.draft.model,
      provider: drafted.draft.provider,
      settingsModel: drafted.draft.settingsModel,
    });

    if (!result.ok) return result.response;

    return NextResponse.json(
      { data: result.data },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // ── 4. Generate, join, and store normal insights ───────────────────────

  const result = await generateSection({
    token,
    kind,
    id,
    section,
    mode,
    exclude,
    batch: ["top-items", "sales-recommendations"].includes(section)
      ? batch
      : undefined,
    noMore:
      ["top-items", "sales-recommendations"].includes(section) &&
      built.extra?.noMore === true,
    promptVersion: built.promptVersion,
    briefing: built.briefing,
    systemInstruction: built.systemInstruction,
    responseSchema: built.responseSchema,
    basis: built.basis,
    extra: built.extra,
    analytics: section === "top-items" ? built.analytics : undefined,
    resolve: built.resolve,
  });

  if (!result.ok) return result.response;

  return NextResponse.json(
    { data: result.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(
  request: NextRequest,
  {
    params,
  }: { params: Promise<{ kind: string; id: string; section: string }> },
) {
  try {
    const token = request.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
    }

    const { kind, id, section } = await params;

    const url = aiApiUrl(
      `/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/${encodeURIComponent(section)}`,
    );

    if (!url) {
      return NextResponse.json(
        { error: "AI_SERVICE_UNAVAILABLE" },
        { status: 503 },
      );
    }

    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({}));

    const normalizedData =
      data?.status === "success" && data.data !== undefined ? data.data : data;

    return NextResponse.json(normalizedData, {
      status: response.status,
    });
  } catch (error) {
    console.error("[Period Insights] Delete proxy error:", error);

    return NextResponse.json(
      { error: "AI_SERVICE_UNAVAILABLE" },
      { status: 503 },
    );
  }
}
