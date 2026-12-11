import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { periodApiUrl, readAiError } from "@/lib/ai-insights/posAiApi.server";
import type { DateWindow } from "@/lib/ai-insights/sections/shared";

export interface PeriodDescriptor {
  kind: string;
  id: string;
  label: string;
  from: string;
  to: string;
  previous?: { id: string; label: string; from: string; to: string };
}

export interface PeriodContext {
  period: PeriodDescriptor;
  sections: Record<string, { promptVersion: string; [key: string]: unknown }>;
  missing: string[];
}

export type PeriodContextResult =
  | { ok: true; context: PeriodContext; token: string }
  | { ok: false; response: NextResponse };

const unavailable = () =>
  NextResponse.json(
    {
      error: "PERIOD_INSIGHTS_UNAVAILABLE",
      detail:
        "This server is not configured with the standalone AI service, which is " +
        "where period insights live.",
    },
    { status: 503 },
  );

export function readPeriodRequest(body: unknown): { kind: string; id: string } {
  const asked = (body ?? {}) as { period?: { kind?: unknown; id?: unknown } };
  const kind =
    typeof asked.period?.kind === "string" ? asked.period.kind : "month";
  const id = typeof asked.period?.id === "string" ? asked.period.id : "latest";

  return { kind, id };
}

export async function fetchPeriodContext(
  kind: string,
  id: string,
): Promise<PeriodContextResult> {
  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 }),
    };
  }

  const url = periodApiUrl(
    `/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
  );

  if (!url) return { ok: false, response: unavailable() };

  let res: Response;

  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch (error) {
    console.error(
      `[period-insights] GET ${url} failed:`,
      (error as Error)?.message,
    );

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
    const { error, detail } = readAiError(json);

    return {
      ok: false,
      response: NextResponse.json({ error, detail }, { status: res.status }),
    };
  }

  return { ok: true, token, context: json?.data as PeriodContext };
}

export function periodWindows(period: PeriodDescriptor): {
  current: DateWindow;
  previous: DateWindow;
} {
  return {
    current: { startDate: period.from, endDate: period.to },
    previous: {
      startDate: period.previous?.from ?? period.from,
      endDate: period.previous?.to ?? period.to,
    },
  };
}

const addDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

const firstOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`;

const addMonths = (iso: string, months: number) => {
  const [y, m] = iso.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;

  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-01`;
};

export function periodSlices(period: PeriodDescriptor): DateWindow[] {
  const slices: DateWindow[] = [];

  if (period.kind === "month") {
    let startDate = period.from;

    while (startDate <= period.to) {
      const endDate = addDays(startDate, 6);

      slices.push({
        startDate,
        endDate: endDate > period.to ? period.to : endDate,
      });

      startDate = addDays(startDate, 7);
    }

    return slices;
  }

  let monthStart = firstOfMonth(period.from);

  while (monthStart <= period.to) {
    const nextMonth = addMonths(monthStart, 1);
    const endDate = addDays(nextMonth, -1);

    slices.push({
      startDate: monthStart < period.from ? period.from : monthStart,
      endDate: endDate > period.to ? period.to : endDate,
    });

    monthStart = nextMonth;
  }

  return slices;
}

export interface DraftInput {
  token: string;
  kind: string;
  id: string;
  section: string;
  promptVersion: string;
  briefing: string;
  systemInstruction: string;
  responseSchema: object;
  mode?: "ensure" | "regenerate" | "more";
  purpose?: "insight" | "empty_state_guidance";
  exclude?: string[];
  excludeCandidateIds?: string[];
  batch?: number;
}

export interface Draft {
  answer: unknown;
  model: string | null;
  provider: string | null;
  settingsModel: string | null;
  generatedAt: string;
  spent: boolean;
}

export type DraftResult =
  | { ok: true; draft: Draft }
  | { ok: false; response: NextResponse };

export interface StoreInput {
  token: string;
  kind: string;
  id: string;
  section: string;
  promptVersion: string;
  items: unknown[];
  analytics?: Record<string, unknown> | null;
  extra?: Record<string, unknown> | null;
  basis?: Record<string, unknown>;
  mode?: "ensure" | "regenerate" | "more";
  resultType?: "insight" | "empty_state_guidance";
  model?: string | null;
  provider?: string | null;
  settingsModel?: string | null;
  batch?: number;
  noMore?: boolean;
}

export type StoreResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse };

async function post(
  url: string,
  token: string,
  body: unknown,
  label: string,
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse }
> {
  let res: Response;

  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch (error) {
    console.error(
      `[period-insights] ${label} failed:`,
      (error as Error)?.message,
    );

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
    const { error, detail, retryAfter } = readAiError(json);

    return {
      ok: false,
      response: NextResponse.json(
        { error, detail, retryAfter },
        { status: res.status },
      ),
    };
  }

  return { ok: true, data: json?.data };
}

export async function draftSection(input: DraftInput): Promise<DraftResult> {
  const url = periodApiUrl(
    `/${encodeURIComponent(input.kind)}/${encodeURIComponent(input.id)}/${encodeURIComponent(input.section)}/draft`,
  );

  if (!url) return { ok: false, response: unavailable() };

  const result = await post(
    url,
    input.token,
    {
      mode: input.mode ?? "ensure",
      purpose: input.purpose ?? "insight",
      promptVersion: input.promptVersion,
      briefing: input.briefing,
      systemInstruction: input.systemInstruction,
      responseSchema: input.responseSchema,
      ...(input.exclude?.length ? { exclude: input.exclude } : {}),
      ...(input.batch !== undefined ? { batch: input.batch } : {}),
    },
    `POST draft ${input.section}`,
  );

  if (!result.ok) return result;

  const data = result.data as Partial<Draft>;

  return {
    ok: true,
    draft: {
      answer: data.answer,
      model: data.model ?? null,
      provider: data.provider ?? null,
      settingsModel: data.settingsModel ?? null,
      generatedAt: data.generatedAt ?? "",
      spent: data.spent !== false,
    },
  };
}

export async function storeSection(input: StoreInput): Promise<StoreResult> {
  const url = periodApiUrl(
    `/${encodeURIComponent(input.kind)}/${encodeURIComponent(input.id)}/${encodeURIComponent(input.section)}`,
  );

  if (!url) return { ok: false, response: unavailable() };

  console.log("[Top Items] storeSection:", {
    exists: Boolean(input.analytics),
    itemCount: Array.isArray(input.analytics?.items)
      ? input.analytics.items.length
      : undefined,
  });

  return post(
    url,
    input.token,
    {
      mode: input.mode ?? "ensure",
      resultType: input.resultType ?? "insight",
      promptVersion: input.promptVersion,
      items: input.items,
      ...(input.analytics ? { analytics: input.analytics } : {}),
      ...(input.extra ? { extra: input.extra } : {}),
      ...(input.basis ? { basis: input.basis } : {}),
      ...(input.model ? { model: input.model } : {}),
      ...(input.provider ? { provider: input.provider } : {}),
      ...(input.settingsModel ? { settingsModel: input.settingsModel } : {}),
      ...(input.batch !== undefined ? { batch: input.batch } : {}),
      ...(input.noMore !== undefined ? { noMore: input.noMore } : {}),
    },
    `POST save ${input.section}`,
  );
}

export async function generateSection(
  input: DraftInput & {
    basis?: Record<string, unknown>;
    extra?: Record<string, unknown> | null;
    analytics?: Record<string, unknown> | null;
    noMore?: boolean;
    resolve: (answer: unknown, draft: Draft) => unknown[];
  },
): Promise<StoreResult> {
  const drafted = await draftSection(input);

  if (!drafted.ok) return drafted;

  const items = input.resolve(drafted.draft.answer, drafted.draft);

  console.log("[Top Items] generateSection:", {
    exists: Boolean(input.analytics),
    itemCount: Array.isArray(input.analytics?.items)
      ? input.analytics.items.length
      : undefined,
  });

  return storeSection({
    token: input.token,
    kind: input.kind,
    id: input.id,
    section: input.section,
    promptVersion: input.promptVersion,
    mode: input.mode,
    items,
    analytics: input.analytics,
    extra: input.extra ?? null,
    basis: input.basis,
    model: drafted.draft.model,
    provider: drafted.draft.provider,
    settingsModel: drafted.draft.settingsModel,
    batch: input.batch,
    noMore: input.noMore,
  });
}

export async function storeEmptyPeriod(input: {
  token: string;
  kind: string;
  id: string;
  section: string;
  promptVersion: string;
  reason: string;
  basis?: Record<string, unknown>;
}): Promise<StoreResult> {
  const url = periodApiUrl(
    `/${encodeURIComponent(input.kind)}/${encodeURIComponent(input.id)}/${encodeURIComponent(input.section)}`,
  );

  if (!url) return { ok: false, response: unavailable() };

  return post(
    url,
    input.token,
    {
      promptVersion: input.promptVersion,
      empty: true,
      reason: input.reason,
      ...(input.basis ? { basis: input.basis } : {}),
    },
    `POST empty ${input.section}`,
  );
}
