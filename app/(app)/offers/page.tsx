"use client";

import { useEffect, useState } from "react";
import { Check, ListChecks, Smartphone } from "lucide-react";

import { cn } from "@/lib/utils";
import { OfferFormProvider, useOfferForm } from "@/providers/OfferFormContext";
import { consumeOfferCreationDraft } from "@/lib/offers/offerCreationDraft";

import OfferDeal from "@/components/offers/OfferDeal";
import OfferConditions from "@/components/offers/OfferConditions";
import OfferWhenItRuns from "@/components/offers/OfferWhenItRuns";
import OfferPromoCode from "@/components/offers/OfferPromoCode";
import OfferPhonePreview from "@/components/offers/OfferPhonePreview";
import OfferFooterActions from "@/components/offers/OfferFooterActions";
import PageHeader from "@/components/ui/PageHeader";

import { useProductsList } from "@/hooks/useProductsList";
import { getVariants, variantLabel } from "@/lib/productVariants";
import type { Product } from "@/lib/types/product";
import type { OfferWizardStep } from "@/providers/OfferFormContext";
import OfferReview from "@/components/offers/OfferReview";

const VIEWS = [
  { id: "build" as const, label: "Build offer", icon: ListChecks },
  { id: "preview" as const, label: "Preview", icon: Smartphone },
];

const STEPS: {
  id: OfferWizardStep;
  label: string;
}[] = [
  { id: 1, label: "The Deal" },
  { id: 2, label: "Conditions" },
  { id: 3, label: "When It Runs" },
  { id: 4, label: "Promo Code" },
  { id: 5, label: "Review" },
];

function getDefaultOfferDates() {
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const toLocalDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  return {
    startDate: toLocalDate(start),
    endDate: toLocalDate(end),
  };
}

type FestivalOfferDetails = {
  discountKind: "percentage" | "rupee" | "bogo" | "free-item";
  type: "percent" | "amount" | "bogo" | "freeItem";
  value: number;
};

function parseFestivalOfferIdea(idea: string): FestivalOfferDetails {
  const normalized = idea.toLowerCase().trim();

  if (
    /\bbogo\b/.test(normalized) ||
    /\bbuy\s*1\s*get\s*1\b/.test(normalized) ||
    /\bbuy\s+one\s+get\s+one\b/.test(normalized)
  ) {
    return { discountKind: "bogo", type: "bogo", value: 0 };
  }

  if (
    (/\bfree\b|\bcomplimentary\b/.test(normalized) ||
      /निःशुल्क|निशुल्क|मुफ्त/.test(normalized)) &&
    !/\bfree\s+delivery\b/.test(normalized)
  ) {
    return { discountKind: "free-item", type: "freeItem", value: 0 };
  }

  const percentageMatch = normalized.match(/(\d+(?:\.\d+)?)\s*%/);

  if (percentageMatch) {
    return {
      discountKind: "percentage",
      type: "percent",
      value: Number(percentageMatch[1]),
    };
  }

  const amountMatch =
    normalized.match(/(?:rs\.?|npr|रु\.?)\s*([\d,]+(?:\.\d+)?)/i) ??
    normalized.match(/([\d,]+(?:\.\d+)?)\s*(?:rs\.?|rupees?|npr)\b/i);

  if (amountMatch) {
    return {
      discountKind: "rupee",
      type: "amount",
      value: Number(amountMatch[1].replace(/,/g, "")),
    };
  }

  return {
    discountKind: "percentage",
    type: "percent",
    value: 0,
  };
}

function normalizeProductName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .sort()
    .join(" ");
}

function findSuggestedFreeProduct(
  idea: string,
  products: Product[],
): { productId: string; variantId?: string } | null {
  const suggestedName = idea
    .trim()
    .replace(/^\s*(?:offer\s*:\s*)?/i, "")
    .replace(
      /^\s*(?:(?:get|enjoy|receive|claim)\s+)?(?:a|an|one)?\s*(?:free|complimentary)\s+/i,
      "",
    )
    .replace(/\s+(?:with|for|on|when|after|upon|above|over|per)\b.*$/i, "")
    .trim();

  if (!suggestedName) return null;

  const normalizedSuggestion = normalizeProductName(suggestedName);

  if (!normalizedSuggestion) return null;

  const matches: { productId: string; variantId?: string }[] = [];

  for (const product of products) {
    const variants = getVariants(product);

    if (variants.length === 0) {
      if (normalizeProductName(product.name) === normalizedSuggestion) {
        matches.push({ productId: product.id });
      }

      continue;
    }

    for (const variant of variants) {
      const isAvailable = variant.isAvailable && (variant.inStock ?? 0) > 0;

      if (!isAvailable) continue;

      const variantName = `${product.name} ${variantLabel(variant)}`;

      if (normalizeProductName(variantName) === normalizedSuggestion) {
        matches.push({
          productId: product.id,
          variantId: variant.id,
        });
      }
    }
  }

  return matches.length === 1 ? matches[0] : null;
}

function OfferProgress({
  currentStep,
  furthestStep,
  onStepClick,
}: {
  currentStep: OfferWizardStep;
  furthestStep: OfferWizardStep;
  onStepClick: (step: OfferWizardStep) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#e8eaed] bg-white p-3 dark:border-white/10 dark:bg-[#171e2b] sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#202124] dark:text-[#e8ecf4]">
            Create your offer
          </p>
          <p className="mt-0.5 text-xs text-[#80868b] dark:text-[#9ba8bb]">
            Step {currentStep} of {STEPS.length}
          </p>
        </div>

        <span className="text-xs font-medium text-[#5f6368] dark:text-[#aab6c8]">
          {Math.round((currentStep / STEPS.length) * 100)}% complete
        </span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#edf0f4] dark:bg-white/10">
        <div
          className="h-full rounded-full bg-[#244074] transition-all duration-300 dark:bg-blue-400"
          style={{
            width: `${(currentStep / STEPS.length) * 100}%`,
          }}
        />
      </div>

      <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2">
        {STEPS.map((step) => {
          const isActive = currentStep === step.id;
          const isCompleted = step.id < currentStep;
          const isReachable = step.id <= furthestStep;

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => {
                if (isReachable) onStepClick(step.id);
              }}
              disabled={!isReachable}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "group flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2 transition-colors",
                isReachable
                  ? "cursor-pointer hover:bg-[#f5f7fa] dark:hover:bg-white/5"
                  : "cursor-not-allowed opacity-45",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                  isActive &&
                    "border-[#244074] bg-[#244074] text-white dark:border-blue-400 dark:bg-blue-400 dark:text-[#101827]",
                  isCompleted && "border-emerald-600 bg-emerald-600 text-white",
                  !isActive &&
                    !isCompleted &&
                    "border-[#dadce0] bg-white text-[#80868b] dark:border-white/15 dark:bg-white/5 dark:text-[#9ba8bb]",
                )}
              >
                {isCompleted ? <Check size={15} strokeWidth={2.5} /> : step.id}
              </span>

              <span
                className={cn(
                  "w-full truncate text-center text-[10px] font-medium sm:text-xs",
                  isActive
                    ? "text-[#244074] dark:text-blue-300"
                    : isCompleted
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-[#80868b] dark:text-[#9ba8bb]",
                )}
              >
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OfferBuilder() {
  const [view, setView] = useState<"build" | "preview">("build");
  const [currentStep, setCurrentStep] = useState<OfferWizardStep>(1);
  const [furthestStep, setFurthestStep] = useState<OfferWizardStep>(1);

  const { patchForm } = useOfferForm();
  const { data: products = [], isLoading: productsLoading } = useProductsList();

  useEffect(() => {
    // Wait for inventory before consuming the draft so festival offers
    // can attempt to match their suggested free item.
    if (productsLoading) return;

    const draft = consumeOfferCreationDraft();

    if (!draft) return;

    const dates = getDefaultOfferDates();

    const commonDefaults = {
      minSpend: 100,
      perCustomerLimit: 10,
      maxCap: 0,
      audience: "all" as const,
      audienceTierId: "",
      repeatingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      startTime: "10:00",
      endTime: "22:00",
      activeHours: "all-day" as const,
      code: "",
      enabled: true,
    };

    if (draft.source === "festival") {
      const idea = draft.offerIdea?.trim();
      const details = parseFestivalOfferIdea(idea || "");

      const matchedFreeProduct =
        details.discountKind === "free-item"
          ? findSuggestedFreeProduct(idea || "", products)
          : null;

      patchForm({
        ...commonDefaults,
        name: idea ? `${draft.label} - ${idea}` : `${draft.label} offer`,
        discountKind: details.discountKind,
        type: details.type,
        value: details.value,
        festival: draft.festivalId ?? "",
        customFestival: draft.festivalId ? "" : draft.label,
        startDate: draft.startDate,
        endDate: draft.endDate,
        freeProduct: matchedFreeProduct?.productId ?? "",
        freeProductVariantId: matchedFreeProduct?.variantId,
        items: [],
        code: draft.suggestedCode,
      });

      return;
    }

    if (draft.source === "slow-item") {
      if (draft.move === "freebie") {
        patchForm({
          ...commonDefaults,
          ...dates,
          name: `${draft.productName} free-item offer`,
          discountKind: "free-item",
          type: "freeItem",
          value: 0,
          freeProduct: draft.productId,
          freeProductVariantId: undefined,
          items: [],
          festival: "",
          customFestival: "",
          code: draft.suggestedCode,
        });

        return;
      }

      patchForm({
        ...commonDefaults,
        ...dates,
        name: `Special offer for ${draft.productName}`,
        discountKind: "percentage",
        type: "percent",
        value: 0,
        freeProduct: "",
        freeProductVariantId: undefined,
        items: [],
        festival: "",
        customFestival: "",
        code: draft.suggestedCode,
      });
    }
  }, [patchForm, products, productsLoading]);

  const goToStep = (step: OfferWizardStep) => {
    setCurrentStep(step);
    setView("build");
  };

  const goBack = () => {
    if (currentStep === 1) return;

    setCurrentStep((previous) => (previous - 1) as OfferWizardStep);
  };

  const goContinue = () => {
    if (currentStep === 5) return;

    const nextStep = (currentStep + 1) as OfferWizardStep;

    setCurrentStep(nextStep);
    setFurthestStep(
      (previous) => Math.max(previous, nextStep) as OfferWizardStep,
    );
  };

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return <OfferDeal />;

      case 2:
        return <OfferConditions />;

      case 3:
        return <OfferWhenItRuns />;

      case 4:
        return <OfferPromoCode />;

      case 5:
        return <OfferReview />;

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-surface-page px-4 py-5 sm:px-6 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        <PageHeader
          title="Create an offer"
          subtitle="Create your offer and preview how customers will see it."
          spaceBelow={false}
          actionWidth="w-fit sm:w-full"
          actions={
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1 sm:rounded-xl xl:hidden dark:bg-white/10">
              {VIEWS.map(({ id, label, icon: Icon }) => {
                const active = view === id;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setView(id)}
                    aria-pressed={active}
                    className={cn(
                      "flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors sm:px-4",
                      active
                        ? "bg-background text-foreground shadow-sm dark:bg-white/15 dark:text-[#e8ecf4] dark:shadow-none"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden sm:block">{label}</span>
                  </button>
                );
              })}
            </div>
          }
        />

        <div className="grid grid-cols-1 items-start gap-6 pt-4 xl:grid-cols-[minmax(0,1fr)_350px]">
          {/* Wizard */}
          <div
            className={cn(
              "mt-2 min-w-0 space-y-5 xl:block",
              view === "build" || "hidden",
            )}
          >
            <OfferProgress
              currentStep={currentStep}
              furthestStep={furthestStep}
              onStepClick={goToStep}
            />

            <div key={currentStep} className="min-w-0">
              {renderCurrentStep()}
            </div>

            <OfferFooterActions
              currentStep={currentStep}
              onBack={goBack}
              onContinue={goContinue}
            />
          </div>

          {/* Phone preview */}
          <div
            className={cn(
              "mt-2 min-w-0 xl:sticky xl:top-4 xl:block",
              view === "preview" || "hidden",
            )}
          >
            <OfferPhonePreview />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CreateOfferPage() {
  return (
    <OfferFormProvider>
      <OfferBuilder />
    </OfferFormProvider>
  );
}
