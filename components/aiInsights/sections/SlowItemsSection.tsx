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
  Gift,
  Percent,
  Tags,
  Pencil,
  Check,
  Loader2,
  TriangleAlert,
} from "lucide-react";

import type { PeriodKind } from "@/services/apiPeriodInsights.client";
import type { AiSectionState } from "@/hooks/useAiSection";
import { useCompleteSlowItemAction } from "@/hooks/usePeriodInsights";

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
  SlowItemMove,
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
import CreateSlowItemOfferDialog from "../CreateSlowItemOfferDialog";
import ApplySlowItemDiscountDialog from "../ApplySlowItemDiscountDialog";
import { useDiscounts } from "@/hooks/useDiscounts";
import toast from "react-hot-toast";

/** Each kind of slow item: its label and the card's accent. */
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

/** Where each recommended action is carried out. */
const MOVE_HREF: Record<
  Exclude<SlowItemMove, "discount" | "freebie">,
  string
> = {
  reprice: "/records/products",
  rework: "/records/products",
  remove: "/records/products",
};

type DiscountItem = {
  productId: string;
  productName: string;
  discountRate: number | null;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  suggestionId: string;
};

type PendingRepriceCompletion = {
  suggestionId: string;
  productId: string;
  previousValue: number;
  appliedValue: number;
  isVariant: boolean;
};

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
  completeMutation: ReturnType<typeof useCompleteSlowItemAction>;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(`the last ${SECTION_WINDOW_DAYS} days`);

  const { refetch: refetchDiscounts } = useDiscounts();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  // Existing discount flow.
  const [selectedDiscountItem, setSelectedDiscountItem] = useState<
    (DiscountItem & { discountId: string }) | null
  >(null);
  const [discountDialogOpen, setDiscountDialogOpen] = useState(false);
  const discountDialogCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (discountDialogCloseTimer.current)
        clearTimeout(discountDialogCloseTimer.current);
    },
    [],
  );

  const closeDiscountDialog = () => {
    setDiscountDialogOpen(false);
    if (discountDialogCloseTimer.current)
      clearTimeout(discountDialogCloseTimer.current);
    discountDialogCloseTimer.current = setTimeout(() => {
      setSelectedDiscountItem(null);
      discountDialogCloseTimer.current = null;
    }, 350);
  };

  const [itemForDiscount, setItemForDiscount] = useState<DiscountItem | null>(
    null,
  );

  // Freebie offer modal.
  const [freebieItem, setFreebieItem] = useState<SlowItemInsight | null>(null);

  const [isFreebieDialogOpen, setIsFreebieDialogOpen] = useState(false);
  const freebieDialogCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (freebieDialogCloseTimer.current)
        clearTimeout(freebieDialogCloseTimer.current);
    },
    [],
  );

  const closeFreebieDialog = () => {
    setIsFreebieDialogOpen(false);
    if (freebieDialogCloseTimer.current)
      clearTimeout(freebieDialogCloseTimer.current);
    freebieDialogCloseTimer.current = setTimeout(() => {
      setFreebieItem(null);
      freebieDialogCloseTimer.current = null;
    }, 350);
  };

  // Retain created offer IDs so completion can be retried without
  // creating another offer.
  const [pendingFreebieOffers, setPendingFreebieOffers] = useState<
    Record<string, string>
  >({});

  // Track successful completions immediately in the UI.
  const [completedFreebieIds, setCompletedFreebieIds] = useState<Set<string>>(
    () => new Set(),
  );

  // Track successfully applied discounts immediately in the UI.
  const [completedDiscountIds, setCompletedDiscountIds] = useState<Set<string>>(
    () => new Set(),
  );

  const queryClient = useQueryClient();

  // Reprice modal.
  const [repriceItem, setRepriceItem] = useState<SlowItemInsight | null>(null);
  const [newPrice, setNewPrice] = useState("");
  const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);

  // Preserve successful price updates when recommendation completion fails.
  // Retrying only completes the recommendation; it never updates the price again.
  const [pendingRepriceCompletion, setPendingRepriceCompletion] =
    useState<PendingRepriceCompletion | null>(null);

  const [completedRepriceIds, setCompletedRepriceIds] = useState<Set<string>>(
    () => new Set(),
  );

  const handleFreebieSuggestion = (item: SlowItemInsight) => {
    if (freebieDialogCloseTimer.current)
      clearTimeout(freebieDialogCloseTimer.current);
    setFreebieItem(item);
    setIsFreebieDialogOpen(true);
  };

  const getRepriceProduct = (item: SlowItemInsight) => {
    return products.find((product) => product.id === item.productId);
  };

  /** Finds the exact variant referenced by the AI recommendation. */
  const getRepriceVariant = (item: SlowItemInsight) => {
    if (!item.variantId) return undefined;

    const product = getRepriceProduct(item);

    return product?.variants?.find((variant) => variant.id === item.variantId);
  };

  const handleOpenReprice = (item: SlowItemInsight) => {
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
      // Never update the parent product price when the product has variants.
      if (item.move === "reprice") {
        toast.error(
          "This recommendation does not identify a specific variant. Please refresh your insights.",
        );
      } else {
        toast.error(
          "This product has variants. A specific variant is required for repricing.",
        );
      }

      return;
    }

    setRepriceItem(item);

    // Pre-fill the AI-suggested price when it is valid.
    const suggestedPrice = Number(item.suggestedPrice);

    setNewPrice(
      Number.isFinite(suggestedPrice) && suggestedPrice > 0
        ? String(suggestedPrice)
        : "",
    );

    setPendingRepriceCompletion(null);
  };

  const handleApplyReprice = async () => {
    if (!repriceItem || isUpdatingPrice) return;

    if (!isAdmin) {
      toast.error("Only administrators can update product prices.");
      return;
    }

    const product = getRepriceProduct(repriceItem);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    const isVariant = Boolean(repriceItem.variantId);

    // A product with variants must always have a specific variant ID.
    if (!isVariant && product.variants?.length) {
      toast.error(
        "This product has variants, but the recommendation does not identify which one to update.",
      );
      return;
    }

    if (isVariant && !getRepriceVariant(repriceItem)) {
      toast.error(
        "The recommended variant could not be found. Please refresh your insights.",
      );
      return;
    }

    setIsUpdatingPrice(true);

    // A local flag is important here: React state updates are asynchronous.
    // This ensures errors after a successful price update are handled as
    // completion failures, even before React has rendered the pending state.
    let priceWasUpdated = Boolean(pendingRepriceCompletion);

    try {
      let completion = pendingRepriceCompletion;

      // Only validate and update the price when this is not a completion retry.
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

        if (isVariant && repriceItem.variantId) {
          // Fetch the latest variant configuration before updating.
          const variantConfig = await fetchProductVariant(product.id);

          const targetVariant = variantConfig.variantItems.find(
            (variant) => variant._id === repriceItem.variantId,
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

          // Preserve every existing variant property and change only
          // the selected variant's selling price.
          const updatedVariantItems = variantConfig.variantItems.map(
            (variant) =>
              variant._id === repriceItem.variantId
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

        // The price update has succeeded. Save completion data immediately,
        // before invalidation or the completion API call can fail.
        priceWasUpdated = true;

        completion = {
          suggestionId: repriceItem.id,
          productId: product.id,
          previousValue,
          appliedValue,
          isVariant,
        };

        setPendingRepriceCompletion(completion);

        // Refresh product data after preserving the pending completion.
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["products-list"],
          }),
          queryClient.invalidateQueries({
            queryKey: ["products"],
          }),
        ]);
      }

      // Keep the existing backend completion contract unchanged.
      await completeMutation.mutateAsync({
        kind,
        id: periodId,
        promptVersion,
        suggestionId: completion.suggestionId,
        actionType: "price-updated",
        productId: completion.productId,
        previousValue: completion.previousValue,
        appliedValue: completion.appliedValue,
      });

      setCompletedRepriceIds((previous) => {
        const next = new Set(previous);
        next.add(repriceItem.id);
        return next;
      });

      setPendingRepriceCompletion(null);
      setRepriceItem(null);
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

  /** Extracts a valid percentage from text such as "Offer 15% off". */
  const extractDiscountRate = (action: string): number | null => {
    const match = action.match(/(\d+(?:\.\d+)?)\s*%\s*off/i);

    if (!match) return null;

    const rate = Number(match[1]);

    return rate > 0 && rate <= 100 ? rate : null;
  };

  const handleDiscountSuggestion = async (item: SlowItemInsight) => {
    if (!periodId || !promptVersion) {
      return;
    }

    // Variant discounts are not supported by this product-wide flow.
    if (item.variantId) {
      toast.error(
        "Discount recommendations for individual variants are not supported here.",
      );
      return;
    }

    const discountName = `${item.name} - Slow Item Discount`;

    // Fetch the latest discounts before checking for duplicates.
    const { data: discounts, error } = await refetchDiscounts();

    // Don't create a duplicate if we couldn't verify existing discounts.
    if (error || !discounts) {
      return;
    }

    const existingDiscount = discounts.find(
      (discount) =>
        discount.name.trim().toLowerCase() ===
        discountName.trim().toLowerCase(),
    );

    // console.log("Existing Discount Name:", discountName);
    // console.log("Existing Discount id:", existingDiscount);

    if (existingDiscount) {
      // Reuse the existing discount directly.
      setItemForDiscount(null);
      if (discountDialogCloseTimer.current)
        clearTimeout(discountDialogCloseTimer.current);

      setSelectedDiscountItem({
        productId: item.productId,
        productName: item.name,
        discountRate: extractDiscountRate(item.action),
        discountId: existingDiscount._id,
        kind,
        periodId,
        promptVersion,
        suggestionId: item.id,
      });
      setDiscountDialogOpen(true);

      return;
    }

    // No existing discount: open the creation dialog.
    setSelectedDiscountItem(null);

    setItemForDiscount({
      productId: item.productId,
      productName: item.name,
      discountRate: extractDiscountRate(item.action),
      kind,
      periodId,
      promptVersion,
      suggestionId: item.id,
    });
  };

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
                  const move = item.move;
                  const isDismissed = item.status === "dismissed";

                  const isApplied =
                    item.status === "applied" ||
                    completedFreebieIds.has(item.id) ||
                    completedDiscountIds.has(item.id) ||
                    completedRepriceIds.has(item.id);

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
                            {/* Sales signal */}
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

                            {/* Sales pace */}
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
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                                  <Sparkles size={13} />
                                </div>

                                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-800 dark:text-emerald-300">
                                  Recommended solution
                                </p>
                              </div>
                            </div>

                            <p className="text-[13px] font-semibold leading-[1.7] text-[#344054] dark:text-[#dce8e2]">
                              {item.solution}
                            </p>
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

                        {/* Action */}
                        <div className="mt-auto border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
                          {isApplied ? (
                            <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                              <CheckCircle2 size={15} aria-hidden />
                              {item.actionType === "discount-applied" ||
                              completedDiscountIds.has(item.id)
                                ? "Discount applied"
                                : item.actionType === "freebie-created" ||
                                    completedFreebieIds.has(item.id)
                                  ? "Free-item offer created"
                                  : "Action completed"}
                            </div>
                          ) : isDismissed ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5 text-[12px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                              <CheckCircle2 size={15} aria-hidden />
                              Suggestion dismissed
                            </div>
                          ) : move === "freebie" ? (
                            <CardAction
                              icon={Gift}
                              onClick={() => handleFreebieSuggestion(item)}
                            >
                              {pendingFreebieOffers[item.id]
                                ? "Finish offer setup"
                                : item.action}
                            </CardAction>
                          ) : move === "discount" && item.variantId ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] font-semibold text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
                              <TriangleAlert size={14} />
                              Variant discounts are not supported here
                            </div>
                          ) : move === "discount" ? (
                            <CardAction
                              icon={Percent}
                              onClick={() => handleDiscountSuggestion(item)}
                            >
                              {item.action}
                            </CardAction>
                          ) : move === "reprice" ? (
                            <CardAction
                              icon={Tags}
                              onClick={() => handleOpenReprice(item)}
                            >
                              {item.action}
                            </CardAction>
                          ) : (
                            <CardAction icon={Lightbulb} href={MOVE_HREF[move]}>
                              {item.action}
                            </CardAction>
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

      {/* Slow-item reprice modal. */}
      {repriceItem && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[3px]"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isUpdatingPrice) {
              setRepriceItem(null);
              setPendingRepriceCompletion(null);
              setNewPrice("");
            }
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e5e9f0] bg-white shadow-2xl dark:border-white/10 dark:bg-[#182338]">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#edf0f4] px-5 py-4 dark:border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
                  <Pencil size={17} />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#202938] dark:text-[#edf2fa]">
                    Update selling price
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#8993a3] dark:text-[#9ba9bc]">
                    Change the price of this slow-moving item.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!isUpdatingPrice) {
                    setRepriceItem(null);
                    setPendingRepriceCompletion(null);
                    setNewPrice("");
                  }
                }}
                disabled={isUpdatingPrice}
                aria-label="Close modal"
                className="rounded-lg p-2 text-[#8993a3] transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X size={17} />
              </button>
            </div>

            {/* Content */}
            <div className="space-y-4 p-5">
              {/* Product and optional variant details */}
              {(() => {
                const product = getRepriceProduct(repriceItem);
                const variant = getRepriceVariant(repriceItem);

                return (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8993a3]">
                      Product
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#344054] dark:text-[#edf2fa]">
                      {product?.name ?? repriceItem.name}
                    </p>

                    {repriceItem.variantId && (
                      <div className="mt-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#8993a3]">
                          Variant
                        </p>

                        <p className="mt-1 text-sm font-semibold text-[#244074] dark:text-blue-300">
                          {variant?.optionValues.join(" · ") ||
                            repriceItem.variantName ||
                            "Selected variant"}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Current and cost prices */}
              {(() => {
                const product = getRepriceProduct(repriceItem);
                const variant = getRepriceVariant(repriceItem);

                const currentPrice = repriceItem.variantId
                  ? variant?.price
                  : product?.price;

                // Do not fall back to the parent product's cost price
                // when repricing a specific variant.
                const costPrice = repriceItem.variantId
                  ? variant?.costPrice
                  : product?.costPrice;

                return (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#e7eaf0] bg-[#fafbfd] p-3 dark:border-white/[0.08] dark:bg-white/[0.025]">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8993a3]">
                        Current price
                      </p>

                      <p className="mt-1 text-base font-bold text-[#344054] dark:text-[#edf2fa]">
                        {currentPrice ?? "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#e7eaf0] bg-[#fafbfd] p-3 dark:border-white/[0.08] dark:bg-white/[0.025]">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8993a3]">
                        Cost price
                      </p>

                      <p className="mt-1 text-base font-bold text-[#344054] dark:text-[#edf2fa]">
                        {costPrice ?? "—"}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Suggested price */}
              {Number(repriceItem.suggestedPrice) > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3 dark:border-emerald-400/20 dark:bg-emerald-400/[0.07]">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      AI suggested price
                    </p>
                    <p className="mt-1 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                      {repriceItem.suggestedPrice}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setNewPrice(String(repriceItem.suggestedPrice))
                    }
                    disabled={isUpdatingPrice || !!pendingRepriceCompletion}
                    className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-400/20 dark:bg-white/5 dark:text-emerald-300 dark:hover:bg-emerald-400/10"
                  >
                    Use suggestion
                  </button>
                </div>
              )}

              {/* New selling price */}
              <div>
                <label
                  htmlFor="slow-item-new-price"
                  className="mb-2 block text-xs font-semibold text-[#526477] dark:text-[#b2bdce]"
                >
                  New selling price
                </label>

                <input
                  id="slow-item-new-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={newPrice}
                  onChange={(event) => setNewPrice(event.target.value)}
                  disabled={isUpdatingPrice || !!pendingRepriceCompletion}
                  placeholder="Enter new selling price"
                  autoFocus
                  className="w-full rounded-xl border border-[#dfe4ec] bg-white px-3.5 py-3 text-sm font-semibold text-[#202938] outline-none transition placeholder:font-normal placeholder:text-[#aab2bf] focus:border-[#244074] focus:ring-2 focus:ring-[#244074]/10 disabled:opacity-60 dark:border-white/10 dark:bg-[#111b2c] dark:text-white dark:placeholder:text-[#64748b]"
                />
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 dark:border-blue-400/15 dark:bg-blue-400/[0.06]">
                <div className="flex items-start gap-2.5">
                  <Lightbulb
                    size={15}
                    className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-300"
                  />

                  <p className="text-[11px] leading-relaxed text-blue-800 dark:text-blue-200">
                    Make sure the new selling price is higher than the{" "}
                    {repriceItem.variantId ? "variant's" : "product's"} cost
                    price. The updated price will be reflected in your product
                    catalog.
                  </p>
                </div>
              </div>

              {/* Completion retry notice */}
              {pendingRepriceCompletion && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-400/20 dark:bg-amber-400/10">
                  <TriangleAlert
                    size={16}
                    className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300"
                  />

                  <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                    The{" "}
                    {pendingRepriceCompletion.isVariant ? "variant" : "product"}{" "}
                    price has already been updated. Retrying will only save the
                    recommendation completion.
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 border-t border-[#edf0f4] px-5 py-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  if (!isUpdatingPrice) {
                    setRepriceItem(null);
                    setPendingRepriceCompletion(null);
                    setNewPrice("");
                  }
                }}
                disabled={isUpdatingPrice}
                className="rounded-xl border border-[#e1e5ec] px-4 py-2.5 text-xs font-semibold text-[#526477] transition hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-[#b2bdce] dark:hover:bg-white/5"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleApplyReprice}
                disabled={isUpdatingPrice}
                className="inline-flex items-center gap-2 rounded-xl bg-[#244074] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1b315b] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUpdatingPrice ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    {pendingRepriceCompletion ? "Saving..." : "Updating..."}
                  </>
                ) : pendingRepriceCompletion ? (
                  <>
                    <Check size={14} />
                    Retry completion
                  </>
                ) : (
                  <>
                    <Check size={14} />
                    Apply new price
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline free-item offer creation. */}
      {freebieItem && (
        <CreateSlowItemOfferDialog
          key={freebieItem.id}
          open={isFreebieDialogOpen}
          onClose={closeFreebieDialog}
          item={freebieItem}
          kind={kind}
          periodId={periodId}
          promptVersion={promptVersion}
          pendingOfferId={pendingFreebieOffers[freebieItem.id] ?? null}
          onOfferCreated={(offerId) => {
            setPendingFreebieOffers((previous) => ({
              ...previous,
              [freebieItem.id]: offerId,
            }));
          }}
          onCompleted={() => {
            setCompletedFreebieIds((previous) => {
              const next = new Set(previous);
              next.add(freebieItem.id);
              return next;
            });

            setPendingFreebieOffers((previous) => {
              const next = { ...previous };
              delete next[freebieItem.id];
              return next;
            });

            closeFreebieDialog();
          }}
        />
      )}

      {/* Existing discount creation dialog. */}
      {itemForDiscount && (
        <CreateDiscountDialog
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setItemForDiscount(null);
          }}
          initialName={`${itemForDiscount.productName} - Slow Item Discount`}
          initialRate={itemForDiscount.discountRate ?? 0}
          initialType="percentage"
          onCreated={(discountId) => {
            console.log("ID received from CreateDiscountDialog:", discountId);

            if (discountDialogCloseTimer.current)
              clearTimeout(discountDialogCloseTimer.current);
            setSelectedDiscountItem({
              ...itemForDiscount,
              discountId,
            });
            setDiscountDialogOpen(true);

            setItemForDiscount(null);
          }}
        />
      )}

      {/* Existing discount application dialog. */}
      {selectedDiscountItem && (
        <ApplySlowItemDiscountDialog
          open={discountDialogOpen}
          onClose={closeDiscountDialog}
          onApplied={() => {
            setCompletedDiscountIds((previous) => {
              const next = new Set(previous);
              next.add(selectedDiscountItem.suggestionId);
              return next;
            });
          }}
          productId={selectedDiscountItem.productId}
          productName={selectedDiscountItem.productName}
          discountId={selectedDiscountItem.discountId}
          kind={selectedDiscountItem.kind}
          periodId={selectedDiscountItem.periodId}
          promptVersion={selectedDiscountItem.promptVersion}
          suggestionId={selectedDiscountItem.suggestionId}
        />
      )}
    </section>
  );
}
