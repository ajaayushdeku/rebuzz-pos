"use client";

import { useMemo, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ProductFormModal from "@/components/product/ProductFormModal";
import { useProductsList } from "@/hooks/useProductsList";
import { useSubscriptionType } from "@/hooks/useSubscriptionType";
import { FREE_PRODUCT_LIMIT, parseSubscription } from "@/lib/config/plans";
import { Loader2, TriangleAlert } from "lucide-react";
import toast from "react-hot-toast";

import AiKeyRequiredNotice from "@/components/aiInsights/AiKeyRequiredNotice";
import CustomerRetentionSection from "@/components/aiInsights/sections/CustomerRetentionSection";
import FestivalPrepSection from "@/components/aiInsights/sections/FestivalPrepSection";
import HourPlaybookSection from "@/components/aiInsights/sections/HourPlaybookSection";
import MenuSuggestionsSection from "@/components/aiInsights/sections/MenuSuggestionsSection";
import PeriodSelector from "@/components/aiInsights/PeriodSelector";
import { PeriodLabelProvider } from "@/components/aiInsights/periodLabel";
import PeriodPricesNote from "@/components/aiInsights/PeriodPricesNote";
import PricingSection from "@/components/aiInsights/sections/PricingSection";
import SalesRecommendationsSection from "@/components/aiInsights/sections/SalesRecommendationsSection";
import SlowItemsSection from "@/components/aiInsights/sections/SlowItemsSection";
import StaffingSection from "@/components/aiInsights/sections/StaffingSection";
import ChartErrorBoundary from "@/components/ui/charterrorboundary";
import { useAiKeyStatus } from "@/hooks/useAiKey";
import { useAiSection } from "@/hooks/useAiSection";
import {
  usePeriodInsights,
  usePeriodList,
  useGeneratePeriod,
  useMarkMenuSuggestionAdded,
  useDismissMenuSuggestion,
  useCompleteSalesRecommendationAction,
  useCompleteSlowItemAction,
  useCompleteInsightAction,
} from "@/hooks/usePeriodInsights";
import { usePeriodSection } from "@/hooks/usePeriodSection";
import type { HourInsight } from "@/lib/ai-insights/sections/hourPlaybook";
import type { MenuSuggestion } from "@/lib/ai-insights/sections/menuSuggestions";
import type { PricingInsight } from "@/lib/ai-insights/sections/pricing";
import type { RetentionInsight } from "@/lib/ai-insights/sections/retention";
import {
  recommendationKey,
  type SalesRecommendation,
} from "@/lib/ai-insights/sections/salesRecommendations";
import type { SlowItemInsight } from "@/lib/ai-insights/sections/slowItems";
import type { StaffingInsight } from "@/lib/ai-insights/sections/staffing";
import type { PeriodKind } from "@/services/apiPeriodInsights.client";

import type { Product } from "@/lib/types/product";
import ProductDetailModal from "../product/ProductDetailModal";
import EditAddonModal, {
  AddonFormValues,
} from "../settingsComponents/addons/EditAddonModal";
import { useCreateAddon } from "@/hooks/useAddons";
import ProviderMarkDefs from "../settingsComponents/apiKeys/ProviderMarkDefs";
import type {
  FestivalPrep,
  FestivalPrepResult,
} from "@/lib/ai-insights/sections/festivalPrep";
import PeriodProgressVisualizer from "./PeriodProgressVisualizer";
import type { TopItemRecommendation } from "@/lib/ai-insights/sections/topItems";
import TopItemsSection from "./sections/TopItemsSection";
import type { NoSalesItemInsight } from "@/lib/ai-insights/sections/noSalesItems";
import NoSalesItemsSection from "./sections/NoSalesItemsSection";
import CreateInsightOfferDialog from "./CreateInsightOfferDialog";
import {
  fetchProductVariant,
  updateProduct,
  updateProductVariant,
} from "@/services/product/apiProduct.client";
import { useQueryClient } from "@tanstack/react-query";
import PriceChangingModal from "./PriceChangingModal";

const emptyAddonForm: AddonFormValues = {
  name: "",
  price: 0,
  description: "",
  maxAvailable: 0,
};

type SelectedNoSalesOffer = {
  item: NoSalesItemInsight;
  action: NoSalesItemInsight["actions"][number];
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
};

type SelectedNoSalesPricing = {
  item: NoSalesItemInsight;
  action: NoSalesItemInsight["actions"][number];
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
};

type PendingNoSalesPricingCompletion = {
  suggestionId: string;
  actionId: "primary" | "secondary";
  productId: string;
  variantId?: string;
  previousValue: number;
  appliedValue: number;
};

type PendingSuggestionStatusBase = {
  kind: PeriodKind;
  id: string;
  promptVersion: string;
  suggestionId: string;
  itemName: string;
};

type PendingSuggestionStatus =
  | (PendingSuggestionStatusBase & {
      entityType: "product";
      productId: string;
    })
  | (PendingSuggestionStatusBase & {
      entityType: "addon";
      addonId: string;
    });

type SelectedMenuSuggestion = {
  item: MenuSuggestion;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
};

export default function AiInsightsScreen({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient();

  const keyStatus = useAiKeyStatus();
  const needsKey = keyStatus.data?.configured === false;

  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const { data: products = [], isLoading: productsLoading } = useProductsList();
  const { subscriptionType, isLoading: planLoading } = useSubscriptionType();

  const { tier } = parseSubscription(subscriptionType);

  const isFree = !planLoading && tier === "free";
  const atLimit = isFree && products.length >= FREE_PRODUCT_LIMIT;
  const productLimitLoading = productsLoading || planLoading;

  const markSuggestionAdded = useMarkMenuSuggestionAdded();
  const dismissSuggestionMutation = useDismissMenuSuggestion();

  const completeSalesRecommendationMutation =
    useCompleteSalesRecommendationAction();

  // const completeSlowItemMutation = useCompleteSlowItemAction();
  const completeInsightActionMutation = useCompleteInsightAction();

  const [selectedNoSalesOffer, setSelectedNoSalesOffer] =
    useState<SelectedNoSalesOffer | null>(null);

  const [selectedNoSalesPricing, setSelectedNoSalesPricing] =
    useState<SelectedNoSalesPricing | null>(null);

  const [noSalesPricingDialogOpen, setNoSalesPricingDialogOpen] =
    useState(false);

  const [noSalesNewPrice, setNoSalesNewPrice] = useState("");

  const [isUpdatingNoSalesPrice, setIsUpdatingNoSalesPrice] = useState(false);

  const [pendingNoSalesPricingCompletion, setPendingNoSalesPricingCompletion] =
    useState<PendingNoSalesPricingCompletion | null>(null);

  const [noSalesOfferDialogOpen, setNoSalesOfferDialogOpen] = useState(false);
  const [pendingNoSalesOfferId, setPendingNoSalesOfferId] = useState<
    string | null
  >(null);

  const [pendingSuggestionStatus, setPendingSuggestionStatus] =
    useState<PendingSuggestionStatus | null>(null);

  const [selectedMenuSuggestion, setSelectedMenuSuggestion] =
    useState<SelectedMenuSuggestion | null>(null);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const createAddonMutation = useCreateAddon();

  const [addonModalOpen, setAddonModalOpen] = useState(false);
  const [addonForm, setAddonForm] = useState<AddonFormValues>({
    ...emptyAddonForm,
  });

  const router = useRouter();
  const searchParams = useSearchParams();

  const urlKind = searchParams.get("kind");
  const urlPeriod = searchParams.get("period");

  const kind: PeriodKind =
    urlKind === "month" || urlKind === "quarter" || urlKind === "year"
      ? urlKind
      : "month";

  const [chosenId, setChosenId] = useState<string | null>(urlPeriod);

  const periodList = usePeriodList(kind);
  const periodId = chosenId ?? periodList.data?.default ?? null;

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());

    params.set("kind", kind);

    if (periodId) {
      params.set("period", periodId);
    } else {
      params.delete("period");
    }

    const nextUrl = `?${params.toString()}`;

    if (nextUrl !== `?${searchParams.toString()}`) {
      router.replace(nextUrl, { scroll: false });
    }
  }, [kind, periodId, searchParams, router]);

  const insights = usePeriodInsights(kind, periodId);
  const stored = insights.data?.sections ?? {};
  const period = insights.data?.period;
  const missing = insights.data?.missing ?? [];

  const generation = useGeneratePeriod(kind, periodId ?? "");

  const handleReviewNoSalesAction = (
    item: NoSalesItemInsight,
    action: NoSalesItemInsight["actions"][number],
  ) => {
    if (!isAdmin) {
      toast.error("Only the business admin can apply insight actions.");
      return;
    }

    if (!periodId) {
      toast.error("Couldn't identify the selected analytics period.");
      return;
    }

    if (item.actions.length < 1 || item.actions.length > 2) {
      toast.error("This suggestion has an invalid number of actions.");
      return;
    }

    const promptVersion = stored["no-sales-items"]?.promptVersion;

    if (!promptVersion) {
      toast.error("Couldn't identify this saved suggestion.");
      return;
    }

    // Pricing action → open repricing dialog.
    if (action.type === "pricing") {
      if (
        action.suggestedPrice == null ||
        !Number.isFinite(action.suggestedPrice) ||
        action.suggestedPrice <= 0
      ) {
        toast.error("This action does not contain a valid suggested price.");
        return;
      }

      const isSameAction =
        selectedNoSalesPricing?.item.id === item.id &&
        selectedNoSalesPricing?.action.actionId === action.actionId &&
        selectedNoSalesPricing?.kind === kind &&
        selectedNoSalesPricing?.periodId === periodId;

      if (pendingNoSalesPricingCompletion && !isSameAction) {
        toast.error(
          "Please finish tracking the previously updated price first.",
        );
        return;
      }

      if (!isSameAction) {
        setPendingNoSalesPricingCompletion(null);

        setSelectedNoSalesPricing({
          item,
          action,
          kind,
          periodId,
          promptVersion,
        });

        setNoSalesNewPrice(String(action.suggestedPrice));
      }

      setNoSalesPricingDialogOpen(true);
      return;
    }

    // Offer action → preserve the existing offer workflow.
    if (action.type !== "offer" || !action.offer) {
      toast.error("This action does not contain a valid offer.");
      return;
    }

    if (action.offer.type === "bundle") {
      toast.error("Bundle offer creation is not supported yet.");
      return;
    }

    const isSameAction =
      selectedNoSalesOffer?.item.id === item.id &&
      selectedNoSalesOffer?.action.actionId === action.actionId &&
      selectedNoSalesOffer?.kind === kind &&
      selectedNoSalesOffer?.periodId === periodId;

    if (pendingNoSalesOfferId && !isSameAction) {
      toast.error("Please finish tracking the previously created offer first.");
      return;
    }

    if (!isSameAction) {
      setPendingNoSalesOfferId(null);

      setSelectedNoSalesOffer({
        item,
        action,
        kind,
        periodId,
        promptVersion,
      });
    }

    setNoSalesOfferDialogOpen(true);
  };

  const handleApplyNoSalesPrice = async () => {
    const selected = selectedNoSalesPricing;

    if (!selected) return;

    if (!isAdmin) {
      toast.error("Only the business admin can apply insight actions.");
      return;
    }

    const parsedPrice = Number(noSalesNewPrice);

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      toast.error("Enter a valid selling price.");
      return;
    }

    const priceWasAlreadyUpdated = Boolean(pendingNoSalesPricingCompletion);

    setIsUpdatingNoSalesPrice(true);

    try {
      let completion = pendingNoSalesPricingCompletion;

      if (!priceWasAlreadyUpdated) {
        const product = products.find(
          (entry) => entry.id === selected.item.productId,
        );

        if (!product) {
          toast.error("The recommended product could not be found.");
          return;
        }

        const variantId = selected.item.variantId ?? undefined;

        // Variant repricing.
        if (variantId) {
          const variantConfig = await fetchProductVariant(product.id);

          const targetVariant = variantConfig.variantItems.find(
            (variant) => variant._id === variantId,
          );

          if (!targetVariant) {
            toast.error("The recommended variant could not be found.");
            return;
          }

          const previousValue = Number(targetVariant.price);
          const costPrice = Number(targetVariant.costPrice);

          if (!Number.isFinite(previousValue) || !Number.isFinite(costPrice)) {
            toast.error("Couldn't validate the variant's current price.");
            return;
          }

          if (parsedPrice === previousValue) {
            toast.error("The new price is the same as the current price.");
            return;
          }

          if (parsedPrice < costPrice) {
            toast.error("The selling price cannot be below the variant cost.");
            return;
          }

          const updatedVariantItems = variantConfig.variantItems.map(
            (variant) =>
              variant._id === variantId
                ? { ...variant, price: parsedPrice }
                : variant,
          );

          await updateProductVariant(product.id, {
            options: variantConfig.options,
            variantItems: updatedVariantItems,
          });

          completion = {
            suggestionId: selected.item.id,
            actionId: selected.action.actionId,
            productId: product.id,
            variantId,
            previousValue,
            appliedValue: parsedPrice,
          };
        } else {
          // Regular product repricing.
          const previousValue = Number(product.price);
          const costPrice = Number(product.costPrice);

          if (!Number.isFinite(previousValue) || !Number.isFinite(costPrice)) {
            toast.error("Couldn't validate the product's current price.");
            return;
          }

          if (parsedPrice === previousValue) {
            toast.error("The new price is the same as the current price.");
            return;
          }

          if (parsedPrice < costPrice) {
            toast.error("The selling price cannot be below the product cost.");
            return;
          }

          // Do not reprice a parent product if it has variants.
          if (product.variants?.length) {
            toast.error(
              "This product has variants. Select a specific variant to reprice.",
            );
            return;
          }

          await updateProduct(product.id, {
            price: parsedPrice,
          });

          completion = {
            suggestionId: selected.item.id,
            actionId: selected.action.actionId,
            productId: product.id,
            previousValue,
            appliedValue: parsedPrice,
          };
        }

        // Save pending completion immediately after the price update succeeds.
        // If tracking fails, retry only the completion step.
        setPendingNoSalesPricingCompletion(completion);
      }

      if (!completion) {
        toast.error("Couldn't prepare the price update completion record.");
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products-list"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);

      await completeInsightActionMutation.mutateAsync({
        kind: selected.kind,
        id: selected.periodId,
        section: "no-sales-items",
        promptVersion: selected.promptVersion,
        suggestionId: completion.suggestionId,
        actionId: completion.actionId,
        actionType: "price-updated",
        expectedActionCount: selected.item.actions.length === 2 ? 2 : 1,
        productId: completion.productId,
        variantId: completion.variantId,
        previousValue: completion.previousValue,
        appliedValue: completion.appliedValue,
      });

      setPendingNoSalesPricingCompletion(null);
      setSelectedNoSalesPricing(null);
      setNoSalesPricingDialogOpen(false);

      toast.success(
        completion.variantId
          ? "Variant price updated successfully."
          : "Product price updated successfully.",
      );
    } catch (error) {
      console.error("Failed to apply No Sales Items repricing:", error);

      if (pendingNoSalesPricingCompletion) {
        toast.error(
          "The price was updated, but completion tracking failed. Retry to finish tracking.",
        );
      } else {
        toast.error("Couldn't update the selling price.");
      }
    } finally {
      setIsUpdatingNoSalesPrice(false);
    }
  };

  const handleNoSalesOfferCompleted = async (offerId: string) => {
    const selected = selectedNoSalesOffer;

    if (!selected) {
      throw new Error("Couldn't identify the completed offer suggestion.");
    }

    if (!offerId) {
      throw new Error("The created offer ID is missing.");
    }

    await completeInsightActionMutation.mutateAsync({
      kind: selected.kind,
      id: selected.periodId,
      section: "no-sales-items",
      promptVersion: selected.promptVersion,
      suggestionId: selected.item.id,
      actionId: selected.action.actionId,
      actionType: "promotion-created",
      expectedActionCount: selected.item.actions.length === 2 ? 2 : 1,
      productId: selected.item.productId,
      variantId: selected.item.variantId ?? undefined,
      offerId,
    });

    setPendingNoSalesOfferId(null);
    setSelectedNoSalesOffer(null);
    setNoSalesOfferDialogOpen(false);

    toast.success("Offer created and insight action recorded.");
  };

  const handleCloseNoSalesOfferDialog = () => {
    setNoSalesOfferDialogOpen(false);
  };

  const handleResumeNoSalesOffer = () => {
    if (!selectedNoSalesOffer) return;

    setNoSalesOfferDialogOpen(true);
  };

  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const [shortlisted, setShortlisted] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [activeSection, setActiveSection] = useState("all");

  const dismiss = (id: string) => setDismissed((prev) => new Set(prev).add(id));

  const toggleShortlist = (id: string) =>
    setShortlisted((prev) => {
      const next = new Set(prev);

      if (next.has(id)) next.delete(id);
      else next.add(id);

      return next;
    });

  const keep = <T extends { id: string }>(items: T[]) =>
    items.filter((item) => !dismissed.has(item.id));

  const handleAddToMenu = (item: MenuSuggestion) => {
    if (!isAdmin) {
      toast.error("Only the business admin can add menu suggestions.");
      return;
    }

    if (item.status === "added") return;

    if (pendingSuggestionStatus) {
      toast.error("Please finish the previous suggestion status update first.");
      return;
    }

    if (item.kind !== "add-on" && productLimitLoading) return;

    const promptVersion = stored["menu-suggestions"]?.promptVersion;

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved menu suggestion.");
      return;
    }

    setSelectedMenuSuggestion({
      item,
      kind,
      periodId,
      promptVersion,
    });

    if (item.kind === "add-on") {
      setAddonForm({
        ...emptyAddonForm,
        name: item.title,
        description: item.solution,
        price:
          item.suggestedPrice != null &&
          Number.isFinite(item.suggestedPrice) &&
          item.suggestedPrice >= 0
            ? item.suggestedPrice
            : 0,
      });

      setAddonModalOpen(true);
      return;
    }

    setProductModalOpen(true);
  };

  const productInitialValues = useMemo(
    () =>
      selectedMenuSuggestion
        ? {
            name: selectedMenuSuggestion.item.title,
            description: selectedMenuSuggestion.item.solution,
            ...(selectedMenuSuggestion.item.suggestedPrice != null &&
            Number.isFinite(selectedMenuSuggestion.item.suggestedPrice) &&
            selectedMenuSuggestion.item.suggestedPrice >= 0
              ? { price: selectedMenuSuggestion.item.suggestedPrice }
              : {}),
          }
        : undefined,
    [selectedMenuSuggestion],
  );

  const handleProductCreated = async (product: Product) => {
    const selected = selectedMenuSuggestion;

    setProductModalOpen(false);
    setSelectedMenuSuggestion(null);

    if (!selected || !product.id) {
      toast.error(
        "Product created, but its suggestion association could not be prepared.",
      );
      return;
    }

    const statusInput: PendingSuggestionStatus = {
      kind: selected.kind,
      id: selected.periodId,
      promptVersion: selected.promptVersion,
      suggestionId: selected.item.id,
      entityType: "product",
      productId: product.id,
      itemName: product.name,
    };

    try {
      await markSuggestionAdded.mutateAsync({
        kind: statusInput.kind,
        id: statusInput.id,
        promptVersion: statusInput.promptVersion,
        suggestionId: statusInput.suggestionId,
        productId: statusInput.productId,
      });

      toast.success("Product created and suggestion marked as added.");
    } catch {
      setPendingSuggestionStatus(statusInput);

      toast.error(
        "Product created, but its suggestion status could not be saved. You can retry without creating the product again.",
        { duration: 6000 },
      );
    }
  };

  const handleAddonCreated = async () => {
    const selected = selectedMenuSuggestion;

    if (!selected) {
      toast.error("Couldn't identify the selected menu suggestion.");
      return;
    }

    if (!addonForm.name.trim()) {
      toast.error("Please enter an add-on name.");
      return;
    }

    const price = addonForm.price;

    if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
      toast.error("Please enter a valid add-on price.");
      return;
    }

    let addon: Awaited<ReturnType<typeof createAddonMutation.mutateAsync>>;

    try {
      addon = await createAddonMutation.mutateAsync({
        name: addonForm.name.trim(),
        price: addonForm.price,
        description: addonForm.description.trim() || undefined,
        maxAvailable: addonForm.maxAvailable,
      });
    } catch {
      return;
    }

    setAddonModalOpen(false);
    setAddonForm({ ...emptyAddonForm });
    setSelectedMenuSuggestion(null);

    const statusInput: PendingSuggestionStatus = {
      kind: selected.kind,
      id: selected.periodId,
      promptVersion: selected.promptVersion,
      suggestionId: selected.item.id,
      entityType: "addon",
      addonId: addon._id,
      itemName: addon.name,
    };

    try {
      await markSuggestionAdded.mutateAsync({
        kind: statusInput.kind,
        id: statusInput.id,
        promptVersion: statusInput.promptVersion,
        suggestionId: statusInput.suggestionId,
        addonId: statusInput.addonId,
      });

      toast.success("Add-on created and suggestion marked as added.");
    } catch {
      setPendingSuggestionStatus(statusInput);

      toast.error(
        "Add-on created, but its suggestion status could not be saved. You can retry without creating the add-on again.",
        { duration: 6000 },
      );
    }
  };

  const retrySuggestionStatus = async () => {
    if (!pendingSuggestionStatus) return;

    try {
      const association =
        pendingSuggestionStatus.entityType === "product"
          ? { productId: pendingSuggestionStatus.productId }
          : { addonId: pendingSuggestionStatus.addonId };

      await markSuggestionAdded.mutateAsync({
        kind: pendingSuggestionStatus.kind,
        id: pendingSuggestionStatus.id,
        promptVersion: pendingSuggestionStatus.promptVersion,
        suggestionId: pendingSuggestionStatus.suggestionId,
        ...association,
      });

      setPendingSuggestionStatus(null);
      toast.success("Suggestion status updated successfully.");
    } catch {
      toast.error("Couldn't update the suggestion status. Please try again.");
    }
  };

  const dismissMenuItem = async (suggestionId: string) => {
    if (!isAdmin) {
      toast.error("Only the business admin can dismiss suggestions.");
      return;
    }

    const promptVersion = stored["menu-suggestions"]?.promptVersion;

    if (!periodId || !promptVersion) {
      toast.error("Couldn't identify this saved menu suggestion.");
      return;
    }

    try {
      await dismissSuggestionMutation.mutateAsync({
        kind,
        id: periodId,
        promptVersion,
        suggestionId,
      });

      toast.success("Suggestion dismissed.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't dismiss this suggestion.",
      );
    }
  };

  const handleViewProduct = (productId: string) => {
    const product = products.find((item) => item.id === productId);

    if (!product) {
      toast.error("This product could not be found. It may have been deleted.");
      return;
    }

    setViewingProduct(product);
  };

  const shared = {
    kind,
    periodId: periodId ?? "",
    isPeriodLoading: insights.isLoading,
  };

  const pricingSection = usePeriodSection<PricingInsight>({
    ...shared,
    section: "pricing",
    stored: stored.pricing,
  });

  const slowItems = usePeriodSection<SlowItemInsight>({
    ...shared,
    section: "slow-items",
    stored: stored["slow-items"],
  });

  const noSalesItems = usePeriodSection<NoSalesItemInsight>({
    ...shared,
    section: "no-sales-items",
    stored: stored["no-sales-items"],
  });

  const menuSuggestions = usePeriodSection<MenuSuggestion>({
    ...shared,
    section: "menu-suggestions",
    stored: stored["menu-suggestions"],
    supportsMore: true,
    describe: (idea) => idea.title,
  });

  const salesRecommendations = usePeriodSection<SalesRecommendation>({
    ...shared,
    section: "sales-recommendations",
    stored: stored["sales-recommendations"],
    supportsMore: true,
    describe: (rec) =>
      recommendationKey(
        rec.subject.type,
        rec.subject.name,
        rec.recommendation.type,
        rec.analysis.title,
      ),
  });

  const topItemsSection = usePeriodSection<TopItemRecommendation>({
    ...shared,
    section: "top-items",
    stored: stored["top-items"],
    supportsMore: true,
  });

  const retentionSection = usePeriodSection<RetentionInsight>({
    ...shared,
    section: "retention",
    stored: stored.retention,
  });

  const hourPlaybook = usePeriodSection<HourInsight>({
    ...shared,
    section: "hour-playbook",
    stored: stored["hour-playbook"],
  });

  const staffingSection = usePeriodSection<StaffingInsight>({
    ...shared,
    section: "staffing",
    stored: stored.staffing,
  });

  const festivalPrep = useAiSection<FestivalPrep, FestivalPrepResult>(
    "festival-prep",
    {
      enabled: !needsKey,
    },
  );

  const menu = keep(menuSuggestions.data?.items ?? []);
  const slow = keep(slowItems.data?.items ?? []);
  const noSales = keep(noSalesItems.data?.items ?? []);
  const pricing = keep(pricingSection.data?.items ?? []);
  const hours = keep(hourPlaybook.data?.items ?? []);
  const sales = salesRecommendations.data?.items ?? [];
  const topItems = keep(topItemsSection.data?.items ?? []);
  const retention = keep(retentionSection.data?.items ?? []);
  const staffing = keep(staffingSection.data?.items ?? []);
  const festivals = keep(festivalPrep.data?.items ?? []);

  const periodSections = [
    {
      id: "retention",
      state: retentionSection,
      view: (
        <CustomerRetentionSection
          items={retention}
          state={retentionSection}
          onDismiss={dismiss}
          kind={kind}
          periodId={periodId ?? ""}
          isAdmin={isAdmin}
          resultType={retentionSection.data?.resultType}
          explanation={
            typeof retentionSection.data?.extra?.explanation === "string"
              ? retentionSection.data.extra.explanation
              : typeof retentionSection.data?.extra?.guidance === "string"
                ? retentionSection.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(retentionSection.data?.extra?.recommendations)
              ? retentionSection.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "menu-suggestions",
      state: menuSuggestions,
      view: (
        <MenuSuggestionsSection
          items={menu}
          state={menuSuggestions}
          shortlisted={shortlisted}
          onToggleShortlist={toggleShortlist}
          onDismiss={dismissMenuItem}
          onAddToMenu={handleAddToMenu}
          onViewProduct={handleViewProduct}
          productLimitLoading={productLimitLoading}
          resultType={menuSuggestions.data?.resultType}
          explanation={
            typeof menuSuggestions.data?.extra?.explanation === "string"
              ? menuSuggestions.data.extra.explanation
              : typeof menuSuggestions.data?.extra?.guidance === "string"
                ? menuSuggestions.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(menuSuggestions.data?.extra?.recommendations)
              ? menuSuggestions.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "slow-items",
      state: slowItems,
      view: (
        <SlowItemsSection
          items={slow}
          state={slowItems}
          onDismiss={dismiss}
          kind={kind}
          periodId={periodId ?? ""}
          promptVersion={stored["slow-items"]?.promptVersion ?? ""}
          products={products}
          productsLoading={productsLoading}
          isAdmin={isAdmin}
          completeMutation={completeInsightActionMutation}
          resultType={slowItems.data?.resultType}
          explanation={
            typeof slowItems.data?.extra?.explanation === "string"
              ? slowItems.data.extra.explanation
              : typeof slowItems.data?.extra?.guidance === "string"
                ? slowItems.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(slowItems.data?.extra?.recommendations)
              ? slowItems.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "no-sales-items",
      state: noSalesItems,
      view: (
        <NoSalesItemsSection
          items={noSales}
          state={noSalesItems}
          onDismiss={dismiss}
          onReviewAction={handleReviewNoSalesAction}
          resultType={noSalesItems.data?.resultType}
          explanation={
            typeof noSalesItems.data?.extra?.explanation === "string"
              ? noSalesItems.data.extra.explanation
              : typeof noSalesItems.data?.extra?.guidance === "string"
                ? noSalesItems.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(noSalesItems.data?.extra?.recommendations)
              ? noSalesItems.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "pricing",
      state: pricingSection,
      view: (
        <PricingSection
          items={pricing}
          state={pricingSection}
          onDismiss={dismiss}
          kind={kind}
          periodId={periodId ?? ""}
          promptVersion={stored.pricing?.promptVersion ?? "v4"}
          resultType={pricingSection.data?.resultType}
          explanation={
            typeof pricingSection.data?.extra?.explanation === "string"
              ? pricingSection.data.extra.explanation
              : typeof pricingSection.data?.extra?.guidance === "string"
                ? pricingSection.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(pricingSection.data?.extra?.recommendations)
              ? pricingSection.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "hour-playbook",
      state: hourPlaybook,
      view: (
        <HourPlaybookSection
          items={hours}
          state={hourPlaybook}
          onDismiss={dismiss}
          resultType={hourPlaybook.data?.resultType}
          explanation={
            typeof hourPlaybook.data?.extra?.explanation === "string"
              ? hourPlaybook.data.extra.explanation
              : typeof hourPlaybook.data?.extra?.guidance === "string"
                ? hourPlaybook.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(hourPlaybook.data?.extra?.recommendations)
              ? hourPlaybook.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "sales-recommendations",
      state: salesRecommendations,
      view: (
        <SalesRecommendationsSection
          items={sales}
          state={salesRecommendations}
          kind={kind}
          periodId={periodId ?? ""}
          promptVersion={stored["sales-recommendations"]?.promptVersion ?? ""}
          isAdmin={isAdmin}
          products={products}
          productsLoading={productsLoading}
          productLimitLoading={productLimitLoading}
          limitReached={atLimit}
          completeMutation={completeSalesRecommendationMutation}
          resultType={salesRecommendations.data?.resultType}
          explanation={
            typeof salesRecommendations.data?.extra?.explanation === "string"
              ? salesRecommendations.data.extra.explanation
              : typeof salesRecommendations.data?.extra?.guidance === "string"
                ? salesRecommendations.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(salesRecommendations.data?.extra?.recommendations)
              ? salesRecommendations.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
    {
      id: "top-items",
      state: topItemsSection,
      view: (
        <TopItemsSection
          items={topItems}
          analytics={topItemsSection.data?.analytics ?? null}
          state={topItemsSection}
          onDismiss={dismiss}
          resultType={topItemsSection.data?.resultType}
          explanation={
            typeof topItemsSection.data?.extra?.explanation === "string"
              ? topItemsSection.data.extra.explanation
              : typeof topItemsSection.data?.extra?.guidance === "string"
                ? topItemsSection.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(topItemsSection.data?.extra?.recommendations)
              ? topItemsSection.data.extra.recommendations.filter(
                  (item): item is string =>
                    typeof item === "string" && item.trim().length > 0,
                )
              : []
          }
        />
      ),
    },
    {
      id: "staffing",
      state: staffingSection,
      view: (
        <StaffingSection
          items={staffing}
          state={staffingSection}
          onDismiss={dismiss}
          resultType={staffingSection.data?.resultType}
          explanation={
            typeof staffingSection.data?.extra?.explanation === "string"
              ? staffingSection.data.extra.explanation
              : typeof staffingSection.data?.extra?.guidance === "string"
                ? staffingSection.data.extra.guidance
                : null
          }
          recommendations={
            Array.isArray(staffingSection.data?.extra?.recommendations)
              ? staffingSection.data.extra.recommendations.filter(
                  (item): item is string => typeof item === "string",
                )
              : []
          }
        />
      ),
    },
  ];

  const orderedPeriodSections = periodSections
    .filter((section) => {
      return activeSection === "all" || section.id === activeSection;
    })
    .sort((a, b) => {
      const order = (section: (typeof periodSections)[number]) => {
        const hasDataWithItems = section.state.data
          ? Array.isArray(section.state.data.items)
            ? section.state.data.items.length > 0
            : false
          : false;

        if (hasDataWithItems) {
          const generatedAt = section.state.data?.generatedAt;
          const timestamp = generatedAt
            ? Date.parse(generatedAt)
            : Number.POSITIVE_INFINITY;

          return [
            0,
            Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp,
          ];
        }

        if (section.state.isFetching) return [1, 0];
        if (section.state.isError) return [2, 0];

        return [3, 0];
      };

      const [aGroup, aTime] = order(a);
      const [bGroup, bTime] = order(b);

      return aGroup - bGroup || aTime - bTime;
    });

  const generateMissing = async () => {
    if (!isAdmin) {
      toast.error("Only the business admin can generate insights.");
      return;
    }

    if (!periodId || missing.length === 0) return;

    let result;

    try {
      result = await generation.run(missing);
    } finally {
      await keyStatus.refetch();
    }

    if (!result) return;

    const made = result.total - result.failed.length;

    if (result.failed.length === 0) {
      toast.success(`${made} section${made === 1 ? "" : "s"} generated.`);
    } else {
      toast.error(
        `${made} of ${result.total} generated. ${result.failed.length} failed — each card says why.`,
      );
    }
  };

  const [showControls, setShowControls] = useState(true);

  if (needsKey) {
    return <AiKeyRequiredNotice />;
  }

  return (
    <div className="flex relative flex-col gap-3">
      <ProviderMarkDefs />

      <PeriodSelector
        kind={kind}
        periodId={periodId}
        onChange={(next) => {
          const params = new URLSearchParams(searchParams.toString());

          params.set("kind", next.kind);
          params.set("period", next.periodId);

          router.push(`?${params.toString()}`, { scroll: false });

          setChosenId(next.periodId);
          setDismissed(new Set());
          setShortlisted(new Set());
        }}
        showControls={showControls}
        onToggleControls={() => setShowControls((prev) => !prev)}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
      />

      <div
        aria-hidden={!showControls}
        className={`
          grid transition-[grid-template-rows,opacity]
          duration-400 ease-in-out
          motion-reduce:transition-none
          ${
            showControls
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }
        `}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={`
              flex flex-col gap-1
              transition-transform duration-400 ease-in-out
              motion-reduce:transition-none
              ${showControls ? "translate-y-0" : "-translate-y-2"}
            `}
          >
            {generation.progress && (
              <div
                role="status"
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-[12px] text-[#3c4043] dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-[#e8ecf4]"
              >
                {generation.isRunning && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-blue-300"
                    aria-hidden
                  />
                )}

                <span>
                  {generation.progress.done} of {generation.progress.total}{" "}
                  sections
                  {period ? ` for ${period.label}` : ""}
                  {generation.isRunning ? " — generating…" : " generated."}
                </span>

                {generation.progress.failed.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    {generation.progress.failed.length} failed
                  </span>
                )}
              </div>
            )}

            {!isAdmin && missing.length > 0 && !insights.isLoading && (
              <p className="text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
                Only the business admin can generate insights.
              </p>
            )}

            <PeriodProgressVisualizer
              periodLabel={period?.label}
              isLoading={insights.isLoading || periodList.isLoading}
              isGenerating={generation.isRunning}
              storedSections={stored}
              missingSections={missing}
              progress={generation.progress}
              canGenerate={isAdmin && !needsKey}
              festivalPrepProgress={{
                isFetching: festivalPrep.isFetching,
                isError: festivalPrep.isError,
                hasData: Boolean(festivalPrep.data),
                itemCount: festivalPrep.data?.items.length ?? 0,
              }}
              onGenerate={() => void generateMissing()}
            />

            <PeriodPricesNote period={period} />
          </div>
        </div>
      </div>

      <PeriodLabelProvider
        value={
          period
            ? {
                label: period.label,
                previousLabel: period.previous?.label,
              }
            : null
        }
      >
        <div className="mt-4 flex flex-col gap-2">
          {orderedPeriodSections.map(({ id, view }) => (
            <div key={id}>
              <ChartErrorBoundary>{view}</ChartErrorBoundary>
              <div className="my-6 border-t border-gray-200 dark:border-white/10" />
            </div>
          ))}
        </div>
      </PeriodLabelProvider>

      {(activeSection === "all" || activeSection === "festival-prep") && (
        <ChartErrorBoundary>
          <FestivalPrepSection
            items={festivals}
            state={festivalPrep}
            onDismiss={dismiss}
            products={products}
            productsLoading={productsLoading}
            date={festivalPrep.data?.date ?? ""}
            promptVersion={festivalPrep.data?.promptVersion ?? ""}
          />
        </ChartErrorBoundary>
      )}

      {pendingSuggestionStatus && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-400/25 dark:bg-amber-400/10"
        >
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-amber-900 dark:text-amber-200">
              {pendingSuggestionStatus.entityType === "product"
                ? "Product created successfully"
                : "Add-on created successfully"}
            </p>

            <p className="mt-0.5 text-[12px] text-amber-800 dark:text-amber-300">
              Couldn&rsquo;t save the Added status for &ldquo;
              {pendingSuggestionStatus.itemName}&rdquo;. Retry without creating
              another{" "}
              {pendingSuggestionStatus.entityType === "product"
                ? "product"
                : "add-on"}
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => void retrySuggestionStatus()}
            disabled={markSuggestionAdded.isPending}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-[12px] font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {markSuggestionAdded.isPending && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Retry status update
          </button>
        </div>
      )}

      {selectedNoSalesOffer && !noSalesOfferDialogOpen && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-400/25 dark:bg-amber-400/10"
        >
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-amber-900 dark:text-amber-200">
              {pendingNoSalesOfferId
                ? "Offer created successfully"
                : "Offer setup paused"}
            </p>

            <p className="mt-0.5 text-[12px] text-amber-800 dark:text-amber-300">
              {pendingNoSalesOfferId
                ? `The offer for "${selectedNoSalesOffer.item.productName}" was created, but its insight action has not been recorded. Retry without creating another offer.`
                : `Continue setting up the offer for "${selectedNoSalesOffer.item.productName}".`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleResumeNoSalesOffer}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-[12px] font-semibold text-white transition hover:bg-amber-700"
          >
            {pendingNoSalesOfferId
              ? "Retry action tracking"
              : "Resume offer setup"}
          </button>
        </div>
      )}

      {selectedNoSalesOffer && (
        <CreateInsightOfferDialog
          open={noSalesOfferDialogOpen}
          onClose={handleCloseNoSalesOfferDialog}
          itemName={selectedNoSalesOffer.item.productName}
          productId={selectedNoSalesOffer.item.productId}
          variantId={selectedNoSalesOffer.item.variantId}
          offer={selectedNoSalesOffer.action.offer!}
          pendingOfferId={pendingNoSalesOfferId}
          onOfferCreated={setPendingNoSalesOfferId}
          onCompleted={handleNoSalesOfferCompleted}
        />
      )}

      {selectedNoSalesPricing && noSalesPricingDialogOpen && (
        <PriceChangingModal
          open={Boolean(selectedNoSalesPricing && noSalesPricingDialogOpen)}
          productName={selectedNoSalesPricing?.item.productName ?? ""}
          variantName={selectedNoSalesPricing?.item.variantName}
          currentPrice={selectedNoSalesPricing?.item.price ?? ""}
          suggestedPrice={Number(
            selectedNoSalesPricing.action.suggestedPrice ?? 0,
          )}
          value={noSalesNewPrice}
          onChange={setNoSalesNewPrice}
          onApply={handleApplyNoSalesPrice}
          onClose={() => setNoSalesPricingDialogOpen(false)}
          isLoading={isUpdatingNoSalesPrice}
          pendingCompletion={Boolean(pendingNoSalesPricingCompletion)}
        />
      )}

      <ProductDetailModal
        open={!!viewingProduct}
        onClose={() => setViewingProduct(null)}
        product={viewingProduct}
      />

      <ProductFormModal
        open={productModalOpen}
        onClose={() => {
          setProductModalOpen(false);
          setSelectedMenuSuggestion(null);
        }}
        initialValues={productInitialValues}
        limitReached={atLimit}
        onSuccess={(product) => {
          void handleProductCreated(product);
        }}
      />

      <EditAddonModal
        open={addonModalOpen}
        onOpenChange={(open) => {
          setAddonModalOpen(open);

          if (!open) {
            setSelectedMenuSuggestion(null);
            setAddonForm({ ...emptyAddonForm });
          }
        }}
        editTarget={null}
        form={addonForm}
        onFormChange={setAddonForm}
        onSave={() => void handleAddonCreated()}
        isPending={createAddonMutation.isPending}
      />
    </div>
  );
}
