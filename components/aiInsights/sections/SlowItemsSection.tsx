"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  ChevronDown,
  ChevronUp,
  PackageSearch,
  CheckCircle2,
  Sparkles,
  Lightbulb,
  X,
  TrendingDown,
  Activity,
  Percent,
  Tags,
  TriangleAlert,
  Gift,
} from "lucide-react";

import type { PeriodKind } from "@/services/apiPeriodInsights.client";
import type { AiSectionState } from "@/hooks/useAiSection";
import { useCompleteInsightAction } from "@/hooks/usePeriodInsights";

import type { Product } from "@/lib/types/product";
import {
  fetchProductVariant,
  updateProduct,
  updateProductVariant,
} from "@/services/product/apiProduct.client";

import { SECTION_WINDOW_DAYS } from "@/lib/ai-insights/sections/shared";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";

import type {
  SlowItemInsight,
  SlowItemAction,
  SlowKind,
} from "@/lib/ai-insights/sections/slowItems";

import {
  AiSectionBody,
  CardAction,
  CardGrid,
  SectionHeader,
  type AccentName,
  SectionRefreshButton,
} from "../parts";

import { CreateDiscountDialog } from "@/components/invoice/CreateDiscount";
import CreateInsightOfferDialog from "../CreateInsightOfferDialog";
import ApplySlowItemDiscountDialog from "../ApplySlowItemDiscountDialog";

import { useDiscounts } from "@/hooks/useDiscounts";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbolOnly } from "@/utils/helper";

import toast from "react-hot-toast";
import PriceChangingModal from "../PriceChangingModal";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

type ExpectedActionCount = 1 | 2;

const KIND: Record<
  SlowKind,
  {
    label: string;
    accent: AccentName;
    gradient: string;
    tile: string;
    badge: string;
  }
> = {
  drop: {
    label: "Sales falling",
    accent: "red",
    gradient: [
      "bg-gradient-to-b from-red-500/[0.15] via-red-500/[0.035] to-transparent",
      "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-red-200/80 text-red-600 dark:bg-red-400/10 dark:text-red-300",
    badge:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300",
  },

  "no-sales": {
    label: "No sales",
    accent: "rose",
    gradient: [
      "bg-gradient-to-b from-rose-500/[0.15] via-rose-500/[0.035] to-transparent",
      "dark:from-rose-400/[0.13] dark:via-rose-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-rose-200/80 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300",
    badge:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300",
  },

  low: {
    label: "Low seller",
    accent: "amber",
    gradient: [
      "bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.035] to-transparent",
      "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] dark:to-transparent",
    ].join(" "),
    tile: "bg-amber-200/80 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
  },
};

/**
 * Completion is tracked per recommendation action, not per recommendation.
 */
const getActionKey = (itemId: string, actionId: string) =>
  `${itemId}:${actionId}`;

/**
 * The completion API accepts only 1 or 2 expected actions.
 *
 * The backend parser already enforces this limit, but validate it here
 * as well so invalid data cannot be submitted accidentally.
 */
function getExpectedActionCount(
  actions: SlowItemAction[],
): ExpectedActionCount {
  if (actions.length !== 1 && actions.length !== 2) {
    throw new Error("An insight must contain one or two executable actions.");
  }

  return actions.length;
}

type DiscountItem = {
  productId: string;
  productName: string;
  discountRate: number;
  discountType: "percentage" | "fixed";
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  suggestionId: string;
  actionId: string;
  expectedActionCount: ExpectedActionCount;
};

type SelectedDiscountItem = DiscountItem & {
  discountId: string;
};

type SelectedOffer = {
  item: SlowItemInsight;
  action: SlowItemAction;
};

type SelectedReprice = {
  item: SlowItemInsight;
  action: SlowItemAction;
};

type PendingRepriceCompletion = {
  suggestionId: string;
  actionId: string;
  expectedActionCount: ExpectedActionCount;
  productId: string;
  variantId?: string;
  previousValue: number;
  appliedValue: number;
  isVariant: boolean;
};

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function SlowItemsSection({
  items,
  state,
  onDismiss,
  kind,
  periodId,
  promptVersion,
  products,
  productsLoading,
  isAdmin,
  completeMutation,
  explanation,
  recommendations = [],
  resultType,
}: {
  items: SlowItemInsight[];
  state: AiSectionState<SlowItemInsight>;
  onDismiss: (id: string) => void;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  products: Product[];
  productsLoading: boolean;
  isAdmin: boolean;
  completeMutation: ReturnType<typeof useCompleteInsightAction>;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(`the last ${SECTION_WINDOW_DAYS} days`);

  const { refetch: refetchDiscounts } = useDiscounts();
  const { currency } = useCurrency();
  const queryClient = useQueryClient();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  /* ------------------------------------------------------------------------ */
  /* Completed action tracking                                                */
  /* ------------------------------------------------------------------------ */

  const [completedActionKeys, setCompletedActionKeys] = useState<Set<string>>(
    () => new Set(),
  );

  const isActionCompleted = (item: SlowItemInsight, action: SlowItemAction) => {
    return (
      action.status === "completed" ||
      completedActionKeys.has(getActionKey(item.id, action.actionId))
    );
  };

  const isItemCompleted = (item: SlowItemInsight) => {
    if (item.status === "applied") return true;

    return (
      item.actions.length > 0 &&
      item.actions.every((action) => isActionCompleted(item, action))
    );
  };

  const markActionCompleted = (
    item: SlowItemInsight,
    action: SlowItemAction,
  ) => {
    setCompletedActionKeys((previous) => {
      const next = new Set(previous);
      next.add(getActionKey(item.id, action.actionId));
      return next;
    });
  };

  /* ------------------------------------------------------------------------ */
  /* Common offer modal                                                       */
  /* ------------------------------------------------------------------------ */

  const [selectedOffer, setSelectedOffer] = useState<SelectedOffer | null>(
    null,
  );

  const [pendingOfferIds, setPendingOfferIds] = useState<
    Record<string, string>
  >({});

  const handleOpenOffer = (item: SlowItemInsight, action: SlowItemAction) => {
    if (!isAdmin) {
      toast.error("Only administrators can create offers.");
      return;
    }

    if (action.type !== "offer" || !action.offer) {
      toast.error("The offer recommendation is unavailable.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Recommendation information is unavailable.");
      return;
    }

    if (item.variantId) {
      toast.error(
        "Offer recommendations for individual variants are not supported here.",
      );
      return;
    }

    if (productsLoading) {
      toast("Products are still loading. Please try again.");
      return;
    }

    const product = products.find((entry) => entry.id === item.productId);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    if (isActionCompleted(item, action)) return;

    setSelectedOffer({ item, action });
  };

  const closeOfferDialog = () => {
    setSelectedOffer(null);
  };

  const handleOfferCompleted = async (
    item: SlowItemInsight,
    action: SlowItemAction,
    offerId: string,
  ) => {
    await completeMutation.mutateAsync({
      kind,
      id: periodId,
      section: "slow-items",
      promptVersion,
      suggestionId: item.id,
      actionId: action.actionId,
      actionType: "promotion-created",
      expectedActionCount: getExpectedActionCount(item.actions),
      productId: item.productId,
      offerId,
    });

    markActionCompleted(item, action);

    setPendingOfferIds((previous) => {
      const next = { ...previous };
      delete next[getActionKey(item.id, action.actionId)];
      return next;
    });
  };

  /* ------------------------------------------------------------------------ */
  /* Discount creation and application                                       */
  /* ------------------------------------------------------------------------ */

  const [selectedDiscountItem, setSelectedDiscountItem] =
    useState<SelectedDiscountItem | null>(null);

  const [discountDialogOpen, setDiscountDialogOpen] = useState(false);

  const discountDialogCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (discountDialogCloseTimer.current) {
        clearTimeout(discountDialogCloseTimer.current);
      }
    },
    [],
  );

  const closeDiscountDialog = () => {
    setDiscountDialogOpen(false);

    if (discountDialogCloseTimer.current) {
      clearTimeout(discountDialogCloseTimer.current);
    }

    discountDialogCloseTimer.current = setTimeout(() => {
      setSelectedDiscountItem(null);
      discountDialogCloseTimer.current = null;
    }, 350);
  };

  const [itemForDiscount, setItemForDiscount] = useState<DiscountItem | null>(
    null,
  );

  const getSlowDiscountName = (
    productName: string,
    discountType: "percentage" | "fixed",
    discountRate: number,
  ) => {
    const discountLabel =
      discountType === "percentage"
        ? `${discountRate}%`
        : `Fixed ${discountRate}`;

    return `${productName} - Slow Item Discount (${discountLabel})`;
  };

  const getDiscountConfiguration = (
    action: SlowItemAction,
  ): Pick<DiscountItem, "discountRate" | "discountType"> | null => {
    const recommendation = action.discount;

    if (!recommendation) {
      toast.error(
        "The discount recommendation is missing its discount amount. Please refresh your insights.",
      );
      return null;
    }

    const value = Number(recommendation.value);

    if (!Number.isFinite(value) || value <= 0) {
      toast.error("The recommended discount amount is invalid.");
      return null;
    }

    if (recommendation.type === "percentage") {
      if (value > 100) {
        toast.error("The recommended percentage discount cannot exceed 100%.");
        return null;
      }

      return {
        discountRate: value,
        discountType: "percentage",
      };
    }

    if (recommendation.type === "flat") {
      return {
        discountRate: value,
        discountType: "fixed",
      };
    }

    toast.error("The recommended discount type is not supported.");
    return null;
  };

  const handleDiscountSuggestion = async (
    item: SlowItemInsight,
    action: SlowItemAction,
  ) => {
    if (!isAdmin) {
      toast.error("Only administrators can create discounts.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Recommendation information is unavailable.");
      return;
    }

    if (productsLoading) {
      toast("Products are still loading. Please try again.");
      return;
    }

    if (isActionCompleted(item, action)) return;

    if (item.variantId) {
      toast.error(
        "Discount recommendations for individual variants are not supported here.",
      );
      return;
    }

    const product = products.find((entry) => entry.id === item.productId);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    if (product.variants?.length) {
      toast.error(
        "This product has variants. A product-wide discount cannot be created from this recommendation.",
      );
      return;
    }

    const discountConfiguration = getDiscountConfiguration(action);

    if (!discountConfiguration) return;

    const { discountRate, discountType } = discountConfiguration;

    if (discountType === "fixed") {
      const productPrice = Number(product.price);

      if (!Number.isFinite(productPrice) || productPrice <= 0) {
        toast.error(
          "The product's current selling price could not be verified.",
        );
        return;
      }

      if (discountRate >= productPrice) {
        toast.error(
          "The fixed discount must be lower than the product's selling price.",
        );
        return;
      }
    }

    const discountName = getSlowDiscountName(
      item.name,
      discountType,
      discountRate,
    );

    const { data: discounts, error } = await refetchDiscounts();

    if (error || !discounts) {
      toast.error("Could not verify existing discounts. Please try again.");
      return;
    }

    const existingDiscount = discounts.find(
      (discount) =>
        discount.name.trim().toLowerCase() ===
          discountName.trim().toLowerCase() &&
        discount.type === discountType &&
        Number(discount.rate) === discountRate,
    );

    const discountItem: DiscountItem = {
      productId: item.productId,
      productName: item.name,
      discountRate,
      discountType,
      kind,
      periodId,
      promptVersion,
      suggestionId: item.id,
      actionId: action.actionId,
      expectedActionCount: getExpectedActionCount(item.actions),
    };

    if (existingDiscount) {
      setItemForDiscount(null);

      if (discountDialogCloseTimer.current) {
        clearTimeout(discountDialogCloseTimer.current);
      }

      setSelectedDiscountItem({
        ...discountItem,
        discountId: existingDiscount._id,
      });

      setDiscountDialogOpen(true);
      return;
    }

    setSelectedDiscountItem(null);
    setItemForDiscount(discountItem);
  };

  /* ------------------------------------------------------------------------ */
  /* Repricing                                                                */
  /* ------------------------------------------------------------------------ */

  const [repriceSelection, setRepriceSelection] =
    useState<SelectedReprice | null>(null);

  const [newPrice, setNewPrice] = useState("");
  const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);

  const [pendingRepriceCompletion, setPendingRepriceCompletion] =
    useState<PendingRepriceCompletion | null>(null);

  const getRepriceProduct = (item: SlowItemInsight) => {
    return products.find((product) => product.id === item.productId);
  };

  const getRepriceVariant = (item: SlowItemInsight) => {
    if (!item.variantId) return undefined;

    const product = getRepriceProduct(item);

    return product?.variants?.find((variant) => variant.id === item.variantId);
  };

  const handleOpenReprice = (item: SlowItemInsight, action: SlowItemAction) => {
    if (!isAdmin) {
      toast.error("Only administrators can update product prices.");
      return;
    }

    if (productsLoading) {
      toast("Products are still loading. Please try again.");
      return;
    }

    if (!periodId || !promptVersion) {
      toast.error("Recommendation information is unavailable.");
      return;
    }

    if (isActionCompleted(item, action)) return;

    const product = getRepriceProduct(item);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    if (item.variantId) {
      const variant = getRepriceVariant(item);

      if (!variant) {
        toast.error(
          "The recommended variant could not be found. Please refresh your insights.",
        );
        return;
      }
    } else if (product.variants?.length) {
      toast.error(
        "This product has variants. A specific variant is required for repricing.",
      );
      return;
    }

    setRepriceSelection({ item, action });

    const suggestedPrice = Number(action.suggestedPrice);

    setNewPrice(
      Number.isFinite(suggestedPrice) && suggestedPrice > 0
        ? String(suggestedPrice)
        : "",
    );

    setPendingRepriceCompletion(null);
  };

  const handleApplyReprice = async () => {
    if (!repriceSelection || isUpdatingPrice) return;

    if (!isAdmin) {
      toast.error("Only administrators can update product prices.");
      return;
    }

    const { item, action } = repriceSelection;
    const product = getRepriceProduct(item);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    const isVariant = Boolean(item.variantId);

    if (!isVariant && product.variants?.length) {
      toast.error(
        "This product has variants, but the recommendation does not identify which one to update.",
      );
      return;
    }

    if (isVariant && !getRepriceVariant(item)) {
      toast.error(
        "The recommended variant could not be found. Please refresh your insights.",
      );
      return;
    }

    setIsUpdatingPrice(true);

    let priceWasUpdated = Boolean(pendingRepriceCompletion);

    try {
      let completion = pendingRepriceCompletion;

      if (!completion) {
        const appliedValue = Number(newPrice);

        if (
          !newPrice.trim() ||
          !Number.isFinite(appliedValue) ||
          appliedValue <= 0
        ) {
          throw new Error("Enter a valid selling price.");
        }

        let previousValue: number;
        let costPrice: number;

        if (isVariant && item.variantId) {
          const variantConfig = await fetchProductVariant(product.id);

          const targetVariant = variantConfig.variantItems.find(
            (variant) => variant._id === item.variantId,
          );

          if (!targetVariant) {
            throw new Error(
              "The recommended variant no longer exists. Please refresh your insights.",
            );
          }

          previousValue = Number(targetVariant.price);
          costPrice = Number(targetVariant.costPrice ?? 0);

          if (!Number.isFinite(previousValue)) {
            throw new Error("Could not verify the current variant price.");
          }

          if (!Number.isFinite(costPrice) || costPrice < 0) {
            throw new Error("Could not verify the variant cost price.");
          }

          if (appliedValue === previousValue) {
            throw new Error(
              "The new price must be different from the current variant price.",
            );
          }

          if (appliedValue <= costPrice) {
            throw new Error(
              "Selling price must be higher than the variant cost price.",
            );
          }

          const updatedVariantItems = variantConfig.variantItems.map(
            (variant) =>
              variant._id === item.variantId
                ? {
                    ...variant,
                    price: appliedValue,
                  }
                : variant,
          );

          await updateProductVariant(product.id, {
            options: variantConfig.options,
            variantItems: updatedVariantItems,
          });
        } else {
          previousValue = Number(product.price);
          costPrice = Number(product.costPrice ?? 0);

          if (!Number.isFinite(previousValue)) {
            throw new Error("Could not verify the current product price.");
          }

          if (!Number.isFinite(costPrice) || costPrice < 0) {
            throw new Error("Could not verify the product cost price.");
          }

          if (appliedValue === previousValue) {
            throw new Error(
              "The new price must be different from the current product price.",
            );
          }

          if (appliedValue <= costPrice) {
            throw new Error(
              "Selling price must be higher than the product cost price.",
            );
          }

          await updateProduct(product.id, {
            price: appliedValue,
          });
        }

        priceWasUpdated = true;

        completion = {
          suggestionId: item.id,
          actionId: action.actionId,
          expectedActionCount: getExpectedActionCount(item.actions),
          productId: product.id,
          ...(item.variantId ? { variantId: item.variantId } : {}),
          previousValue,
          appliedValue,
          isVariant,
        };

        setPendingRepriceCompletion(completion);

        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["products-list"],
          }),
          queryClient.invalidateQueries({
            queryKey: ["products"],
          }),
        ]);
      }

      await completeMutation.mutateAsync({
        kind,
        id: periodId,
        section: "slow-items",
        promptVersion,
        suggestionId: completion.suggestionId,
        actionId: completion.actionId,
        actionType: "price-updated",
        expectedActionCount: completion.expectedActionCount,
        productId: completion.productId,
        ...(completion.variantId ? { variantId: completion.variantId } : {}),
        previousValue: completion.previousValue,
        appliedValue: completion.appliedValue,
      });

      markActionCompleted(item, action);

      setPendingRepriceCompletion(null);
      setRepriceSelection(null);
      setNewPrice("");

      toast.success(
        completion.isVariant
          ? "Variant price updated successfully."
          : "Product price updated successfully.",
      );
    } catch (error) {
      console.error("Slow-item repricing failed:", error);

      const message =
        error instanceof Error ? error.message : "Something went wrong.";

      if (priceWasUpdated) {
        toast.error(
          "The price was updated, but recommendation completion failed. Please retry.",
        );
      } else {
        toast.error(message);
      }
    } finally {
      setIsUpdatingPrice(false);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Action presentation                                                      */
  /* ------------------------------------------------------------------------ */

  const getActionLabel = (action: SlowItemAction) => {
    switch (action.type) {
      case "pricing":
        return "Update Price";

      case "discount":
        return "Create & Apply discount";

      case "offer":
        return "Create Offer";

      default:
        return "View Recommendation";
    }
  };

  const getActionIcon = (action: SlowItemAction) => {
    switch (action.type) {
      case "pricing":
        return Tags;

      case "discount":
        return Percent;

      case "offer":
        return Gift;

      default:
        return Lightbulb;
    }
  };

  const handleActionClick = (item: SlowItemInsight, action: SlowItemAction) => {
    if (isActionCompleted(item, action)) return;

    switch (action.type) {
      case "pricing":
        handleOpenReprice(item, action);
        break;

      case "discount":
        void handleDiscountSuggestion(item, action);
        break;

      case "offer":
        handleOpenOffer(item, action);
        break;

      default:
        toast("This recommendation does not have an executable action.");
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <section>
      <SectionHeader
        icon={PackageSearch}
        iconClassName="bg-red-50 text-red-500 dark:text-red-300 dark:bg-red-400/10"
        title="Slow-Moving Items Insights"
        subtitle={`Items selling slowly in ${windowText}, and how to fix them`}
        info={{
          heading: "What counts as slow",
          body: `An item is flagged when its sales in ${windowText} fall well behind the rest of your menu. A new item with little history can appear here simply because it has not had time to sell.`,
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <SectionRefreshButton
                state={state}
                textClassName="text-rose-600 hover:bg-rose-100 border-rose-300 hover:border-rose-400 dark:hover:border-rose-400/60 dark:hover:bg-rose-400/20 dark:border-rose-400/40 dark:text-rose-300"
              />
            )}

            <button
              type="button"
              onClick={() => setIsBodyExpanded((prev) => !prev)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
              title={isBodyExpanded ? "Collapse section" : "Expand section"}
              className="
                inline-flex shrink-0 items-center justify-center
                rounded-lg border border-[#e2e6ed]
                bg-white p-2 text-[#737b89]
                transition-all duration-200
                hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-rose-400/40
                dark:hover:bg-rose-400/10 dark:hover:text-rose-300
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
            <div className="mt-4 overflow-hidden rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-red-50 px-4 pb-3 pt-4 dark:border-rose-400/20 dark:from-rose-400/[0.08] dark:via-[#182338] dark:to-red-400/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Let&rsquo;s improve your inventory insights
                </p>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-rose-200/70 pt-3 dark:border-rose-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 text-[10px] font-bold text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rose-200/70 pt-3 dark:border-rose-400/15">
                <p className="text-[11px] text-rose-700/80 dark:text-rose-300/70">
                  Better sales data leads to clearer inventory decisions
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-semibold text-rose-700 dark:bg-rose-400/10 dark:text-rose-300">
                  <PackageSearch size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`No sales in ${windowText}, so there is nothing to compare.`}
              nothingFlaggedMessage="Every item on your menu is selling steadily. Nothing to fix right now."
              emptyMessage="No slow items flagged right now."
            >
              <CardGrid>
                {items.map((item) => {
                  const isDismissed = item.status === "dismissed";
                  const isApplied = isItemCompleted(item);

                  const completedCount = item.actions.filter((action) =>
                    isActionCompleted(item, action),
                  ).length;

                  return (
                    <article
                      key={item.id}
                      className={`
                        flex h-full flex-col overflow-hidden rounded-2xl
                        border border-gray-200/80 dark:border-white/[0.08]
                        bg-white dark:bg-[#1b2432]
                        ${KIND[item.kind].gradient}
                      `}
                    >
                      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                        {/* Header */}
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[25px] ${KIND[item.kind].tile}`}
                          >
                            {item.icon}
                          </div>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${KIND[item.kind].badge}`}
                              >
                                {KIND[item.kind].label}
                              </span>

                              {isApplied && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                                  <CheckCircle2 size={10} />
                                  Completed
                                </span>
                              )}

                              {!isApplied &&
                                completedCount > 0 &&
                                !isDismissed && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                                    {completedCount}/{item.actions.length}{" "}
                                    actions
                                  </span>
                                )}

                              {isDismissed && (
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                                  Dismissed
                                </span>
                              )}
                            </div>

                            <h3 className="text-[16px] font-bold leading-snug tracking-[-0.35px] text-[#202938] dark:text-[#edf2fa]">
                              {item.name}
                            </h3>

                            {item.variantName && (
                              <p className="mt-1 text-[11px] font-medium text-[#687487] dark:text-[#9ba9bc]">
                                Variant: {item.variantName}
                              </p>
                            )}
                          </div>

                          {!isApplied && !isDismissed && (
                            <button
                              type="button"
                              onClick={() => onDismiss(item.id)}
                              aria-label={`Dismiss ${item.name}`}
                              title="Dismiss suggestion"
                              className="
                                flex h-8 w-8 shrink-0 items-center justify-center
                                rounded-lg text-[#9aa3b1] transition-colors
                                hover:bg-red-50 hover:text-red-500
                                dark:hover:bg-red-400/10 dark:hover:text-red-300
                              "
                            >
                              <X size={16} />
                            </button>
                          )}
                        </div>

                        {/* Performance snapshot */}
                        <div className="overflow-hidden rounded-xl border border-[#e7eaf0] bg-white/55 dark:border-white/[0.07] dark:bg-white/[0.025]">
                          <div className="grid grid-cols-2 divide-x divide-[#e7eaf0] dark:divide-white/[0.08]">
                            <div className="min-w-0 px-3.5 py-3">
                              <div className="mb-2 flex items-center gap-1.5">
                                <TrendingDown
                                  size={12}
                                  className="shrink-0 text-red-500 dark:text-red-300"
                                />
                                <p className="truncate text-[9px] font-bold uppercase tracking-[0.08em] text-[#8994a3] dark:text-[#9ba9bc]">
                                  {item.kind === "drop"
                                    ? "Sales change"
                                    : "Sales status"}
                                </p>
                              </div>

                              <p className="truncate text-[16px] font-extrabold tracking-[-0.4px] text-[#344054] dark:text-[#edf2fa]">
                                {item.signal}
                              </p>
                            </div>

                            <div className="min-w-0 px-3.5 py-3">
                              <div className="mb-2 flex items-center gap-1.5">
                                <Activity
                                  size={12}
                                  className="shrink-0 text-[#8994a3] dark:text-[#9ba9bc]"
                                />
                                <p className="truncate text-[9px] font-bold uppercase tracking-[0.08em] text-[#8994a3] dark:text-[#9ba9bc]">
                                  Sales pace
                                </p>
                              </div>

                              <p className="truncate text-[13px] font-bold text-[#344054] dark:text-[#dce3ed]">
                                {item.context}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Problem */}
                        <div className="rounded-xl border border-red-100 bg-red-50/60 p-3.5 dark:border-red-400/15 dark:bg-red-400/[0.045]">
                          <div className="mb-2 flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-red-100 text-red-600 dark:bg-red-400/10 dark:text-red-300">
                              <PackageSearch size={13} />
                            </div>

                            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-red-700 dark:text-red-300">
                              Needs attention
                            </p>
                          </div>

                          <p className="text-[13px] leading-[1.7] text-[#5f6368] dark:text-[#c0cad8]">
                            {item.description}
                          </p>
                        </div>

                        {/* Recommended solution */}
                        <div className="overflow-hidden rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-white dark:border-emerald-400/20 dark:from-emerald-400/[0.09] dark:via-[#1b2432] dark:to-[#1b2432]">
                          <div className="p-3.5">
                            <div className="mb-2 flex items-center gap-2">
                              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                                <Sparkles size={13} />
                              </div>

                              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-800 dark:text-emerald-300">
                                Recommended solution
                              </p>
                            </div>

                            <p className="text-[13px] font-semibold leading-[1.7] text-[#344054] dark:text-[#dce8e2]">
                              {item.solution}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2">
                              {item.actions
                                .filter(
                                  (action) =>
                                    action.type === "discount" &&
                                    action.discount,
                                )
                                .map((action) => {
                                  const discount = action.discount!;

                                  return (
                                    <div
                                      key={action.actionId}
                                      className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-400/20 dark:bg-emerald-400/10"
                                    >
                                      <Percent
                                        size={14}
                                        className="shrink-0 text-emerald-700 dark:text-emerald-300"
                                      />

                                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                                        Recommended discount:{" "}
                                        {discount.type === "percentage"
                                          ? `${discount.value}% off`
                                          : `${formatCurrencySymbolOnly(
                                              currency.symbol,
                                            )}${discount.value} off`}
                                      </span>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        </div>

                        {/* Supporting tips */}
                        {item.tips.length > 0 && (
                          <div className="rounded-xl border border-[#edf0f4] bg-[#fafbfd]/70 px-3.5 py-3 dark:border-white/[0.07] dark:bg-white/[0.025]">
                            <div className="mb-3 flex items-center gap-2">
                              <Lightbulb
                                size={13}
                                className="shrink-0 text-blue-600 dark:text-blue-300"
                              />

                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8993a3] dark:text-[#9ba9bc]">
                                Supporting tips
                              </span>

                              <div className="h-px flex-1 bg-[#e9edf2] dark:bg-white/[0.08]" />
                            </div>

                            <div className="space-y-2">
                              {item.tips.map((tip, index) => (
                                <div
                                  key={`${index}-${tip}`}
                                  className="flex items-start gap-2.5"
                                >
                                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#a0a9b7] dark:bg-[#718096]" />

                                  <p className="text-[11px] leading-[1.6] text-[#687487] dark:text-[#b0bdcf]">
                                    {tip}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Informational visibility suggestion */}
                        {item.visibilitySuggestion && (
                          <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 dark:border-blue-400/15 dark:bg-blue-400/[0.045]">
                            <div className="mb-2 flex items-center gap-2">
                              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-100 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                                <Lightbulb size={13} />
                              </div>

                              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-blue-800 dark:text-blue-300">
                                Visibility suggestion
                              </p>
                            </div>

                            <p className="text-[12px] leading-[1.7] text-[#526477] dark:text-[#b2bdce]">
                              {item.visibilitySuggestion}
                            </p>
                          </div>
                        )}

                        {/* Independent actions */}
                        <div className="mt-auto space-y-2 border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
                          {isApplied ? (
                            <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                              <CheckCircle2 size={15} aria-hidden />
                              All recommended actions completed
                            </div>
                          ) : isDismissed ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5 text-[12px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                              <CheckCircle2 size={15} aria-hidden />
                              Suggestion dismissed
                            </div>
                          ) : item.actions.length === 0 ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5 text-[12px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                              <Lightbulb size={15} />
                              No executable action available
                            </div>
                          ) : (
                            item.actions.map((action) => {
                              const completed = isActionCompleted(item, action);

                              const actionKey = getActionKey(
                                item.id,
                                action.actionId,
                              );

                              const ActionIcon = getActionIcon(action);

                              const isUnsupportedVariantDiscount =
                                action.type === "discount" &&
                                Boolean(item.variantId);

                              return (
                                <div
                                  key={action.actionId}
                                  className="space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#8993a3] dark:text-[#9ba9bc]">
                                      {action.actionId === "primary"
                                        ? "Primary action"
                                        : "Secondary action"}
                                    </span>

                                    {completed && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 size={11} />
                                        Completed
                                      </span>
                                    )}
                                  </div>

                                  {completed ? (
                                    <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                                      <CheckCircle2 size={14} />
                                      {getActionLabel(action)} completed
                                    </div>
                                  ) : isUnsupportedVariantDiscount ? (
                                    <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] font-semibold text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
                                      <TriangleAlert size={14} />
                                      Variant discounts are not supported here
                                    </div>
                                  ) : (
                                    <CardAction
                                      icon={ActionIcon}
                                      onClick={() =>
                                        handleActionClick(item, action)
                                      }
                                    >
                                      {getActionLabel(action)}
                                    </CardAction>
                                  )}

                                  {action.type === "pricing" &&
                                    action.suggestedPrice != null && (
                                      <p className="text-center text-[11px] text-[#8993a3] dark:text-[#9ba9bc]">
                                        Suggested price:{" "}
                                        {formatCurrencySymbolOnly(
                                          currency.symbol,
                                        )}
                                        {action.suggestedPrice}
                                      </p>
                                    )}

                                  {action.type === "offer" &&
                                    pendingOfferIds[actionKey] && (
                                      <p className="text-center text-[11px] text-amber-700 dark:text-amber-300">
                                        An offer has already been created.
                                        Finish saving this recommendation.
                                      </p>
                                    )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Repricing modal                                                     */}
      {/* ------------------------------------------------------------------ */}

      {repriceSelection &&
        (() => {
          const { item, action } = repriceSelection;

          const product = getRepriceProduct(item);
          const variant = getRepriceVariant(item);

          const currentPrice = item.variantId ? variant?.price : product?.price;

          const suggestedPrice = Number(action.suggestedPrice);

          return (
            <PriceChangingModal
              open={!!repriceSelection}
              productName={product?.name ?? item.name}
              variantName={
                item.variantId
                  ? variant?.optionValues.join(" · ") ||
                    item.variantName ||
                    "Selected variant"
                  : null
              }
              currentPrice={Number(currentPrice ?? 0)}
              suggestedPrice={
                Number.isFinite(suggestedPrice) && suggestedPrice > 0
                  ? suggestedPrice
                  : 0
              }
              value={newPrice}
              onChange={setNewPrice}
              onApply={handleApplyReprice}
              onClose={() => {
                if (!isUpdatingPrice) {
                  setRepriceSelection(null);
                  setPendingRepriceCompletion(null);
                  setNewPrice("");
                }
              }}
              isLoading={isUpdatingPrice}
              pendingCompletion={Boolean(pendingRepriceCompletion)}
            />
          );
        })()}

      {/* ------------------------------------------------------------------ */}
      {/* Common offer creation modal                                         */}
      {/* ------------------------------------------------------------------ */}

      {selectedOffer && (
        <CreateInsightOfferDialog
          key={`${selectedOffer.item.id}-${selectedOffer.action.actionId}`}
          open={true}
          onClose={closeOfferDialog}
          itemName={selectedOffer.item.name}
          productId={selectedOffer.item.productId}
          variantId={null}
          offer={selectedOffer.action.offer!}
          pendingOfferId={
            pendingOfferIds[
              getActionKey(selectedOffer.item.id, selectedOffer.action.actionId)
            ] ?? null
          }
          onOfferCreated={(offerId) => {
            const key = getActionKey(
              selectedOffer.item.id,
              selectedOffer.action.actionId,
            );

            setPendingOfferIds((previous) => ({
              ...previous,
              [key]: offerId,
            }));
          }}
          onCompleted={async (offerId) => {
            await handleOfferCompleted(
              selectedOffer.item,
              selectedOffer.action,
              offerId,
            );
          }}
        />
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Discount creation dialog                                            */}
      {/* ------------------------------------------------------------------ */}

      {itemForDiscount && (
        <CreateDiscountDialog
          key={`${itemForDiscount.suggestionId}-${itemForDiscount.actionId}`}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setItemForDiscount(null);
            }
          }}
          initialName={getSlowDiscountName(
            itemForDiscount.productName,
            itemForDiscount.discountType,
            itemForDiscount.discountRate,
          )}
          initialRate={itemForDiscount.discountRate}
          initialType={itemForDiscount.discountType}
          onCreated={(discountId) => {
            if (discountDialogCloseTimer.current) {
              clearTimeout(discountDialogCloseTimer.current);
            }

            setSelectedDiscountItem({
              ...itemForDiscount,
              discountId,
            });

            setDiscountDialogOpen(true);
            setItemForDiscount(null);
          }}
        />
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Existing discount application dialog                               */}
      {/* ------------------------------------------------------------------ */}

      {selectedDiscountItem && (
        <ApplySlowItemDiscountDialog
          open={discountDialogOpen}
          onClose={closeDiscountDialog}
          productId={selectedDiscountItem.productId}
          productName={selectedDiscountItem.productName}
          discountId={selectedDiscountItem.discountId}
          onSaveCompletion={async () => {
            await completeMutation.mutateAsync({
              kind: selectedDiscountItem.kind,
              id: selectedDiscountItem.periodId,
              section: "slow-items",
              promptVersion: selectedDiscountItem.promptVersion,
              suggestionId: selectedDiscountItem.suggestionId,
              actionId: selectedDiscountItem.actionId,
              actionType: "discount-created",
              expectedActionCount: selectedDiscountItem.expectedActionCount,
              productId: selectedDiscountItem.productId,
              discountId: selectedDiscountItem.discountId,
            });
          }}
          onApplied={() => {
            setCompletedActionKeys((previous) => {
              const next = new Set(previous);

              next.add(
                getActionKey(
                  selectedDiscountItem.suggestionId,
                  selectedDiscountItem.actionId,
                ),
              );

              return next;
            });
          }}
        />
      )}
    </section>
  );
}
