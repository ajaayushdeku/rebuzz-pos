"use client";

import {
  ChartNoAxesCombined,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Info,
  Sparkles,
  TriangleAlert,
  Lightbulb,
  ArrowUpRight,
  Loader2,
  ClipboardList,
  Target,
  Pencil,
  Check,
  X,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import type { AiSectionState } from "@/hooks/useAiSection";
import { useCompleteSalesRecommendationAction } from "@/hooks/usePeriodInsights";

import {
  useWindowPhrase,
  useComparisonPhrase,
} from "@/components/aiInsights/periodLabel";

import {
  SALES_WINDOW_DAYS,
  type RecommendationKind,
  type SalesRecommendation,
} from "@/lib/ai-insights/sections/salesRecommendations";

import type { PeriodKind } from "@/services/apiPeriodInsights.client";
import type { Product } from "@/lib/types/product";
import { updateProduct } from "@/services/product/apiProduct.client";

import ProductFormModal from "@/components/product/ProductFormModal";

import {
  AiSectionBody,
  SingleCardGrid,
  SectionHeader,
  SectionMoreButton,
  SectionRefreshButton,
} from "../parts";
import { FREE_PRODUCT_LIMIT } from "@/lib/config/plans";
import { fetchDiscounts } from "@/services/apiDiscounts.client";
import CreateSalesRecommendationOfferDialog from "../CreateSalesRecommendationOfferDialog";
import ApplySlowItemDiscountDialog from "../ApplySlowItemDiscountDialog";
import { CreateDiscountDialog } from "@/components/invoice/CreateDiscount";

const KIND = {
  warning: {
    icon: TriangleAlert,
    className: "text-amber-500 dark:text-amber-300",
    label: "Warning",
  },
  info: {
    icon: Info,
    className: "text-blue-500 dark:text-blue-300",
    label: "Suggestion",
  },
  success: {
    icon: CircleCheck,
    className: "text-emerald-500 dark:text-emerald-300",
    label: "Working well",
  },
} satisfies Record<
  RecommendationKind,
  {
    icon: typeof Info;
    className: string;
    label: string;
  }
>;

const PRIORITY = {
  high: {
    label: "High priority",
    className:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300",
  },
  medium: {
    label: "Medium priority",
    className:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },
  low: {
    label: "Low priority",
    className:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
  },
} as const;

const TYPE_LABELS = {
  pricing: "Pricing",
  inventory: "Inventory",
  promotion: "Promotion",
  visibility: "Visibility",
  cost: "Cost management",
  product: "Product performance",
  discount: "Discount",
} as const;

type ActionType = "price-updated" | "cost-price-updated";

type CompleteMutation = ReturnType<typeof useCompleteSalesRecommendationAction>;

interface PendingCompletion {
  kind: PeriodKind;
  id: string;
  promptVersion: string;
  suggestionId: string;
  actionType: ActionType;
  productId: string;
  previousValue: number;
  appliedValue: number;
}

interface SelectedAction {
  item: SalesRecommendation;
  product: Product;
  actionType: ActionType;
}

function formatMetric(value: number, format: string) {
  const formatted = new Intl.NumberFormat("en-NP", {
    maximumFractionDigits: 2,
  }).format(value);

  if (format === "currency") return `Rs. ${formatted}`;
  if (format === "percent") return `${formatted}%`;

  return formatted;
}

/**
 * Only allow actions for recommendations that have a verified catalog match.
 * Selling-price actions additionally require a valid suggested price.
 */
function getActionType(item: SalesRecommendation): ActionType | null {
  if (
    item.subject.type !== "item" ||
    item.catalog?.status !== "matched" ||
    !item.catalog.productId
  ) {
    return null;
  }

  if (item.recommendation.type === "pricing") {
    const suggestedPrice = item.recommendation.suggestedPrice;
    const costPrice = item.catalog.costPrice;

    if (
      typeof suggestedPrice === "number" &&
      Number.isFinite(suggestedPrice) &&
      suggestedPrice > 0 &&
      typeof costPrice === "number" &&
      Number.isFinite(costPrice) &&
      suggestedPrice > costPrice &&
      suggestedPrice !== item.catalog.currentPrice
    ) {
      return "price-updated";
    }

    return null;
  }

  if (item.recommendation.type === "cost") {
    return "cost-price-updated";
  }

  return null;
}

/**
 * The backend-generated catalog product ID is the source of truth.
 * Verify it against the currently loaded POS products before updating.
 */
function getVerifiedCatalogProduct(
  item: SalesRecommendation,
  products: Product[],
): Product | null {
  if (
    item.subject.type !== "item" ||
    item.catalog?.status !== "matched" ||
    !item.catalog.productId
  ) {
    return null;
  }

  const product = products.find(
    (product) => product.id === item.catalog!.productId,
  );

  if (!product || product.variants?.length) {
    return null;
  }

  return product;
}

export default function SalesRecommendationsSection({
  items,
  state,
  kind: periodKind,
  periodId,
  promptVersion,
  isAdmin,
  products,
  productsLoading,
  productLimitLoading,
  limitReached,
  completeMutation,
  explanation,
  recommendations = [],
  resultType,
}: {
  items: SalesRecommendation[];
  state: AiSectionState<SalesRecommendation>;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  isAdmin: boolean;
  products: Product[];
  productsLoading: boolean;
  productLimitLoading: boolean;
  limitReached: boolean;
  completeMutation: CompleteMutation;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(`the last ${SALES_WINDOW_DAYS} days`);

  const comparisonText = useComparisonPhrase(
    `the last ${SALES_WINDOW_DAYS} days against the ${SALES_WINDOW_DAYS} before them`,
  );

  const queryClient = useQueryClient();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);
  const [expandedPlans, setExpandedPlans] = useState<string[]>([]);

  const [selectedAction, setSelectedAction] = useState<SelectedAction | null>(
    null,
  );
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const actionModalCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const [catalogItemToCreate, setCatalogItemToCreate] =
    useState<SalesRecommendation | null>(null);

  const [newValue, setNewValue] = useState("");
  const [isUpdatingProduct, setIsUpdatingProduct] = useState(false);

  // If the product update succeeds but saving the recommendation status fails,
  // retain the completion request so it can be retried without updating twice.
  const [pendingCompletions, setPendingCompletions] = useState<
    Record<string, PendingCompletion>
  >({});

  const [selectedDiscount, setSelectedDiscount] = useState<{
    item: SalesRecommendation;
    product: Product;
  } | null>(null);

  const [selectedDiscountId, setSelectedDiscountId] = useState<string | null>(
    null,
  );
  const [applyDiscountOpen, setApplyDiscountOpen] = useState(false);
  const applyDiscountCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (applyDiscountCloseTimer.current)
        clearTimeout(applyDiscountCloseTimer.current);
      if (actionModalCloseTimer.current)
        clearTimeout(actionModalCloseTimer.current);
    },
    [],
  );

  const closeApplyDiscount = () => {
    setApplyDiscountOpen(false);
    if (applyDiscountCloseTimer.current)
      clearTimeout(applyDiscountCloseTimer.current);
    applyDiscountCloseTimer.current = setTimeout(() => {
      setSelectedDiscount(null);
      setSelectedDiscountId(null);
      applyDiscountCloseTimer.current = null;
    }, 350);
  };

  const [isCheckingDiscounts, setIsCheckingDiscounts] = useState(false);

  const [selectedPromotion, setSelectedPromotion] =
    useState<SalesRecommendation | null>(null);
  const [promotionDialogOpen, setPromotionDialogOpen] = useState(false);
  const promotionDialogCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (promotionDialogCloseTimer.current)
        clearTimeout(promotionDialogCloseTimer.current);
    },
    [],
  );

  const openPromotionDialog = (item: SalesRecommendation) => {
    if (promotionDialogCloseTimer.current)
      clearTimeout(promotionDialogCloseTimer.current);
    setSelectedPromotion(item);
    setPromotionDialogOpen(true);
  };

  const closePromotionDialog = () => {
    setPromotionDialogOpen(false);
    if (promotionDialogCloseTimer.current)
      clearTimeout(promotionDialogCloseTimer.current);
    promotionDialogCloseTimer.current = setTimeout(() => {
      setSelectedPromotion(null);
      promotionDialogCloseTimer.current = null;
    }, 350);
  };

  const [pendingOfferIds, setPendingOfferIds] = useState<
    Record<string, string>
  >({});

  const getCurrentValue = (action: SelectedAction) => {
    return action.actionType === "price-updated"
      ? action.product.price
      : (action.product.costPrice ?? 0);
  };

  const openActionModal = (item: SalesRecommendation) => {
    if (!isAdmin) {
      toast.error("Only the business admin can update product prices.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved recommendation.");
      return;
    }

    const actionType = getActionType(item);
    const product = getVerifiedCatalogProduct(item, products);

    if (!actionType || !product) {
      toast.error("A matching, non-variant product could not be identified.");
      return;
    }

    const action = { item, product, actionType };

    if (actionModalCloseTimer.current)
      clearTimeout(actionModalCloseTimer.current);
    setSelectedAction(action);
    setActionModalOpen(true);

    // Use the AI suggestion as a starting value.
    // The admin must still review and confirm it.
    setNewValue(
      actionType === "price-updated"
        ? String(item.recommendation.suggestedPrice)
        : String(product.costPrice ?? 0),
    );
  };

  const openDiscountAction = async (item: SalesRecommendation) => {
    if (!isAdmin) {
      toast.error("Only the business admin can apply discounts.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved recommendation.");
      return;
    }

    if (
      item.subject.type !== "item" ||
      item.catalog?.status !== "matched" ||
      !item.catalog.productId
    ) {
      toast.error("A matching POS product could not be identified.");
      return;
    }

    const product = getVerifiedCatalogProduct(item, products);

    if (!product) {
      toast.error("The matched product could not be verified.");
      return;
    }

    const suggestedDiscount = item.recommendation.suggestedDiscount;

    if (
      !suggestedDiscount ||
      !Number.isFinite(suggestedDiscount.value) ||
      suggestedDiscount.value <= 0
    ) {
      toast.error("This recommendation doesn't contain a valid discount.");
      return;
    }

    if (
      suggestedDiscount.type === "percentage" &&
      suggestedDiscount.value > 100
    ) {
      toast.error("The suggested percentage discount is invalid.");
      return;
    }

    if (
      suggestedDiscount.type === "fixed" &&
      suggestedDiscount.value >= product.price
    ) {
      toast.error(
        "The suggested discount must be less than the product price.",
      );
      return;
    }

    const discountName = `${product.name} - Sales Recommendation`;

    setIsCheckingDiscounts(true);

    try {
      // Check existing discounts before creating another one.
      const discounts = await fetchDiscounts();

      const existingDiscount = discounts.find(
        (discount) =>
          discount.name.trim().toLowerCase() ===
          discountName.trim().toLowerCase(),
      );

      if (existingDiscount) {
        // Avoid applying a same-name discount with different settings.
        if (
          existingDiscount.type !== suggestedDiscount.type ||
          existingDiscount.rate !== suggestedDiscount.value
        ) {
          toast.error(
            "A discount with this name already exists but has different settings. Please review it in your discount settings.",
          );
          return;
        }

        if (applyDiscountCloseTimer.current)
          clearTimeout(applyDiscountCloseTimer.current);
        setSelectedDiscount({ item, product });
        setSelectedDiscountId(existingDiscount._id);
        setApplyDiscountOpen(true);
        return;
      }

      // No matching discount exists. Let the admin create it first.
      setSelectedDiscount({ item, product });
      setSelectedDiscountId(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't check your existing discounts.",
      );
    } finally {
      setIsCheckingDiscounts(false);
    }
  };

  const openPromotionAction = (item: SalesRecommendation) => {
    if (!isAdmin) {
      toast.error("Only the business admin can create offers.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved recommendation.");
      return;
    }

    if (item.recommendation.type !== "promotion") return;

    openPromotionDialog(item);
  };

  const openCatalogCreation = (item: SalesRecommendation) => {
    if (!isAdmin) {
      toast.error("Only the business admin can create products.");
      return;
    }

    if (productLimitLoading) {
      toast.error("Please wait while your product limit is being checked.");
      return;
    }

    if (limitReached) {
      toast.error(
        `You've reached the free plan limit of ${FREE_PRODUCT_LIMIT} products. Upgrade your plan to add more.`,
      );
      return;
    }

    if (item.subject.type !== "item" || item.catalog?.status !== "unmatched") {
      return;
    }

    setCatalogItemToCreate(item);
  };

  const closeActionModal = useCallback((force = false) => {
    if (isUpdatingProduct && !force) return;

    setActionModalOpen(false);
    if (actionModalCloseTimer.current)
      clearTimeout(actionModalCloseTimer.current);
    actionModalCloseTimer.current = setTimeout(() => {
      setSelectedAction(null);
      setNewValue("");
      actionModalCloseTimer.current = null;
    }, 350);
  }, [isUpdatingProduct]);

  useEffect(() => {
    if (!actionModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeActionModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actionModalOpen, closeActionModal]);

  const saveCompletion = async (request: PendingCompletion) => {
    await completeMutation.mutateAsync(request);

    setPendingCompletions((previous) => {
      const next = { ...previous };
      delete next[request.suggestionId];
      return next;
    });
  };

  const handleApplyAction = async () => {
    if (!selectedAction) return;

    if (!isAdmin) {
      toast.error("Only the business admin can update product prices.");
      return;
    }

    const { item, product, actionType } = selectedAction;
    const previousValue = getCurrentValue(selectedAction);
    const appliedValue = Number(newValue);

    if (!Number.isFinite(appliedValue) || appliedValue <= 0) {
      toast.error("Enter a valid amount greater than zero.");
      return;
    }

    if (appliedValue === previousValue) {
      toast.error("The new amount must be different from the current amount.");
      return;
    }

    // Prevent a selling price from being set at or below the current cost.
    if (
      actionType === "price-updated" &&
      appliedValue <= (product.costPrice ?? 0)
    ) {
      toast.error("Selling price must be greater than the product cost price.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved recommendation.");
      return;
    }

    setIsUpdatingProduct(true);

    try {
      // 1. Update the actual POS product first.
      if (actionType === "price-updated") {
        await updateProduct(product.id, {
          price: appliedValue,
        });
      } else {
        await updateProduct(product.id, {
          costPrice: appliedValue,
        });
      }

      // 2. Refresh both product-list query formats.
      void Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["products-list"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["products"],
        }),
      ]);

      // 3. Prepare the recommendation completion record.
      const completion: PendingCompletion = {
        kind: periodKind,
        id: periodId,
        promptVersion,
        suggestionId: item.id,
        actionType,
        productId: product.id,
        previousValue,
        appliedValue,
      };

      // 4. Record the action as applied.
      try {
        await saveCompletion(completion);

        toast.success(
          actionType === "price-updated"
            ? "Selling price updated successfully."
            : "Cost price updated successfully.",
        );
      } catch {
        // The product was already updated. Never repeat that update on retry.
        setPendingCompletions((previous) => ({
          ...previous,
          [item.id]: completion,
        }));

        toast.error(
          "Product updated, but recommendation status couldn't be saved. You can retry it.",
        );
      }

      closeActionModal(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The update couldn't be confirmed. Please check the product before trying again.",
      );
    } finally {
      setIsUpdatingProduct(false);
    }
  };

  const handleRetryCompletion = async (itemId: string) => {
    const pending = pendingCompletions[itemId];

    if (!pending) return;

    try {
      await saveCompletion(pending);
      toast.success("Recommendation marked as applied.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't save the recommendation status.",
      );
    }
  };

  return (
    <section>
      <SectionHeader
        icon={ChartNoAxesCombined}
        iconClassName="border-cyan-200 bg-cyan-50 text-cyan-600 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-300"
        title="Sales Recommendations"
        subtitle={`Based on ${comparisonText}`}
        info={{
          heading: "What is being compared",
          body: `${comparisonText} — so every claim of a rise or fall is against your own trading rather than an outside benchmark.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <>
                <SectionRefreshButton
                  state={state}
                  textClassName="text-cyan-700 hover:bg-cyan-100 border-cyan-300 hover:border-cyan-400 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-400/20 dark:border-cyan-400/40 dark:text-cyan-300"
                />

                <SectionMoreButton
                  state={state}
                  textClassName="text-cyan-700 hover:bg-cyan-100 border-cyan-300 hover:border-cyan-400 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-400/20 dark:border-cyan-400/40 dark:text-cyan-300"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => setIsBodyExpanded((prev) => !prev)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
              className="
                inline-flex shrink-0 items-center justify-center
                rounded-lg border border-[#e2e6ed]
                bg-white p-2 text-[#737b89]
                transition-all duration-200
                hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-cyan-400/40
                dark:hover:bg-cyan-400/10 dark:hover:text-cyan-300
              "
            >
              {isBodyExpanded ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>
          </div>
        }
      />

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          isBodyExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {resultType === "empty_state_guidance" && explanation ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-cyan-200/80 bg-gradient-to-br from-cyan-50 via-white to-blue-50 px-4 pb-3 pt-4 dark:border-cyan-400/20 dark:from-cyan-400/[0.09] dark:via-[#161d2e] dark:to-blue-400/[0.07]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-cyan-900 dark:text-cyan-200">
                  Let&rsquo;s build stronger sales insights
                </p>
              </div>

              <p className="mt-3 text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-cyan-200/70 pt-3 dark:border-cyan-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-cyan-800 dark:text-cyan-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[10px] font-bold text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                          {index + 1}
                        </span>

                        <p className="text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-cyan-200/70 pt-3 dark:border-cyan-400/15">
                <p className="text-[11px] text-cyan-700/80 dark:text-cyan-300/70">
                  Better sales data leads to more meaningful recommendations
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-100 px-2.5 py-1 text-[10px] font-semibold text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300">
                  <ChartNoAxesCombined size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="list"
              noSalesMessage={`No sales in ${windowText}, so there is nothing to analyse.`}
              emptyMessage="No sales recommendations right now."
            >
              <SingleCardGrid>
                {items.map((item) => {
                  const kind = KIND[item.kind];
                  const Icon = kind.icon;
                  const priority = PRIORITY[item.recommendation.priority];

                  const actionType = getActionType(item);
                  const matchingProduct = getVerifiedCatalogProduct(
                    item,
                    products,
                  );

                  const isDiscountRecommendation =
                    item.recommendation.type === "discount";

                  const isPromotionRecommendation =
                    item.recommendation.type === "promotion";

                  const hasValidDiscount =
                    Boolean(item.recommendation.suggestedDiscount) &&
                    Number.isFinite(
                      item.recommendation.suggestedDiscount?.value,
                    ) &&
                    (item.recommendation.suggestedDiscount?.value ?? 0) > 0;

                  const canApplyDiscount =
                    isDiscountRecommendation &&
                    item.subject.type === "item" &&
                    item.catalog?.status === "matched" &&
                    Boolean(matchingProduct) &&
                    hasValidDiscount;

                  const canCreatePromotion = isPromotionRecommendation;

                  const isApplied = item.status === "applied";
                  const pendingCompletion = pendingCompletions[item.id];

                  const canTakeAction =
                    ((Boolean(actionType) && Boolean(matchingProduct)) ||
                      canApplyDiscount ||
                      canCreatePromotion) &&
                    !isApplied &&
                    !pendingCompletion;

                  const canCreateCatalogItem =
                    item.subject.type === "item" &&
                    item.catalog?.status === "unmatched" &&
                    !isApplied &&
                    !pendingCompletion;

                  const isRetrying =
                    completeMutation.isPending &&
                    completeMutation.variables?.suggestionId === item.id;

                  const isProductAction =
                    actionType === "price-updated"
                      ? "selling price"
                      : "cost price";

                  return (
                    <article
                      key={item.id}
                      className="overflow-hidden rounded-xl border border-[#e2e6ed] bg-white dark:border-white/10 dark:bg-[#161d2e]"
                    >
                      <div className="grid md:grid-cols-2">
                        {/* Analysis */}
                        <div className="min-w-0 border-b border-[#e9ecf1] p-3.5 md:border-b-0 md:border-r dark:border-white/10">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#727b8a] dark:text-[#aab4c4]">
                              <Icon size={14} className={kind.className} />
                              {kind.label}
                            </span>

                            <span className="rounded-md bg-[#f3f5f8] px-2 py-1 text-[10px] font-medium text-[#697386] dark:bg-white/5 dark:text-[#aab4c4]">
                              {item.subject.type === "business"
                                ? "Business"
                                : item.subject.type === "category"
                                  ? "Category"
                                  : "Product"}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-sm font-semibold text-[#273244] dark:text-[#e8ecf4]">
                            {item.analysis.title}
                          </h3>

                          <p className="mt-1.5 break-words text-[12px] leading-[1.7] text-[#657184] dark:text-[#aab4c4]">
                            {item.analysis.summary}
                          </p>

                          {/* Supporting figures */}
                          {item.analysis.metrics.length > 0 && (
                            <div className="mt-3">
                              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#929baa] dark:text-[#8492a9]">
                                Supporting figures
                              </p>

                              <div
                                className="
                                  flex gap-2 overflow-x-auto pb-2
                                  [scrollbar-width:thin]
                                  [scrollbar-color:#cbd5e1_transparent]
                                  dark:[scrollbar-color:#475569_transparent]
                                "
                              >
                                {item.analysis.metrics.map((metric, index) => (
                                  <div
                                    key={`${metric.label}-${index}`}
                                    className="
                                      min-w-[112px] shrink-0 rounded-lg
                                      border border-[#e9ecf1] bg-[#f8f9fb]
                                      px-3 py-2
                                      dark:border-white/10 dark:bg-white/[0.035]
                                    "
                                  >
                                    <p className="truncate text-[10px] text-[#8490a0] dark:text-[#8492a9]">
                                      {metric.label}
                                    </p>

                                    <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#344054] dark:text-[#e8ecf4]">
                                      {formatMetric(
                                        metric.value,
                                        metric.format,
                                      )}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Subject */}
                          <div className="mt-3 flex items-center gap-2 border-t border-[#edf0f4] pt-2.5 dark:border-white/10">
                            <Target
                              size={13}
                              className="shrink-0 text-[#8993a3]"
                            />

                            <p className="min-w-0 break-words text-[11px] text-[#7a8493] dark:text-[#9ca9bc]">
                              Subject:{" "}
                              <span className="font-semibold text-[#465164] dark:text-[#d4dbea]">
                                {item.subject.name}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Recommendation */}
                        <div className="flex min-w-0 flex-col p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                              <Lightbulb size={14} />
                              Recommended action
                            </span>

                            <span
                              className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${priority.className}`}
                            >
                              {priority.label}
                            </span>
                          </div>

                          <h3 className="mt-2.5 text-sm font-semibold text-[#273244] dark:text-[#e8ecf4]">
                            {item.recommendation.title}
                          </h3>

                          <p className="mt-1.5 break-words text-[12px] leading-[1.7] text-[#657184] dark:text-[#aab4c4]">
                            {item.recommendation.description}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[10px] font-semibold text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-300">
                              {TYPE_LABELS[item.recommendation.type]}
                            </span>
                          </div>

                          {/* Direct action status */}
                          <div className="mt-3 border-t border-[#edf0f4] pt-3 dark:border-white/10">
                            {isApplied ? (
                              <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <CircleCheck size={15} />
                                Action applied successfully
                              </div>
                            ) : pendingCompletion ? (
                              <div className="space-y-2">
                                <p className="flex items-center gap-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  <Info size={14} />
                                  Product updated; status needs saving.
                                </p>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRetryCompletion(item.id)
                                  }
                                  disabled={isRetrying}
                                  className="
                                    inline-flex items-center justify-center gap-1.5
                                    rounded-lg border border-amber-200
                                    bg-amber-50 px-3 py-2
                                    text-[11px] font-semibold text-amber-700
                                    transition hover:bg-amber-100
                                    disabled:cursor-not-allowed disabled:opacity-50
                                    dark:border-amber-400/20
                                    dark:bg-amber-400/10 dark:text-amber-300
                                  "
                                >
                                  {isRetrying ? (
                                    <Loader2
                                      size={13}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <RefreshCw size={13} />
                                  )}
                                  Retry status update
                                </button>
                              </div>
                            ) : canApplyDiscount &&
                              !isApplied &&
                              !pendingCompletion ? (
                              <>
                                <p className="mb-2.5 text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                                  Create or reuse the suggested product discount
                                  and apply it to the matching POS product.
                                </p>

                                <button
                                  type="button"
                                  onClick={() => void openDiscountAction(item)}
                                  disabled={
                                    !isAdmin ||
                                    productsLoading ||
                                    isCheckingDiscounts ||
                                    completeMutation.isPending
                                  }
                                  className="
        inline-flex items-center justify-center gap-1.5
        rounded-lg bg-cyan-600 px-3 py-2
        text-[11px] font-semibold text-white
        transition hover:bg-cyan-700
        disabled:cursor-not-allowed disabled:opacity-50
      "
                                >
                                  {isCheckingDiscounts ? (
                                    <Loader2
                                      size={13}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Pencil size={13} />
                                  )}
                                  {isCheckingDiscounts
                                    ? "Checking discounts..."
                                    : "Apply discount"}
                                </button>

                                {!isAdmin && (
                                  <p className="mt-2 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                    Only the business admin can apply discounts.
                                  </p>
                                )}
                              </>
                            ) : canCreatePromotion &&
                              !isApplied &&
                              !pendingCompletion ? (
                              <>
                                <p className="mb-2.5 text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                                  Create a whole-order offer using the offer
                                  builder. You can review and configure its
                                  settings before saving.
                                </p>

                                <button
                                  type="button"
                                  onClick={() => openPromotionAction(item)}
                                  disabled={
                                    !isAdmin || completeMutation.isPending
                                  }
                                  className="
        inline-flex items-center justify-center gap-1.5
        rounded-lg bg-cyan-600 px-3 py-2
        text-[11px] font-semibold text-white
        transition hover:bg-cyan-700
        disabled:cursor-not-allowed disabled:opacity-50
      "
                                >
                                  <Pencil size={13} />
                                  Create offer
                                </button>

                                {!isAdmin && (
                                  <p className="mt-2 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                    Only the business admin can create offers.
                                  </p>
                                )}
                              </>
                            ) : canTakeAction ? (
                              <>
                                <p className="mb-2.5 text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                                  Apply this recommendation directly to the
                                  matching POS product.
                                </p>

                                <button
                                  type="button"
                                  onClick={() => openActionModal(item)}
                                  disabled={
                                    !isAdmin ||
                                    productsLoading ||
                                    completeMutation.isPending
                                  }
                                  className="
                                    inline-flex items-center justify-center gap-1.5
                                    rounded-lg bg-cyan-600 px-3 py-2
                                    text-[11px] font-semibold text-white
                                    transition hover:bg-cyan-700
                                    disabled:cursor-not-allowed disabled:opacity-50
                                  "
                                >
                                  <Pencil size={13} />
                                  Update {isProductAction}
                                </button>

                                {!isAdmin && (
                                  <p className="mt-2 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                    Only the business admin can update products.
                                  </p>
                                )}
                              </>
                            ) : canCreateCatalogItem ? (
                              <div className="space-y-2">
                                <p className="text-[11px] leading-relaxed text-[#8993a3] dark:text-[#9ca9bc]">
                                  This item couldn&rsquo;t be matched to an
                                  existing catalog product. You can create a
                                  product for it and enter its selling price and
                                  cost price.
                                </p>

                                {isAdmin ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openCatalogCreation(item)}
                                      disabled={
                                        productLimitLoading || limitReached
                                      }
                                      className="
                                      inline-flex items-center justify-center gap-1.5
                                      rounded-lg bg-cyan-600 px-3 py-2
                                      text-[11px] font-semibold text-white
                                      transition hover:bg-cyan-700
                                      disabled:cursor-not-allowed disabled:opacity-50
                                    "
                                    >
                                      <Pencil size={13} />
                                      Create catalog item
                                    </button>
                                    {limitReached && (
                                      <p className="text-[10px] text-amber-600 dark:text-amber-300">
                                        Your free plan allows up to{" "}
                                        {FREE_PRODUCT_LIMIT} products. Upgrade
                                        to create more.
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                    Only the business admin can create products.
                                  </p>
                                )}
                              </div>
                            ) : item.catalog?.status === "ambiguous" ? (
                              <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                                Multiple catalog products match this item.
                                Review the catalog manually before making
                                changes.
                              </p>
                            ) : item.catalog?.status === "variant" ? (
                              <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                                This item belongs to a product with variants. An
                                exact variant must be identified before its
                                price or cost can be changed.
                              </p>
                            ) : (
                              <div>
                                <p className="text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                                  This recommendation is informational and
                                  doesn&rsquo;t have a direct product update
                                  action.
                                </p>

                                {productsLoading && (
                                  <p className="mt-1 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                    Checking available products...
                                  </p>
                                )}

                                {item.catalog?.status === "matched" &&
                                  !matchingProduct &&
                                  !productsLoading && (
                                    <p className="mt-1 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                                      The matched product could not be verified
                                      in the current catalog. No update is
                                      available.
                                    </p>
                                  )}
                              </div>
                            )}
                          </div>

                          {/* Recommendation solution / guidance */}
                          {item.solution && (
                            <div className="mt-3 overflow-hidden rounded-lg border border-cyan-200/70 bg-cyan-50/50 dark:border-cyan-400/15 dark:bg-cyan-400/[0.045]">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPlans((prev) =>
                                    prev.includes(item.id)
                                      ? prev.filter((id) => id !== item.id)
                                      : [...prev, item.id],
                                  )
                                }
                                aria-expanded={expandedPlans.includes(item.id)}
                                className="
                                  flex w-full items-center justify-between gap-3 p-3
                                  text-left transition-colors
                                  hover:bg-cyan-100/60
                                  dark:hover:bg-cyan-400/[0.07]
                                "
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                                    <ClipboardList size={14} />
                                  </div>

                                  <div className="min-w-0">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                                      Suggested steps
                                    </p>

                                    <h4 className="truncate text-[13px] font-semibold text-[#344054] dark:text-[#e8ecf4]">
                                      {item.solution.title}
                                    </h4>
                                  </div>
                                </div>

                                <ChevronDown
                                  size={16}
                                  className={`shrink-0 text-cyan-700 transition-transform duration-200 dark:text-cyan-300 ${
                                    expandedPlans.includes(item.id)
                                      ? "rotate-180"
                                      : ""
                                  }`}
                                />
                              </button>

                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
                                  expandedPlans.includes(item.id)
                                    ? "grid-rows-[1fr] opacity-100"
                                    : "grid-rows-[0fr] opacity-0"
                                }`}
                              >
                                <div className="min-h-0 overflow-hidden">
                                  <div className="border-t border-cyan-200/70 px-3 pb-3 pt-3 dark:border-cyan-400/15">
                                    {item.solution.steps.length > 0 && (
                                      <div className="space-y-2.5">
                                        {item.solution.steps.map(
                                          (step, index) => (
                                            <div
                                              key={index}
                                              className="flex items-start gap-2"
                                            >
                                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[10px] font-semibold text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                                                {index + 1}
                                              </span>

                                              <p className="min-w-0 break-words text-[11px] leading-[1.7] text-[#526477] dark:text-[#b2bdce]">
                                                {step}
                                              </p>
                                            </div>
                                          ),
                                        )}
                                      </div>
                                    )}

                                    {item.solution.expectedOutcome && (
                                      <div className="mt-3 flex items-start gap-2 rounded-lg border border-cyan-200/70 bg-white/70 p-2.5 dark:border-cyan-400/15 dark:bg-white/[0.035]">
                                        <ArrowUpRight
                                          size={14}
                                          className="mt-0.5 shrink-0 text-cyan-600 dark:text-cyan-300"
                                        />

                                        <div className="min-w-0">
                                          <p className="text-[9px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                                            Expected outcome
                                          </p>

                                          <p className="mt-1 break-words text-[11px] leading-[1.7] text-[#526477] dark:text-[#b2bdce]">
                                            {item.solution.expectedOutcome}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </SingleCardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>

      {/* Update price / cost modal */}
      {selectedAction && (
        <div
          className="pointer-events-none fixed inset-0 z-[120] flex justify-end"
        >
          <div
            role="dialog"
            aria-modal="false"
            aria-labelledby="sales-action-modal-title"
            className={`pointer-events-auto relative flex h-full w-full flex-col overflow-hidden border-l border-[#e2e6ed] bg-white shadow-2xl dark:border-white/10 dark:bg-[#161d2e] sm:w-[min(88vw,34rem)] lg:w-[min(42vw,36rem)] ${
              actionModalOpen
                ? "animate-in slide-in-from-right duration-300"
                : "animate-out slide-out-to-right fill-mode-forwards duration-300"
            }`}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#edf0f4] px-5 py-4 dark:border-white/10">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300">
                  <Pencil size={17} />
                </div>

                <div className="min-w-0">
                  <h3
                    id="sales-action-modal-title"
                    className="text-sm font-semibold text-[#273244] dark:text-[#e8ecf4]"
                  >
                    Update{" "}
                    {selectedAction.actionType === "price-updated"
                      ? "selling price"
                      : "cost price"}
                  </h3>

                  <p className="mt-0.5 truncate text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                    {selectedAction.product.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => closeActionModal()}
                disabled={isUpdatingProduct}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#8993a3] transition hover:bg-[#f3f5f8] hover:text-[#344054] disabled:opacity-50 dark:hover:bg-white/5 dark:hover:text-white"
              >
                <X size={17} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="rounded-xl border border-cyan-200/70 bg-cyan-50/60 p-3 dark:border-cyan-400/15 dark:bg-cyan-400/[0.06]">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                  Recommendation
                </p>

                <p className="mt-1 text-[12px] font-semibold text-[#344054] dark:text-[#e8ecf4]">
                  {selectedAction.item.recommendation.title}
                </p>

                <p className="mt-1 text-[11px] leading-relaxed text-[#657184] dark:text-[#aab4c4]">
                  {selectedAction.item.recommendation.description}
                </p>
              </div>

              <div className="rounded-xl border border-[#e9ecf1] bg-[#f8f9fb] p-3 dark:border-white/10 dark:bg-white/[0.035]">
                <p className="text-[10px] text-[#8993a3] dark:text-[#9ca9bc]">
                  Current{" "}
                  {selectedAction.actionType === "price-updated"
                    ? "selling price"
                    : "cost price"}
                </p>

                <p className="mt-1 text-lg font-semibold tabular-nums text-[#273244] dark:text-[#e8ecf4]">
                  Rs.{" "}
                  {new Intl.NumberFormat("en-NP", {
                    maximumFractionDigits: 2,
                  }).format(getCurrentValue(selectedAction))}
                </p>
              </div>

              <div>
                <label
                  htmlFor="sales-recommendation-new-value"
                  className="mb-2 block text-xs font-semibold text-[#465164] dark:text-[#d4dbea]"
                >
                  New{" "}
                  {selectedAction.actionType === "price-updated"
                    ? "selling price"
                    : "cost price"}
                </label>

                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[#8993a3]">
                    Rs.
                  </span>

                  <input
                    id="sales-recommendation-new-value"
                    type="number"
                    min="0.01"
                    step="any"
                    value={newValue}
                    onChange={(event) => setNewValue(event.target.value)}
                    disabled={isUpdatingProduct}
                    placeholder="Enter new amount"
                    className="
                      w-full rounded-lg border border-[#dce1e9]
                      bg-white py-2.5 pl-11 pr-3 text-sm
                      font-semibold tabular-nums text-[#273244]
                      outline-none transition
                      focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100
                      disabled:opacity-60
                      dark:border-white/10 dark:bg-[#101827]
                      dark:text-[#e8ecf4] dark:focus:border-cyan-400/50
                      dark:focus:ring-cyan-400/10
                    "
                  />
                </div>

                <p className="mt-1.5 text-[10px] text-[#929baa] dark:text-[#8492a9]">
                  Enter the amount you want to apply to this product.
                </p>

                {selectedAction.actionType === "cost-price-updated" &&
                  Number(newValue) > selectedAction.product.price && (
                    <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 dark:border-amber-400/20 dark:bg-amber-400/10">
                      <TriangleAlert
                        size={14}
                        className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300"
                      />

                      <p className="text-[10px] leading-relaxed text-amber-800 dark:text-amber-200">
                        The cost price will be higher than the current selling
                        price. This may result in a loss on future sales. Please
                        verify the amount.
                      </p>
                    </div>
                  )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#edf0f4] px-5 py-3.5 dark:border-white/10">
              <button
                type="button"
                onClick={() => closeActionModal()}
                disabled={isUpdatingProduct}
                className="
                  rounded-lg border border-[#e2e6ed] bg-white
                  px-3.5 py-2 text-[11px] font-semibold text-[#697386]
                  transition hover:bg-[#f8f9fb]
                  disabled:cursor-not-allowed disabled:opacity-50
                  dark:border-white/10 dark:bg-white/5 dark:text-[#aab4c4]
                  dark:hover:bg-white/10
                "
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleApplyAction()}
                disabled={isUpdatingProduct || !newValue.trim()}
                className="
                  inline-flex items-center justify-center gap-1.5
                  rounded-lg bg-cyan-600 px-4 py-2
                  text-[11px] font-semibold text-white
                  transition hover:bg-cyan-700
                  disabled:cursor-not-allowed disabled:opacity-50
                "
              >
                {isUpdatingProduct ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Check size={13} />
                    Apply update
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create catalog product modal */}
      <ProductFormModal
        open={Boolean(catalogItemToCreate)}
        onClose={() => setCatalogItemToCreate(null)}
        initialName={
          catalogItemToCreate?.subject.type === "item"
            ? catalogItemToCreate.subject.name
            : ""
        }
        limitReached={limitReached}
        onSuccess={() => {
          setCatalogItemToCreate(null);
        }}
      />

      {/* Create discount */}
      <CreateDiscountDialog
        open={Boolean(selectedDiscount && !selectedDiscountId)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedDiscount(null);
            setSelectedDiscountId(null);
          }
        }}
        initialName={
          selectedDiscount
            ? `${selectedDiscount.product.name} - Sales Recommendation`
            : ""
        }
        initialRate={
          selectedDiscount?.item.recommendation.suggestedDiscount?.value
        }
        initialType={
          selectedDiscount?.item.recommendation.suggestedDiscount?.type
        }
        onCreated={(discountId) => {
          if (applyDiscountCloseTimer.current)
            clearTimeout(applyDiscountCloseTimer.current);
          setSelectedDiscountId(discountId);
          setApplyDiscountOpen(true);
        }}
      />

      {/* Apply discount to the POS product */}
      {selectedDiscount && selectedDiscountId && (
        <ApplySlowItemDiscountDialog
          open={applyDiscountOpen}
          productId={selectedDiscount.product.id}
          productName={selectedDiscount.product.name}
          discountId={selectedDiscountId}
          kind={periodKind}
          periodId={periodId}
          promptVersion={promptVersion}
          suggestionId={selectedDiscount.item.id}
          onClose={closeApplyDiscount}
          onSaveCompletion={async () => {
            await completeMutation.mutateAsync({
              kind: periodKind,
              id: periodId,
              promptVersion,
              suggestionId: selectedDiscount.item.id,
              actionType: "discount-applied",
              productId: selectedDiscount.product.id,
              discountId: selectedDiscountId,
            });
          }}
        />
      )}

      {/* Create whole-order promotion offer */}
      {selectedPromotion && (
        <CreateSalesRecommendationOfferDialog
          key={selectedPromotion.id}
          open={promotionDialogOpen}
          onClose={closePromotionDialog}
          recommendationTitle={selectedPromotion.recommendation.title}
          kind={periodKind}
          periodId={periodId}
          promptVersion={promptVersion}
          suggestionId={selectedPromotion.id}
          pendingOfferId={pendingOfferIds[selectedPromotion.id] ?? null}
          onOfferCreated={(offerId) => {
            setPendingOfferIds((previous) => ({
              ...previous,
              [selectedPromotion.id]: offerId,
            }));
          }}
          onCompleted={() => {
            setPendingOfferIds((previous) => {
              const next = { ...previous };
              delete next[selectedPromotion.id];
              return next;
            });

            closePromotionDialog();
          }}
        />
      )}
    </section>
  );
}
