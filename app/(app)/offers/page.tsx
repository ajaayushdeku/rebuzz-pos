"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, ListChecks, Smartphone } from "lucide-react";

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
  const [isCollapsed, setIsCollapsed] = useState(false);

  const progress = Math.round(((currentStep - 1) / (STEPS.length - 1)) * 100);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[#dce5f3]",
        "bg-gradient-to-br from-white via-[#f8faff] to-[#eef4ff]",
        "shadow-[0_4px_20px_rgba(36,64,116,0.06)]",
        "transition-all duration-300",
        "dark:border-white/10 dark:from-[#192438] dark:via-[#172235] dark:to-[#1b2b45]",
      )}
    >
      {/* Decorative background accents */}
      <div className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-blue-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 left-1/3 h-32 w-32 rounded-full bg-indigo-400/10 blur-3xl" />

      <div className="relative p-3.5 sm:p-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          {/* Title */}
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#244074] to-[#4268a5] text-white shadow-[0_3px_10px_rgba(36,64,116,0.2)] dark:from-blue-400 dark:to-blue-300 dark:text-[#101827]">
              <ListChecks size={17} strokeWidth={2.2} />
            </span>

            <div className="min-w-0">
              <p className="text-[15px] font-bold tracking-tight text-[#202124] dark:text-[#e8ecf4]">
                Build your offer
              </p>

              <p className="mt-0.5 truncate text-[11px] font-medium text-[#8290a4] dark:text-[#9ba8bb]">
                {isCollapsed
                  ? `Step ${currentStep} of ${STEPS.length} · ${
                      STEPS.find((step) => step.id === currentStep)?.label
                    }`
                  : "A few quick steps to get your offer ready"}
              </p>
            </div>
          </div>

          {/* Progress display + collapse toggle */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Animated progress display */}
            <div className="relative grid h-[56px] place-items-center">
              {/* Expanded: Circular progress badge */}
              <div
                className={cn(
                  "absolute right-0 flex h-[56px] bg-red-300 items-center gap-2.5 overflow-hidden rounded-2xl border border-[#dce5f3] bg-white/90 px-3 py-2 shadow-[0_2px_8px_rgba(36,64,116,0.04)]",
                  "transition-all duration-300 ease-in-out",
                  "dark:border-white/10 dark:bg-white/[0.04]",
                  isCollapsed
                    ? "pointer-events-none w-0 scale-90 border-transparent px-0 opacity-0"
                    : "w-[130px] scale-100 opacity-100",
                )}
                aria-hidden={isCollapsed}
              >
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#edf3ff] dark:bg-blue-400/10">
                  <svg
                    viewBox="0 0 36 36"
                    className="h-9 w-9 -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="18"
                      cy="18"
                      r="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="text-[#dce5f3] dark:text-white/10"
                    />

                    <circle
                      cx="18"
                      cy="18"
                      r="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 14}
                      strokeDashoffset={
                        2 * Math.PI * 14 - (progress / 100) * (2 * Math.PI * 14)
                      }
                      className="text-[#244074] transition-all duration-700 ease-out dark:text-blue-300"
                    />
                  </svg>

                  <span className="absolute text-[10px] font-bold tabular-nums text-[#244074] dark:text-blue-300">
                    {progress}%
                  </span>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#8290a4] dark:text-[#9ba8bb]">
                    Step
                  </p>

                  <p className="mt-0.5 text-sm font-bold tabular-nums leading-none text-[#244074] dark:text-blue-300">
                    {String(currentStep).padStart(2, "0")}
                    <span className="mx-1 text-[#b4bfce] dark:text-white/25">
                      /
                    </span>
                    <span className="text-[#8290a4] dark:text-[#9ba8bb]">
                      {String(STEPS.length).padStart(2, "0")}
                    </span>
                  </p>
                </div>
              </div>

              {/* Collapsed: Percentage badge */}
              <div
                className={cn(
                  "absolute right-0 flex h-9 items-center justify-center rounded-lg border border-[#dce5f3] bg-white/90 px-3 text-xs font-bold tabular-nums text-[#244074] shadow-[0_2px_8px_rgba(36,64,116,0.04)]",
                  "transition-all duration-300 ease-in-out",
                  "dark:border-white/10 dark:bg-white/[0.04] dark:text-blue-300",
                  isCollapsed
                    ? "pointer-events-auto scale-100 opacity-100"
                    : "pointer-events-none scale-90 opacity-0",
                )}
                aria-hidden={!isCollapsed}
              >
                {progress}%
              </div>
            </div>

            {/* Collapse / Expand button */}
            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              aria-expanded={!isCollapsed}
              aria-label={
                isCollapsed
                  ? "Expand offer progress"
                  : "Collapse offer progress"
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#dce5f3] bg-white/80 text-[#61738e] transition-all duration-200 hover:border-[#b9cce8] hover:bg-[#edf3ff] hover:text-[#244074] active:scale-95 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#9ba8bb] dark:hover:bg-blue-400/10 dark:hover:text-blue-300"
            >
              <ChevronDown
                size={16}
                className={cn(
                  "transition-transform duration-300 ease-in-out",
                  !isCollapsed && "rotate-180",
                )}
              />
            </button>
          </div>
        </div>

        {/* Collapsed progress track */}
        <div
          className={cn(
            "grid transition-all duration-300 ease-in-out",
            isCollapsed
              ? "mt-3 grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="overflow-hidden">
            <div className="h-1.5 overflow-hidden rounded-full bg-[#dfe6f0] dark:bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#244074] via-[#4779c5] to-[#16a37a] transition-all duration-700 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Expanded step navigation */}
        <div
          className={cn(
            "grid transition-all duration-300 ease-in-out",
            isCollapsed
              ? "grid-rows-[0fr] opacity-0"
              : "mt-5 grid-rows-[1fr] opacity-100",
          )}
        >
          <div className="overflow-hidden">
            {/* Progress track */}
            <div className="relative px-2">
              {/* Track background */}
              <div className="absolute left-[10%] right-[10%] top-5 h-[3px] overflow-hidden rounded-full bg-[#dfe6f0] dark:bg-white/10">
                {/* Animated completed track */}
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#244074] via-[#4779c5] to-[#16a37a] transition-all duration-700 ease-out"
                  style={{
                    width: `${progress}%`,
                  }}
                />
              </div>

              <div className="relative grid grid-cols-5">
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
                      aria-label={`${step.label}${
                        isCompleted
                          ? ", completed"
                          : isActive
                            ? ", current step"
                            : ""
                      }`}
                      className={cn(
                        "group flex min-w-0 flex-col items-center gap-2.5 outline-none",
                        isReachable ? "cursor-pointer" : "cursor-not-allowed",
                      )}
                    >
                      {/* Step indicator */}
                      <span className="relative flex h-10 w-10 items-center justify-center">
                        {/* Active glow */}
                        {isActive && (
                          <span className="absolute inset-0 animate-ping rounded-full bg-[#4779c5]/20 [animation-duration:2.2s]" />
                        )}

                        <span
                          className={cn(
                            "relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold transition-all duration-300 ease-out",
                            isActive &&
                              "scale-110 border-[#244074] bg-[#244074] text-white shadow-[0_0_0_5px_rgba(36,64,116,0.12),0_4px_12px_rgba(36,64,116,0.25)] dark:border-blue-400 dark:bg-blue-400 dark:text-[#101827] dark:shadow-[0_0_0_5px_rgba(96,165,250,0.12)]",
                            isCompleted &&
                              "border-emerald-500 bg-emerald-500 text-white shadow-[0_3px_8px_rgba(16,185,129,0.2)]",
                            !isActive &&
                              !isCompleted &&
                              "border-[#d7dfeb] bg-white text-[#9aa6b7] group-hover:border-[#9aacc8] group-hover:text-[#61738e] dark:border-white/15 dark:bg-[#202d42] dark:text-[#8493a9] dark:group-hover:border-white/30",
                            !isReachable && "opacity-55",
                          )}
                        >
                          {isCompleted ? (
                            <Check
                              size={16}
                              strokeWidth={3}
                              className="animate-in zoom-in duration-300"
                            />
                          ) : (
                            step.id
                          )}
                        </span>
                      </span>

                      {/* Step label */}
                      <span
                        className={cn(
                          "max-w-full truncate text-center text-[10px] font-semibold transition-all duration-300 sm:text-xs",
                          isActive && "text-[#244074] dark:text-blue-300",
                          isCompleted &&
                            "text-emerald-700 dark:text-emerald-400",
                          !isActive &&
                            !isCompleted &&
                            "text-[#8b98aa] group-hover:text-[#536783] dark:text-[#8998ad] dark:group-hover:text-[#c0cde0]",
                        )}
                      >
                        {step.label}
                      </span>

                      {/* Active indicator */}
                      <span
                        className={cn(
                          "h-1 w-1 rounded-full transition-all duration-300",
                          isActive
                            ? "w-4 bg-[#244074] dark:bg-blue-400"
                            : "bg-transparent",
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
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
