import { aiErrorMessage, AiInsightsError } from "./apiAiInsights.client";
import type { TopItemsAnalytics } from "@/lib/ai-insights/sections/topItems";
/**
 * The browser's side of the period routes: reading stored insights, and asking
 * for new ones.
 *
 * Reading and generating are deliberately not the same shape. A read is free and
 * open to anyone; a generation spends the merchant's provider quota, is refused
 * for anyone but the admin, and takes as long as the POS takes to answer — so it
 * is a mutation with its own hook, never something a component can do by
 * accident while rendering.
 *
 * The calendar is not reimplemented here. Period ids, labels and date ranges all
 * come from the service, which owns the definition — including the +05:45
 * boundary that makes "September" start at 18:15 UTC on 31 August.
 */

export type PeriodKind = "month" | "quarter" | "year";

/** One period, as the service describes it. */
export interface AnalyticsPeriod {
  kind: PeriodKind;
  id: string;
  /** "September 2026", "Jul–Sep 2026", "2025". */
  label: string;
  /** Inclusive Nepal calendar dates, e.g. "2026-09-01" and "2026-09-30". */
  from: string;
  to: string;
  /** How many of the page's sections have been generated for it. */
  generatedSections: number;
  lastGeneratedAt: string | null;
}

export interface PeriodList {
  kinds: { kind: PeriodKind; label: string }[];
  kind: PeriodKind;
  /** The period a page should open on: the most recent completed one. */
  default: string;
  totalSections: number;
  periods: AnalyticsPeriod[];
}

/** One section's stored answer. `items` is whatever that section's cards are. */
export interface StoredSection<T = unknown> {
  period: { kind: PeriodKind; id: string };
  section: string;
  promptVersion: string;
  items: T[];

  resultType?: "insight" | "empty_state_guidance";
  extra?: Record<string, unknown> | null;

  /** System-calculated analytics snapshot, currently used by Top Items. */
  analytics?: TopItemsAnalytics | null;

  reason?: string;
  basis: Record<string, unknown> | null;
  model: string | null;
  provider: string | null;
  generatedAt: string | null;
  revision: number;
  batches: number;
  noMore: boolean;
  stored: true;
}

export interface PeriodInsights {
  period: {
    kind: PeriodKind;
    id: string;
    label: string;
    from: string;
    to: string;
    previous?: { id: string; label: string; from: string; to: string };
  };
  sections: Record<string, StoredSection>;
  missing: string[];
  totalSections: number;
}

/** One saved period + section, grouped across all prompt versions. */
export interface SavedPeriodInsight {
  periodKind: PeriodKind;
  periodId: string;
  periodStart: string;
  periodEnd: string;
  section: string;
  promptVersion: string;
  promptVersions: string[];
  versionCount: number;
  generatedAt: string | null;
  lastUpdatedAt: string;
  provider: string | null;
  model: string | null;
  settingsModel: string | null;
  revision: number;
  batches: number;
  resultType?: "insight" | "empty_state_guidance";
  extra?: Record<string, unknown> | null;
  itemCount: number;
}

export interface SavedPeriodInsightsResponse {
  items: SavedPeriodInsight[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SavedPeriodInsightsParams {
  kind?: PeriodKind;
  section?: string;
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * This deployment cannot do period insights at all.
 *
 * Its own code rather than a generic failure: it means the app is pointed at the
 * POS API, whose copy of the AI routes has no notion of a period. Nothing the
 * user can do about it, and nothing a retry will fix, so the UI says so once
 * instead of offering a Try again that cannot work.
 */
export const PERIOD_INSIGHTS_UNAVAILABLE = "PERIOD_INSIGHTS_UNAVAILABLE";

const read = async (res: Response) => {
  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    const code = String(json?.error ?? "UNKNOWN");
    throw new AiInsightsError(
      code,
      code === PERIOD_INSIGHTS_UNAVAILABLE
        ? "Period insights are not available on this server."
        : (json?.detail ?? aiErrorMessage(code)),
      json?.retryAfter,
    );
  }

  return json?.data;
};

/** What a generation is being asked to do. */
export type GenerateMode = "ensure" | "regenerate" | "more";

export interface GenerateRequest {
  kind: PeriodKind;
  id: string;
  section: string;
  mode?: GenerateMode;
  exclude?: string[];

  /** Zero-based batch index for Top Items: 1, 2, 3, or 4 when generating more. */
  batch?: number;
}

export type SalesRecommendationDecision = "approved" | "disapproved";

export interface ReviewSalesRecommendationRequest {
  kind: PeriodKind;
  id: string;
  promptVersion: string;
  suggestionId: string;
  decision: SalesRecommendationDecision;
}

export type SalesRecommendationActionType =
  | "price-updated"
  | "cost-price-updated"
  | "discount-applied"
  | "promotion-created";

export interface CompleteSalesRecommendationActionRequest {
  kind: PeriodKind;
  id: string;
  promptVersion: string;
  suggestionId: string;
  actionType: SalesRecommendationActionType;

  productId?: string;
  previousValue?: number;
  appliedValue?: number;

  discountId?: string;
  offerId?: string;
}

export interface CompleteSlowItemActionRequest {
  kind: PeriodKind;
  id: string;
  promptVersion: string;
  suggestionId: string;
  actionType: "price-updated";
  productId: string;
  previousValue: number;
  appliedValue: number;
}

/**
 * Ask for one section of one period.
 *
 * Slow by nature: the server reads the POS reports for the period before it can
 * ask anything, which takes seconds rather than milliseconds. `ensure` on an
 * already-stored section is the exception — it returns immediately and reads
 * nothing.
 *
 * Errors arrive as `AiInsightsError` with the service's own code, so the caller
 * can tell a rate limit from a missing key from an admin-only refusal.
 */
export const generateSection = async <T = unknown>({
  kind,
  id,
  section,
  mode = "ensure",
  exclude,
  batch,
}: GenerateRequest): Promise<StoredSection<T>> =>
  read(
    await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/${encodeURIComponent(section)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ...(exclude?.length ? { exclude } : {}),
          ...(section === "top-items" && mode === "more" ? { batch } : {}),
        }),
        cache: "no-store",
      },
    ),
  );

/** The periods on offer for one kind, newest first. */
export const fetchPeriods = async (kind: PeriodKind): Promise<PeriodList> =>
  read(
    await fetch(
      `/api/period-insights/periods?kind=${encodeURIComponent(kind)}`,
      {
        cache: "no-store",
      },
    ),
  );

/**
 * Everything stored for one period.
 *
 * `id` may be `latest`, which the service resolves — so the first load does not
 * have to wait for the period list before it can ask for anything.
 */
export const fetchPeriodInsights = async (
  kind: PeriodKind,
  id: string,
): Promise<PeriodInsights> =>
  read(
    await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
      { cache: "no-store" },
    ),
  );

/**
 * Fetch saved period insights for the management page.
 *
 * Each result represents one period + section, grouped across prompt versions.
 */
export const fetchSavedPeriodInsights = async (
  params: SavedPeriodInsightsParams = {},
): Promise<SavedPeriodInsightsResponse> => {
  const query = new URLSearchParams();

  if (params.kind) query.set("kind", params.kind);
  if (params.section) query.set("section", params.section);
  if (params.search?.trim()) query.set("search", params.search.trim());

  query.set("page", String(params.page ?? 1));
  query.set("limit", String(params.limit ?? 10));

  return read(
    await fetch(`/api/period-insights/saved?${query.toString()}`, {
      cache: "no-store",
    }),
  );
};

/**
 * Delete all saved prompt versions of one section for one period.
 */
export async function deletePeriodSection(
  kind: PeriodKind,
  id: string,
  section: string,
): Promise<{ success: boolean; deletedCount: number }> {
  let res: Response;

  try {
    res = await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/${encodeURIComponent(section)}`,
      {
        method: "DELETE",
        cache: "no-store",
      },
    );
  } catch {
    throw new AiInsightsError(
      "NETWORK",
      "Couldn't reach the server. Check your connection and try again.",
    );
  }

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    const code = String(json?.error ?? "UNKNOWN");

    throw new AiInsightsError(
      code,
      json?.detail ?? aiErrorMessage(code),
      json?.retryAfter,
    );
  }

  if (json?.success !== true || typeof json.deletedCount !== "number") {
    throw new AiInsightsError(
      "AI_MALFORMED_RESPONSE",
      "The section deletion couldn't be confirmed. Refresh and try again.",
    );
  }

  return {
    success: true,
    deletedCount: json.deletedCount,
  };
}

/**
 * Save the owner's decision on a Sales Recommendation.
 *
 * The decision is stored against the recommendation's ID and prompt version,
 * so it survives leaving the page and loading the period again.
 */
export const reviewSalesRecommendation = async ({
  kind,
  id,
  promptVersion,
  suggestionId,
  decision,
}: ReviewSalesRecommendationRequest): Promise<StoredSection> =>
  read(
    await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/sales-recommendations/${encodeURIComponent(promptVersion)}/items/${encodeURIComponent(suggestionId)}/review`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
        cache: "no-store",
      },
    ),
  );

/**
 * Record that a Sales Recommendation action was successfully applied
 * to a POS product.
 *
 * The product update itself is handled by the existing POS product API.
 * This endpoint only persists the completed action against the recommendation.
 */

/**
 * Record that a Sales Recommendation action was successfully applied.
 *
 * The actual POS operation (price update, discount application, or offer
 * creation) is handled separately. This endpoint only persists its completion
 * against the recommendation.
 */
export const completeSalesRecommendationAction = async ({
  kind,
  id,
  promptVersion,
  suggestionId,
  actionType,
  productId,
  previousValue,
  appliedValue,
  discountId,
  offerId,
}: CompleteSalesRecommendationActionRequest): Promise<StoredSection> => {
  let actionPayload: Record<string, unknown>;

  switch (actionType) {
    case "price-updated":
    case "cost-price-updated":
      actionPayload = {
        actionType,
        productId,
        previousValue,
        appliedValue,
      };
      break;

    case "discount-applied":
      actionPayload = {
        actionType,
        productId,
        discountId,
      };
      break;

    case "promotion-created":
      actionPayload = {
        actionType,
        offerId,
      };
      break;
  }

  return read(
    await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/sales-recommendations/${encodeURIComponent(promptVersion)}/items/${encodeURIComponent(suggestionId)}/complete`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(actionPayload),
        cache: "no-store",
      },
    ),
  );
};

/**
 * Record that a Slow Item recommendation has been successfully repriced.
 *
 * The actual product price update is handled separately by the POS product API.
 * This endpoint only persists completion against the Slow Item recommendation.
 */
export const completeSlowItemActionRepricing = async ({
  kind,
  id,
  promptVersion,
  suggestionId,
  actionType,
  productId,
  previousValue,
  appliedValue,
}: CompleteSlowItemActionRequest): Promise<StoredSection> =>
  read(
    await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/slow-items/${encodeURIComponent(promptVersion)}/items/${encodeURIComponent(suggestionId)}/complete`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionType,
          productId,
          previousValue,
          appliedValue,
        }),
        cache: "no-store",
      },
    ),
  );

export type InsightActionType =
  | "price-updated"
  | "cost-price-updated"
  | "discount-removed"
  | "promotion-created"
  | "discount-created"
  | "catalogue-item-created"
  | "addon-created"
  | "addon-added"
  | "inventory-updated";

export interface CompleteInsightActionRequest {
  kind: PeriodKind;
  id: string;
  section: string;
  promptVersion: string;
  suggestionId: string;

  actionId: string;
  actionType: InsightActionType;
  expectedActionCount: 1 | 2;

  productId?: string;
  variantId?: string;
  discountId?: string;
  offerId?: string;
  addonId?: string;

  previousValue?: number | null;
  appliedValue?: number | null;
  details?: Record<string, unknown> | null;
}

export const completeInsightAction = async ({
  kind,
  id,
  section,
  promptVersion,
  suggestionId,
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
}: CompleteInsightActionRequest): Promise<StoredSection> =>
  read(
    await fetch(
      `/api/period-insights/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/${encodeURIComponent(section)}/${encodeURIComponent(promptVersion)}/items/${encodeURIComponent(suggestionId)}/actions/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionId,
          actionType,
          expectedActionCount,
          ...(productId ? { productId } : {}),
          ...(variantId ? { variantId } : {}),
          ...(discountId ? { discountId } : {}),
          ...(offerId ? { offerId } : {}),
          ...(addonId ? { addonId } : {}),
          ...(previousValue !== undefined ? { previousValue } : {}),
          ...(appliedValue !== undefined ? { appliedValue } : {}),
          ...(details !== undefined ? { details } : {}),
        }),
        cache: "no-store",
      },
    ),
  );
