"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
  CalendarClock,
  CircleDollarSign,
  AlertCircle,
  Eye,
  Tags,
  Percent,
  Layers,
  Gift,
  PackageX,
  CheckCircle2,
  Lightbulb,
  WandSparkles,
} from "lucide-react";

import toast from "react-hot-toast";

import type { PeriodKind } from "@/services/apiPeriodInsights.client";
import type { Product } from "@/lib/types/product";

import type { AiSectionState } from "@/hooks/useAiSection";
import { useCompleteInsightAction } from "@/hooks/usePeriodInsights";
import { useDiscounts } from "@/hooks/useDiscounts";

import {
  fetchProductVariant,
  updateProduct,
  updateProductVariant,
} from "@/services/product/apiProduct.client";

import type {
  NoSalesItemInsight,
  NoSalesAction,
} from "@/lib/ai-insights/sections/noSalesItems";

import {
  AiSectionBody,
  CardGrid,
  CardAction,
  SectionHeader,
  SectionRefreshButton,
  useMoney,
} from "../parts";

import { CreateDiscountDialog } from "@/components/invoice/CreateDiscount";
import ApplySlowItemDiscountDialog from "../ApplySlowItemDiscountDialog";
import CreateInsightOfferDialog from "../CreateInsightOfferDialog";
import PriceChangingModal from "../PriceChangingModal";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type ExpectedActionCount = 1 | 2;

type DiscountType = "percentage" | "fixed";

type NoSalesActionId = "primary" | "secondary";

type DiscountItem = {
  productId: string;
  productName: string;
  discountRate: number;
  discountType: DiscountType;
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
  item: NoSalesItemInsight;
  action: NoSalesAction;
};

type SelectedPricing = {
  item: NoSalesItemInsight;
  action: NoSalesAction;
};

type PendingPricingCompletion = {
  suggestionId: string;
  actionId: NoSalesActionId;
  expectedActionCount: ExpectedActionCount;
  productId: string;
  variantId?: string;
  previousValue: number;
  appliedValue: number;
  isVariant: boolean;
};

type NoSalesItemsSectionProps = {
  items: NoSalesItemInsight[];
  state: AiSectionState<NoSalesItemInsight>;
  onDismiss: (id: string) => void;

  kind: PeriodKind;
  periodId: string;
  promptVersion: string;

  products: Product[];
  productsLoading: boolean;
  isAdmin: boolean;

  completeMutation: ReturnType<typeof useCompleteInsightAction>;

  resultType?: "insight" | "empty_state_guidance";
  explanation?: string | null;
  recommendations?: string[];
};

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const ACTION_CONFIG = {
  pricing: {
    label: "Pricing",
    reviewLabel: "Reprice the Product",
    icon: Tags,
    className:
      "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300",
  },
  discount: {
    label: "Discount",
    reviewLabel: "Create & Apply Discount",
    icon: Percent,
    className:
      "bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300",
  },
  offer: {
    label: "Offer",
    reviewLabel: "Create Recommended Offer",
    icon: Gift,
    className:
      "bg-purple-50 text-purple-700 dark:bg-purple-400/10 dark:text-purple-300",
  },
} satisfies Record<
  NoSalesAction["type"],
  {
    label: string;
    reviewLabel: string;
    icon: typeof Eye;
    className: string;
  }
>;

const getActionKey = (itemId: string, actionId: string) =>
  `${itemId}:${actionId}`;

function getExpectedActionCount(actions: NoSalesAction[]): ExpectedActionCount {
  if (actions.length !== 1 && actions.length !== 2) {
    throw new Error("An insight must contain one or two executable actions.");
  }

  return actions.length;
}

/* -------------------------------------------------------------------------- */
/* Presentation helpers                                                       */
/* -------------------------------------------------------------------------- */

function formatOfferValue(
  action: NoSalesAction,
  money: (amount: number) => string,
): string {
  const offer = action.offer;

  if (!offer) return "";

  switch (offer.type) {
    case "percentage":
      return `${offer.value}% discount`;

    case "flat_amount":
      return `${money(Number(offer.value))} discount`;

    case "bundle":
      return `Bundle with ${offer.productIds.length} selected ${
        offer.productIds.length === 1 ? "product" : "products"
      }`;

    case "buy_one_get_one":
      return `Buy ${offer.buyQuantity}, get ${offer.getQuantity}`;

    default:
      return "";
  }
}

function formatDiscountValue(
  action: NoSalesAction,
  money: (amount: number) => string,
): string {
  const discount = action.discount;

  if (!discount) return "";

  if (discount.type === "percentage") {
    return `${discount.value}% discount`;
  }

  return `${money(Number(discount.value))} discount`;
}

function OfferTypeIcon({
  type,
}: {
  type: NonNullable<NoSalesAction["offer"]>["type"];
}) {
  if (type === "percentage" || type === "flat_amount") {
    return (
      <Percent size={15} className="text-purple-600 dark:text-purple-300" />
    );
  }

  if (type === "bundle") {
    return (
      <Layers size={15} className="text-purple-600 dark:text-purple-300" />
    );
  }

  return <Gift size={15} className="text-purple-600 dark:text-purple-300" />;
}

function getCompletedActionMessage(action: NoSalesAction): string {
  switch (action.type) {
    case "pricing":
      return "Product price updated successfully.";

    case "discount":
      return "Discount created and applied successfully.";

    case "offer":
      return "Offer created successfully.";

    default:
      return "Action completed successfully.";
  }
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function NoSalesItemsSection({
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
  resultType,
  explanation,
  recommendations = [],
}: NoSalesItemsSectionProps) {
  const money = useMoney();

  const { refetch: refetchDiscounts } = useDiscounts();

  const queryClient = useQueryClient();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);

  /* ------------------------------------------------------------------------ */
  /* Completed action tracking                                                */
  /* ------------------------------------------------------------------------ */

  const [completedActionKeys, setCompletedActionKeys] = useState<Set<string>>(
    () => new Set(),
  );

  const isActionCompleted = (
    item: NoSalesItemInsight,
    action: NoSalesAction,
  ) => {
    return (
      action.status === "completed" ||
      completedActionKeys.has(getActionKey(item.id, action.actionId))
    );
  };

  const markActionCompleted = (
    item: NoSalesItemInsight,
    action: NoSalesAction,
  ) => {
    setCompletedActionKeys((previous) => {
      const next = new Set(previous);
      next.add(getActionKey(item.id, action.actionId));
      return next;
    });
  };

  /* ------------------------------------------------------------------------ */
  /* Common validation                                                        */
  /* ------------------------------------------------------------------------ */

  const validateActionContext = (): boolean => {
    if (!isAdmin) {
      toast.error("Only administrators can perform this action.");
      return false;
    }

    if (!periodId || !promptVersion) {
      toast.error("Recommendation information is unavailable.");
      return false;
    }

    if (productsLoading) {
      toast("Products are still loading. Please try again.");
      return false;
    }

    return true;
  };

  const getProduct = (item: NoSalesItemInsight) => {
    return products.find((product) => product.id === item.productId);
  };

  /* ------------------------------------------------------------------------ */
  /* Offer creation                                                           */
  /* ------------------------------------------------------------------------ */

  const [selectedOffer, setSelectedOffer] = useState<SelectedOffer | null>(
    null,
  );

  const [pendingOfferIds, setPendingOfferIds] = useState<
    Record<string, string>
  >({});

  const handleOpenOffer = (item: NoSalesItemInsight, action: NoSalesAction) => {
    if (!validateActionContext()) return;

    if (action.type !== "offer" || !action.offer) {
      toast.error("The offer recommendation is unavailable.");
      return;
    }

    if (isActionCompleted(item, action)) return;

    const product = getProduct(item);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    if (item.variantId) {
      toast.error(
        "Offer recommendations for individual variants are not supported here.",
      );
      return;
    }

    setSelectedOffer({ item, action });
  };

  const closeOfferDialog = () => {
    setSelectedOffer(null);
  };

  const handleOfferCompleted = async (offerId: string) => {
    if (!selectedOffer) return;

    const { item, action } = selectedOffer;
    const key = getActionKey(item.id, action.actionId);

    try {
      await completeMutation.mutateAsync({
        kind,
        id: periodId,
        section: "no-sales-items",
        promptVersion,
        suggestionId: item.id,
        actionId: action.actionId,
        actionType: "promotion-created",
        expectedActionCount: getExpectedActionCount(item.actions),
        productId: item.productId,
        ...(item.variantId ? { variantId: item.variantId } : {}),
        offerId,
      });

      markActionCompleted(item, action);

      setPendingOfferIds((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });

      setSelectedOffer(null);

      toast.success("Offer created successfully.");
    } catch (error) {
      console.error("No-sales offer completion failed:", error);

      toast.error(
        "The offer was created, but completion tracking failed. Please retry.",
      );

      throw error;
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Discount creation and application                                       */
  /* ------------------------------------------------------------------------ */

  const [itemForDiscount, setItemForDiscount] = useState<DiscountItem | null>(
    null,
  );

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

  const getNoSalesDiscountName = (
    productName: string,
    discountType: DiscountType,
    discountRate: number,
  ) => {
    const discountLabel =
      discountType === "percentage"
        ? `${discountRate}%`
        : `Fixed ${discountRate}`;

    return `${productName} - No Sales Item Discount (${discountLabel})`;
  };

  const getDiscountConfiguration = (
    action: NoSalesAction,
  ): Pick<DiscountItem, "discountRate" | "discountType"> | null => {
    const discount = action.discount;

    if (!discount) {
      toast.error("The discount recommendation is unavailable.");
      return null;
    }

    const value = Number(discount.value);

    if (!Number.isFinite(value) || value <= 0) {
      toast.error("The recommended discount amount is invalid.");
      return null;
    }

    if (discount.type === "percentage") {
      if (value > 100) {
        toast.error("The percentage discount cannot exceed 100%.");
        return null;
      }

      return {
        discountRate: value,
        discountType: "percentage",
      };
    }

    if (discount.type === "flat_amount") {
      return {
        discountRate: value,
        discountType: "fixed",
      };
    }

    toast.error("The recommended discount type is not supported.");
    return null;
  };

  const handleDiscountSuggestion = async (
    item: NoSalesItemInsight,
    action: NoSalesAction,
  ) => {
    if (!validateActionContext()) return;

    if (action.type !== "discount" || !action.discount) {
      toast.error("The discount recommendation is unavailable.");
      return;
    }

    if (isActionCompleted(item, action)) return;

    if (item.variantId) {
      toast.error(
        "Discount recommendations for individual variants are not supported here.",
      );
      return;
    }

    const product = getProduct(item);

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

    const configuration = getDiscountConfiguration(action);

    if (!configuration) return;

    const { discountRate, discountType } = configuration;

    const productPrice = Number(product.price);
    const costPrice = Number(product.costPrice ?? 0);

    if (!Number.isFinite(productPrice) || productPrice <= 0) {
      toast.error("The product's current selling price could not be verified.");
      return;
    }

    if (!Number.isFinite(costPrice) || costPrice < 0) {
      toast.error("The product's cost price could not be verified.");
      return;
    }

    const discountAmount =
      discountType === "percentage"
        ? (productPrice * discountRate) / 100
        : discountRate;

    if (discountAmount >= productPrice) {
      toast.error(
        "The discount must be lower than the product's selling price.",
      );
      return;
    }

    if (productPrice - discountAmount <= costPrice) {
      toast.error(
        "This discount would make the selling price equal to or lower than the product cost.",
      );
      return;
    }

    const discountName = getNoSalesDiscountName(
      item.productName,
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
      productName: item.productName,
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

  const handleDiscountCompletion = async () => {
    if (!selectedDiscountItem) return;

    const selected = selectedDiscountItem;

    await completeMutation.mutateAsync({
      kind: selected.kind,
      id: selected.periodId,
      section: "no-sales-items",
      promptVersion: selected.promptVersion,
      suggestionId: selected.suggestionId,
      actionId: selected.actionId,
      actionType: "discount-created",
      expectedActionCount: selected.expectedActionCount,
      productId: selected.productId,
      discountId: selected.discountId,
    });

    setCompletedActionKeys((previous) => {
      const next = new Set(previous);

      next.add(getActionKey(selected.suggestionId, selected.actionId));

      return next;
    });
  };

  const handleDiscountApplied = () => {
    if (!selectedDiscountItem) return;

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
  };

  /* ------------------------------------------------------------------------ */
  /* Repricing                                                                */
  /* ------------------------------------------------------------------------ */

  const [selectedPricing, setSelectedPricing] =
    useState<SelectedPricing | null>(null);

  const [newPrice, setNewPrice] = useState("");

  const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);

  const [pendingPricingCompletion, setPendingPricingCompletion] =
    useState<PendingPricingCompletion | null>(null);

  const getPricingProduct = (item: NoSalesItemInsight) => {
    return getProduct(item);
  };

  const getPricingVariant = (item: NoSalesItemInsight) => {
    if (!item.variantId) return undefined;

    const product = getPricingProduct(item);

    return product?.variants?.find((variant) => variant.id === item.variantId);
  };

  const handleOpenPricing = (
    item: NoSalesItemInsight,
    action: NoSalesAction,
  ) => {
    if (!validateActionContext()) return;

    if (action.type !== "pricing") return;

    if (isActionCompleted(item, action)) return;

    const product = getPricingProduct(item);

    if (!product) {
      toast.error("The recommended product could not be found.");
      return;
    }

    if (item.variantId) {
      const variant = getPricingVariant(item);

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

    setSelectedPricing({ item, action });

    const suggestedPrice = Number(action.suggestedPrice);

    setNewPrice(
      Number.isFinite(suggestedPrice) && suggestedPrice > 0
        ? String(suggestedPrice)
        : "",
    );

    setPendingPricingCompletion(null);
  };

  const handleApplyPricing = async () => {
    if (!selectedPricing || isUpdatingPrice) return;

    if (!isAdmin) {
      toast.error("Only administrators can update product prices.");
      return;
    }

    const { item, action } = selectedPricing;

    const product = getPricingProduct(item);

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

    if (isVariant && !getPricingVariant(item)) {
      toast.error(
        "The recommended variant could not be found. Please refresh your insights.",
      );
      return;
    }

    setIsUpdatingPrice(true);

    let priceWasUpdated = Boolean(pendingPricingCompletion);

    try {
      let completion = pendingPricingCompletion;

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

        setPendingPricingCompletion(completion);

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
        section: "no-sales-items",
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

      setPendingPricingCompletion(null);
      setSelectedPricing(null);
      setNewPrice("");

      toast.success(
        completion.isVariant
          ? "Variant price updated successfully."
          : "Product price updated successfully.",
      );
    } catch (error) {
      console.error("No-sales repricing failed:", error);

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
  /* Action dispatch                                                          */
  /* ------------------------------------------------------------------------ */

  const handleReviewAction = (
    item: NoSalesItemInsight,
    action: NoSalesAction,
  ) => {
    if (isActionCompleted(item, action)) return;

    switch (action.type) {
      case "pricing":
        handleOpenPricing(item, action);
        return;

      case "discount":
        void handleDiscountSuggestion(item, action);
        return;

      case "offer":
        handleOpenOffer(item, action);
        return;

      default:
        return;
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <section>
      <SectionHeader
        icon={PackageX}
        iconClassName="bg-fuchsia-50 text-fuchsia-500 dark:bg-fuchsia-400/10 dark:text-fuchsia-300"
        title="No Sales Items Insights"
        subtitle="Discover why items aren't selling and how to improve their performance"
        info={{
          heading: "What counts as a no-sales item",
          body: "Items or variants with zero recorded sales during the selected period are included. Newly created items are evaluated only from their eligible selling days. Items with unknown creation dates are handled conservatively.",
        }}
        actions={
          <div className="flex w-full flex-row items-end justify-end gap-2 md:w-fit">
            {isBodyExpanded && (
              <SectionRefreshButton
                state={state}
                textClassName="text-fuchsia-600 hover:bg-fuchsia-100 border-fuchsia-300 hover:border-fuchsia-400 dark:hover:border-fuchsia-400/60 dark:hover:bg-fuchsia-400/20 dark:border-fuchsia-400/40 dark:text-fuchsia-300"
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
                hover:border-fuchsia-300 hover:bg-fuchsia-50 hover:text-fuchsia-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-fuchsia-400/40
                dark:hover:bg-fuchsia-400/10 dark:hover:text-fuchsia-300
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
            <div
              className="
                mt-4 overflow-hidden rounded-xl
                border border-rose-200/80
                bg-gradient-to-br from-rose-50 via-white to-red-50
                px-4 pb-3 pt-4
                dark:border-rose-400/20
                dark:from-rose-400/[0.08]
                dark:via-[#182338]
                dark:to-red-400/[0.06]
              "
            >
              <div className="flex items-center gap-2">
                <div
                  className="
                    flex h-8 w-8 shrink-0 items-center
                    justify-center rounded-lg
                    bg-rose-100 text-rose-700
                    dark:bg-rose-400/15 dark:text-rose-300
                  "
                >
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
                <div
                  className="
                    mt-4 border-t border-rose-200/70 pt-3
                    dark:border-rose-400/15
                  "
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span
                          className="
                            mt-0.5 flex h-5 w-5 shrink-0
                            items-center justify-center rounded-full
                            bg-rose-100 text-[10px] font-bold text-rose-700
                            dark:bg-rose-400/15 dark:text-rose-300
                          "
                        >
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

              <div
                className="
                  mt-4 flex flex-wrap items-center justify-between
                  gap-2 border-t border-rose-200/70 pt-3
                  dark:border-rose-400/15
                "
              >
                <p className="text-[11px] text-rose-700/80 dark:text-rose-300/70">
                  Better sales data leads to clearer inventory decisions
                </p>

                <span
                  className="
                    inline-flex items-center gap-1.5 rounded-full
                    bg-rose-100 px-2.5 py-1 text-[10px]
                    font-semibold text-rose-700
                    dark:bg-rose-400/10 dark:text-rose-300
                  "
                >
                  <PackageX size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage="There are no recorded sales for this period, so item performance cannot be evaluated."
              nothingFlaggedMessage="Every eligible item recorded at least one sale during this period."
              emptyMessage="No zero-sales items were identified for this period."
            >
              <CardGrid>
                {items.map((item) => {
                  const executableActions = item.actions.filter(
                    (action) =>
                      action &&
                      (action.type === "pricing" ||
                        action.type === "discount" ||
                        action.type === "offer"),
                  );

                  return (
                    <article
                      key={item.id}
                      className="
                        flex h-full flex-col overflow-hidden rounded-2xl
                        border border-gray-200/80 bg-white
                        dark:border-white/[0.08] dark:bg-[#1b2432]
                        bg-gradient-to-b from-rose-500/[0.10]
                        via-rose-500/[0.025] to-transparent
                        dark:from-rose-400/[0.08]
                        dark:via-rose-400/[0.025]
                      "
                    >
                      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                        {/* Header */}
                        <div className="flex items-start gap-3">
                          <div
                            className="
                              flex h-12 w-12 shrink-0 items-center
                              justify-center rounded-2xl
                              bg-slate-200/80 text-2xl
                              dark:bg-slate-400/10
                            "
                          >
                            {item.icon || "📦"}
                          </div>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className="
                                  inline-flex items-center rounded-full
                                  border border-rose-200 bg-rose-50
                                  px-2 py-0.5 text-[10px] font-bold
                                  tracking-wide text-rose-700
                                  dark:border-rose-400/20
                                  dark:bg-rose-400/10
                                  dark:text-rose-300
                                "
                              >
                                No sales
                              </span>

                              {item.hasUnknownCreationDate && (
                                <span
                                  className="
                                    inline-flex items-center gap-1
                                    rounded-full bg-amber-50
                                    px-2 py-0.5 text-[10px]
                                    font-semibold text-amber-700
                                    dark:bg-amber-400/10
                                    dark:text-amber-300
                                  "
                                >
                                  <AlertCircle size={10} />
                                  Unknown item age
                                </span>
                              )}
                            </div>

                            <h3
                              className="
                                text-[16px] font-bold leading-snug
                                tracking-[-0.35px] text-[#202938]
                                dark:text-[#edf2fa]
                              "
                            >
                              {item.productName}
                            </h3>

                            {item.variantName && (
                              <p className="mt-1 text-[11px] font-medium text-[#687487] dark:text-[#9ba9bc]">
                                Variant: {item.variantName}
                              </p>
                            )}

                            {item.categoryName && (
                              <p className="mt-1 text-[11px] text-[#8993a3] dark:text-[#9ba9bc]">
                                {item.categoryName}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onDismiss(item.id)}
                            aria-label={`Dismiss ${item.productName}`}
                            title="Dismiss suggestion"
                            className="
                              flex h-8 w-8 shrink-0 items-center
                              justify-center rounded-lg
                              text-[#9aa3b1] transition-colors
                              hover:bg-red-50 hover:text-red-500
                              dark:hover:bg-red-400/10
                              dark:hover:text-red-300
                            "
                          >
                            <X size={16} />
                          </button>
                        </div>

                        {/* Item snapshot */}
                        <div
                          className="
                            overflow-hidden rounded-xl
                            border border-[#e7eaf0] bg-white/55
                            dark:border-white/[0.07]
                            dark:bg-white/[0.025]
                          "
                        >
                          <div className="grid grid-cols-2 divide-x divide-[#e7eaf0] dark:divide-white/[0.08]">
                            <div className="min-w-0 px-3.5 py-3">
                              <div className="mb-2 flex items-center gap-1.5">
                                <CircleDollarSign
                                  size={12}
                                  className="shrink-0 text-emerald-600 dark:text-emerald-300"
                                />
                                <p className="truncate text-[9px] font-bold uppercase tracking-[0.08em] text-[#8994a3] dark:text-[#9ba9bc]">
                                  Selling price
                                </p>
                              </div>

                              <p className="truncate text-[16px] font-extrabold tracking-[-0.4px] text-[#344054] dark:text-[#edf2fa]">
                                {item.price != null
                                  ? money(Number(item.price))
                                  : "—"}
                              </p>
                            </div>

                            <div className="min-w-0 px-3.5 py-3">
                              <div className="mb-2 flex items-center gap-1.5">
                                <CalendarClock
                                  size={12}
                                  className="shrink-0 text-[#8994a3] dark:text-[#9ba9bc]"
                                />
                                <p className="truncate text-[9px] font-bold uppercase tracking-[0.08em] text-[#8994a3] dark:text-[#9ba9bc]">
                                  Eligible selling days
                                </p>
                              </div>

                              <p className="truncate text-[13px] font-bold text-[#344054] dark:text-[#dce3ed]">
                                {item.hasUnknownCreationDate
                                  ? "Unknown"
                                  : item.eligibleSellingDays != null
                                    ? `${item.eligibleSellingDays} days`
                                    : "—"}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Problem */}
                        <div
                          className="
                            rounded-xl border border-red-100
                            bg-red-50/60 p-3.5
                            dark:border-red-400/15
                            dark:bg-red-400/[0.045]
                          "
                        >
                          <div className="mb-2 flex items-center gap-2">
                            <div
                              className="
                                flex h-6 w-6 items-center justify-center
                                rounded-md bg-red-100 text-red-600
                                dark:bg-red-400/10 dark:text-red-300
                              "
                            >
                              <PackageX size={13} />
                            </div>

                            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-red-700 dark:text-red-300">
                              Needs attention
                            </p>
                          </div>

                          <p className="text-[13px] leading-[1.7] text-[#5f6368] dark:text-[#c0cad8]">
                            {item.problem}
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
                              {item.suggestion}
                            </p>
                          </div>
                        </div>

                        {/* Supporting tips */}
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
                            <div className="flex items-start gap-2.5">
                              <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#a0a9b7] dark:bg-[#718096]" />

                              <p className="text-[11px] leading-[1.6] text-[#687487] dark:text-[#b0bdcf]">
                                {item.visibilitySuggestion}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Suggested actions */}
                        <div>
                          {executableActions.length > 0 ? (
                            <div
                              className="
                                overflow-hidden rounded-xl
                                border border-blue-200/80
                                bg-gradient-to-br from-blue-50/90 via-white to-slate-50
                                dark:border-blue-400/20
                                dark:from-blue-400/[0.08]
                                dark:via-[#1b2432]
                                dark:to-[#1b2432]
                              "
                            >
                              <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className="
                                      flex h-8 w-8 items-center justify-center
                                      rounded-lg bg-blue-100/80 text-blue-700
                                      dark:bg-blue-400/10 dark:text-blue-300
                                    "
                                  >
                                    <WandSparkles size={15} />
                                  </div>

                                  <div>
                                    <p className="text-[11px] font-bold text-blue-950 dark:text-blue-100">
                                      Suggested Improvements
                                    </p>

                                    <p className="text-[10px] text-blue-700/70 dark:text-blue-300/70">
                                      AI-powered business recommendations
                                    </p>
                                  </div>
                                </div>

                                <span
                                  className="
                                    inline-flex shrink-0 items-center gap-1.5
                                    rounded-full border border-blue-200/70
                                    bg-white/80 px-2.5 py-1
                                    text-[10px] font-semibold text-blue-700
                                    dark:border-blue-400/15
                                    dark:bg-blue-400/[0.08]
                                    dark:text-blue-200
                                  "
                                >
                                  {executableActions.length}{" "}
                                  {executableActions.length === 1
                                    ? "Action"
                                    : "Actions"}
                                </span>
                              </div>

                              <div className="space-y-2 px-2.5 pb-2.5">
                                {executableActions.map((action) => {
                                  const config = ACTION_CONFIG[action.type];
                                  const ActionIcon = config.icon;

                                  const isCompleted = isActionCompleted(
                                    item,
                                    action,
                                  );

                                  return (
                                    <div
                                      key={action.actionId}
                                      className="
                                        rounded-xl bg-white/90 px-3 py-3
                                        dark:bg-white/[0.035]
                                      "
                                    >
                                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                          <span
                                            className={`
                                              inline-flex items-center gap-1.5
                                              rounded-full px-2.5 py-1
                                              text-[10px] font-semibold
                                              ${config.className}
                                            `}
                                          >
                                            <ActionIcon size={11} />
                                            {config.label}
                                          </span>

                                          <span className="text-[10px] font-medium uppercase tracking-wide text-[#8993a3] dark:text-[#9ba9bc]">
                                            {action.actionId === "primary"
                                              ? "Primary"
                                              : "Secondary"}
                                          </span>
                                        </div>

                                        {isCompleted && (
                                          <span
                                            className="
                                              inline-flex items-center gap-1
                                              rounded-full bg-emerald-50
                                              px-2 py-1 text-[10px]
                                              font-semibold text-emerald-700
                                              dark:bg-emerald-400/10
                                              dark:text-emerald-300
                                            "
                                          >
                                            <CheckCircle2 size={11} />
                                            Completed
                                          </span>
                                        )}
                                      </div>

                                      {/* Pricing recommendation */}
                                      {action.type === "pricing" &&
                                        action.suggestedPrice != null && (
                                          <div
                                            className="
                                              flex items-center justify-between gap-3
                                              rounded-lg bg-amber-50/80
                                              px-3 py-2.5
                                              dark:bg-amber-400/[0.07]
                                            "
                                          >
                                            <div>
                                              <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                                                Suggested price
                                              </p>

                                              <p className="mt-0.5 text-sm font-bold text-amber-900 dark:text-amber-200">
                                                {money(
                                                  Number(action.suggestedPrice),
                                                )}
                                              </p>
                                            </div>

                                            <Tags
                                              size={18}
                                              className="text-amber-600 dark:text-amber-300"
                                            />
                                          </div>
                                        )}

                                      {/* Discount recommendation */}
                                      {action.type === "discount" &&
                                        action.discount && (
                                          <div
                                            className="
                                              rounded-lg bg-cyan-50/80
                                              px-3 py-2.5
                                              dark:bg-cyan-400/[0.07]
                                            "
                                          >
                                            <div className="flex items-center gap-2">
                                              <Percent
                                                size={15}
                                                className="text-cyan-600 dark:text-cyan-300"
                                              />

                                              <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                                                {action.discount.type.replaceAll(
                                                  "_",
                                                  " ",
                                                )}{" "}
                                                discount
                                              </p>
                                            </div>

                                            <p className="mt-1.5 text-sm font-bold text-cyan-900 dark:text-cyan-200">
                                              {formatDiscountValue(
                                                action,
                                                money,
                                              )}
                                            </p>
                                          </div>
                                        )}

                                      {/* Promotional offer recommendation */}
                                      {action.type === "offer" &&
                                        action.offer && (
                                          <div
                                            className="
                                              rounded-lg bg-purple-50/80
                                              px-3 py-2.5
                                              dark:bg-purple-400/[0.07]
                                            "
                                          >
                                            <div className="flex items-center gap-2">
                                              <OfferTypeIcon
                                                type={action.offer.type}
                                              />

                                              <p className="text-[10px] font-bold uppercase tracking-wide text-purple-700 dark:text-purple-300">
                                                {action.offer.type.replaceAll(
                                                  "_",
                                                  " ",
                                                )}
                                              </p>
                                            </div>

                                            <p className="mt-1.5 text-sm font-bold text-purple-900 dark:text-purple-200">
                                              {formatOfferValue(action, money)}
                                            </p>

                                            {action.offer.type === "bundle" && (
                                              <p className="mt-1 text-[11px] text-purple-700/80 dark:text-purple-300/80">
                                                {action.offer.productIds.length}{" "}
                                                companion product(s) selected
                                              </p>
                                            )}
                                          </div>
                                        )}

                                      {/* Completion state / action button */}
                                      {isCompleted ? (
                                        <div
                                          className="
                                            mt-3 flex items-center gap-2
                                            rounded-lg border border-emerald-200/70
                                            bg-emerald-50/60 px-3 py-2.5
                                            text-[11px] font-semibold text-emerald-700
                                            dark:border-emerald-400/15
                                            dark:bg-emerald-400/[0.06]
                                            dark:text-emerald-300
                                          "
                                        >
                                          <CheckCircle2
                                            size={14}
                                            className="shrink-0"
                                          />

                                          <span>
                                            {getCompletedActionMessage(action)}
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="mt-3">
                                          <CardAction
                                            icon={ActionIcon}
                                            onClick={() =>
                                              handleReviewAction(item, action)
                                            }
                                          >
                                            {config.reviewLabel}
                                          </CardAction>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <p className="mt-3 rounded-lg bg-slate-100/70 px-3 py-2 text-[12px] text-slate-600 dark:bg-white/[0.04] dark:text-slate-400">
                              No executable action is recommended for this item.
                            </p>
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
      {/* Pricing modal                                                       */}
      {/* ------------------------------------------------------------------ */}

      {selectedPricing && (
        <PriceChangingModal
          open={Boolean(selectedPricing)}
          productName={selectedPricing.item.productName}
          variantName={selectedPricing.item.variantName}
          currentPrice={Number(selectedPricing.item.price ?? 0)}
          suggestedPrice={Number(selectedPricing.action.suggestedPrice ?? 0)}
          value={newPrice}
          onChange={setNewPrice}
          onApply={handleApplyPricing}
          onClose={() => {
            if (!isUpdatingPrice) {
              setSelectedPricing(null);
              setPendingPricingCompletion(null);
              setNewPrice("");
            }
          }}
          isLoading={isUpdatingPrice}
          pendingCompletion={Boolean(pendingPricingCompletion)}
        />
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Bundle / BOGO offer dialog                                          */}
      {/* ------------------------------------------------------------------ */}

      {selectedOffer && (
        <CreateInsightOfferDialog
          key={`${selectedOffer.item.id}-${selectedOffer.action.actionId}`}
          open={true}
          onClose={closeOfferDialog}
          itemName={selectedOffer.item.productName}
          productId={selectedOffer.item.productId}
          variantId={selectedOffer.item.variantId ?? null}
          offer={selectedOffer.action.offer!}
          pendingOfferId={
            pendingOfferIds[
              getActionKey(selectedOffer.item.id, selectedOffer.action.actionId)
            ] ?? null
          }
          onOfferCreated={(offerId) => {
            setPendingOfferIds((previous) => ({
              ...previous,
              [getActionKey(
                selectedOffer.item.id,
                selectedOffer.action.actionId,
              )]: offerId,
            }));
          }}
          onCompleted={handleOfferCompleted}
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
          initialName={getNoSalesDiscountName(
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
      {/* Discount application dialog                                        */}
      {/* ------------------------------------------------------------------ */}

      {selectedDiscountItem && (
        <ApplySlowItemDiscountDialog
          open={discountDialogOpen}
          onClose={closeDiscountDialog}
          productId={selectedDiscountItem.productId}
          productName={selectedDiscountItem.productName}
          discountId={selectedDiscountItem.discountId}
          onSaveCompletion={handleDiscountCompletion}
          onApplied={handleDiscountApplied}
        />
      )}
    </section>
  );
}
