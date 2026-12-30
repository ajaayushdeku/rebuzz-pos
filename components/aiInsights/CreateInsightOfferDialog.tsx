"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Tag,
} from "lucide-react";

import ModalShell from "@/components/ui/ModalShell";
import { OFFER_CREATION_STEP_TONES } from "./offerCreationStepStyles";
import { OfferFormProvider, useOfferForm } from "@/providers/OfferFormContext";

import OfferDeal from "@/components/offers/OfferDeal";
import OfferConditions from "@/components/offers/OfferConditions";
import OfferWhenItRuns from "@/components/offers/OfferWhenItRuns";
import OfferPromoCode from "@/components/offers/OfferPromoCode";
import OfferPhonePreview from "@/components/offers/OfferPhonePreview";

type InsightOfferType =
  | "percentage"
  | "flat_amount"
  | "buy_one_get_one"
  | "free_item"
  | "bundle";

type InsightOffer = {
  type: InsightOfferType | string;
  value: number | null;
  productIds?: string[];
  buyQuantity?: number | null;
  getQuantity?: number | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  itemName: string;
  productId?: string;
  variantId?: string | null;
  offer: InsightOffer;
  pendingOfferId?: string | null;
  onOfferCreated: (offerId: string) => void;
  onCompleted: (offerId: string) => Promise<void> | void;
};

const STEPS = [
  {
    title: "Offer details",
    description: "Choose the offer and conditions",
  },
  {
    title: "Schedule",
    description: "Choose when it runs",
  },
  {
    title: "Review",
    description: "Review and create your offer",
  },
];

function getDefaultOfferDates() {
  const start = new Date();
  const end = new Date(start);

  end.setDate(end.getDate() + 6);

  const toDateString = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  return {
    startDate: toDateString(start),
    endDate: toDateString(end),
  };
}

function getDealConfig(offer: InsightOffer) {
  switch (offer.type) {
    case "percentage":
      return {
        discountKind: "percentage",
        type: "percent" as const,
        offerScope: "order" as const,
      };

    case "flat_amount":
      return {
        discountKind: "rupee",
        type: "amount" as const,
        offerScope: "order" as const,
      };

    case "buy_one_get_one":
      return {
        discountKind: "bogo",
        type: "bogo" as const,
        offerScope: "product" as const,
      };

    case "free_item":
      return {
        discountKind: "free-item",
        type: "freeItem" as const,
        offerScope: "order" as const,
      };

    default:
      return null;
  }
}

function createPromoCode(itemName: string) {
  const normalized = itemName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);

  return `${normalized || "SPECIAL"}${Math.floor(100 + Math.random() * 900)}`;
}

function InsightOfferForm({
  open,
  onClose,
  itemName,
  productId,
  variantId,
  offer,
  pendingOfferId,
  onOfferCreated,
  onCompleted,
}: Props) {
  const { patchForm, handleSave, isSaving } = useOfferForm();

  const initialized = useRef(false);

  const [activeStep, setActiveStep] = useState(pendingOfferId ? 2 : 0);
  const [offerId, setOfferId] = useState<string | null>(pendingOfferId ?? null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  const dealConfig = useMemo(() => getDealConfig(offer), [offer]);

  // Keep the locally held ID synchronized with the parent.
  useEffect(() => {
    if (pendingOfferId) {
      setOfferId(pendingOfferId);
      setActiveStep(2);
    }
  }, [pendingOfferId]);

  // Prefill the offer form once for this insight suggestion.
  useEffect(() => {
    if (!open) {
      initialized.current = false;
      return;
    }

    if (initialized.current || !dealConfig || pendingOfferId) return;

    initialized.current = true;

    const dates = getDefaultOfferDates();
    const code = createPromoCode(itemName);

    const bogoProductIds =
      offer.type === "buy_one_get_one"
        ? offer.productIds?.length
          ? offer.productIds
          : productId
            ? [productId]
            : []
        : [];

    const productItems = bogoProductIds.map((id) => ({
      productId: id,
      variantId: null,
    }));

    patchForm({
      name: `${itemName} suggested offer`,
      discountKind: dealConfig.discountKind,
      type: dealConfig.type,
      offerScope: dealConfig.offerScope,
      isUiOnlyOffer: false,

      value: offer.type === "buy_one_get_one" ? 0 : (offer.value ?? 0),

      freeProduct: offer.type === "free_item" ? (productId ?? "") : "",
      freeProductVariantId:
        offer.type === "free_item" ? (variantId ?? undefined) : undefined,

      items: offer.type === "buy_one_get_one" ? productItems : [],
      productItems: [],

      rewardProduct: "",
      rewardProductVariantId: undefined,
      rewardType: "percent",
      rewardValue: 0,

      minSpend: 100,
      perCustomerLimit: 10,
      maxCap: 0,

      startDate: dates.startDate,
      endDate: dates.endDate,
      startTime: "00:00",
      endTime: "23:59",

      repeatingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      activeHours: "all-day",

      code,
      enabled: true,

      audience: "all",
      audienceTierId: "",
      festival: "",
      customFestival: "",
    });

    setActiveStep(0);
    setCompletionError(null);
  }, [
    open,
    dealConfig,
    offer,
    itemName,
    productId,
    variantId,
    pendingOfferId,
    patchForm,
  ]);
  const handleCompleteAction = async (id: string) => {
    if (isCompleting) return;

    setIsCompleting(true);
    setCompletionError(null);

    try {
      await onCompleted(id);
      onClose();
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : "Unable to complete the AI action. Please retry.",
      );
    } finally {
      setIsCompleting(false);
    }
  };

  const handleCreateOffer = async () => {
    if (offerId) {
      await handleCompleteAction(offerId);
      return;
    }

    if (activeStep !== STEPS.length - 1 || isSaving) return;

    setCompletionError(null);

    try {
      const created = await handleSave();

      if (!created?._id) {
        setCompletionError("The offer could not be created. Please try again.");
        return;
      }

      const id = String(created._id);

      setOfferId(id);
      setActiveStep(STEPS.length - 1);
      onOfferCreated(id);
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : "Unable to create the offer. Please try again.",
      );
    }
  };

  const goBack = () => {
    setActiveStep((current) => Math.max(0, current - 1));
  };

  const goNext = () => {
    setActiveStep((current) => Math.min(STEPS.length - 1, current + 1));
  };

  const busy = isSaving || isCompleting;
  const isLastStep = activeStep === STEPS.length - 1;
  const progress = (activeStep / (STEPS.length - 1)) * 100;

  if (!dealConfig) {
    return (
      <ModalShell
        variant="drawer"
        open={open}
        onClose={onClose}
        title="Suggested offer"
        subtitle="Explore the promotion recommended by AI."
        icon={Tag}
        iconColor="text-emerald-600 dark:text-emerald-300"
        iconBgColor="bg-emerald-50 dark:bg-emerald-400/10"
        maxWidth="max-w-xl"
        bodyMaxHeight="max-h-[68vh]"
        busy={busy}
      >
        <div className="space-y-5 ">
          {/* AI recommendation card */}
          <div className="relative isolate overflow-hidden rounded-2xl border border-[#dce6f5] bg-gradient-to-br from-[#f0f5ff] via-white to-[#edf9f4] p-4 sm:p-5 dark:border-white/10 dark:from-[#1b2940] dark:via-[#171e2b] dark:to-[#172e2a]">
            {/* Decorative background */}
            <div className="pointer-events-none absolute -right-10 -top-12 -z-10 size-40 rounded-full bg-blue-300/20 blur-3xl dark:bg-blue-400/10" />
            <div className="pointer-events-none absolute -bottom-12 -left-10 -z-10 size-36 rounded-full bg-emerald-300/20 blur-3xl dark:bg-emerald-400/10" />

            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e3fa] bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#244074] shadow-sm dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300">
                <Tag size={12} />
                AI recommendation
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
                <AlertCircle size={12} />
                Not available
              </span>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#244074] shadow-sm dark:border-white/10 dark:bg-white/[0.06] dark:text-blue-300 sm:size-14">
                <Tag size={24} />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-[#8996aa]">
                  Recommended promotion for
                </p>
                <h3 className="mt-1 break-words text-lg font-extrabold leading-tight text-gray-900 dark:text-white sm:text-xl">
                  {itemName}
                </h3>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/80 bg-white/70 p-3.5 dark:border-white/10 dark:bg-black/10">
              <p className="text-xs leading-5 text-gray-600 dark:text-[#bdc8d9]">
                AI identified an opportunity to promote this item using a{" "}
                <span className="font-bold capitalize text-[#244074] dark:text-blue-300">
                  {offer.type.replace(/_/g, " ")}
                </span>{" "}
                offer. However, this promotion type isn&rsquo;t currently
                supported by the POS offer builder.
              </p>
            </div>
          </div>

          {/* Suggestion details */}
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Suggestion overview
                </h3>
                <p className="mt-0.5 text-[11px] text-gray-500 dark:text-[#8996aa]">
                  Details provided by the AI recommendation
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#244074]/[0.06] text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
                <CheckCircle2 size={16} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Offer type */}
              <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-white/10 dark:bg-[#171e2b]">
                <div className="flex items-center gap-2 text-gray-500 dark:text-[#8996aa]">
                  <Tag size={14} />
                  <span className="text-[11px] font-medium">
                    Promotion type
                  </span>
                </div>
                <p className="mt-2 break-words text-sm font-bold capitalize text-gray-900 dark:text-white">
                  {offer.type.replace(/_/g, " ")}
                </p>
              </div>

              {/* Suggested value */}
              {offer.value !== null && offer.value !== undefined && (
                <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-white/10 dark:bg-[#171e2b]">
                  <div className="flex items-center gap-2 text-gray-500 dark:text-[#8996aa]">
                    <Tag size={14} />
                    <span className="text-[11px] font-medium">
                      Suggested value
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold tabular-nums text-gray-900 dark:text-white">
                    {offer.value}
                  </p>
                </div>
              )}

              {/* Associated products */}
              {(offer.productIds?.length ?? 0) > 0 && (
                <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-white/10 dark:bg-[#171e2b] sm:col-span-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-gray-500 dark:text-[#8996aa]">
                      <Tag size={14} />
                      <span className="text-[11px] font-medium">
                        Associated products
                      </span>
                    </div>
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
                      {offer.productIds!.length}{" "}
                      {offer.productIds!.length === 1 ? "product" : "products"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Availability explanation and next step */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-400/15 dark:bg-amber-400/[0.05]">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                <AlertCircle size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                  Why can&rsquo;t I create this offer?
                </h4>
                <p className="mt-1 text-xs leading-5 text-gray-600 dark:text-[#a9b4c7]">
                  The current offer builder doesn&rsquo;t support this promotion
                  type yet. Your AI recommendation is still available for
                  reference.
                </p>

                <div className="mt-3 flex items-start gap-2 border-t border-amber-200/70 pt-3 dark:border-amber-400/15">
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300"
                  />
                  <p className="text-xs leading-5 text-gray-700 dark:text-[#c3ccdc]">
                    <span className="font-bold">What you can do:</span> Visit
                    the Offers section to create a similar promotion using a
                    supported offer type.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      variant="drawer"
      open={open}
      onClose={onClose}
      title="Create suggested offer"
      subtitle={`Create an offer suggested for ${itemName}.`}
      icon={Tag}
      iconColor="text-emerald-600 dark:text-emerald-300"
      iconBgColor="bg-emerald-50 dark:bg-emerald-400/10"
      maxWidth="max-w-5xl"
      bodyMaxHeight="max-h-[68vh]"
      busy={busy}
      footer={
        <div className="space-y-3">
          {completionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200"
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0" />

              <div>
                <p className="font-semibold">
                  The offer was created, but the insight wasn&rsquo;t updated.
                </p>

                <p className="mt-1">{completionError}</p>

                <p className="mt-1">
                  Retry the update below. Your existing offer will not be
                  created again.
                </p>
              </div>
            </div>
          )}

          {offerId && !completionError && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 size={15} />
              Offer created. Updating the insight...
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              {!offerId && activeStep > 0 && (
                <button
                  type="button"
                  onClick={goBack}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-gray-100 disabled:opacity-50 dark:text-[#c3ccdc] dark:hover:bg-white/10"
                >
                  <ChevronLeft size={16} />
                  Back
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={
                offerId
                  ? () => handleCompleteAction(offerId)
                  : isLastStep
                    ? handleCreateOffer
                    : goNext
              }
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}

              {isSaving
                ? "Creating offer..."
                : isCompleting
                  ? "Updating insight..."
                  : offerId
                    ? "Retry insight update"
                    : isLastStep
                      ? "Create offer"
                      : "Continue"}

              {!busy && !offerId && !isLastStep && <ChevronRight size={16} />}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Progress section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Step {activeStep + 1} of {STEPS.length}
              </p>

              <p className="mt-0.5 text-xs text-gray-500 dark:text-[#8996aa]">
                {STEPS[activeStep].description}
              </p>
            </div>

            <span className="text-xs font-semibold tabular-nums text-gray-500 dark:text-[#8996aa]">
              {Math.round(progress)}% complete
            </span>
          </div>

          {/* Progress bar */}
          <div
            className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
            role="progressbar"
            aria-label="Offer creation progress"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={activeStep + 1}
          >
            <div
              className="h-full rounded-full bg-blue-500 transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Step indicators */}
          <div className="grid grid-cols-3 gap-2">
            {STEPS.map((step, index) => {
              const isActive = activeStep === index;
              const isComplete = activeStep > index;
              const tone = OFFER_CREATION_STEP_TONES[index];

              return (
                <button
                  key={step.title}
                  type="button"
                  disabled={busy || !!offerId}
                  onClick={() => setActiveStep(index)}
                  className="group flex min-w-0 items-center gap-2 text-left disabled:cursor-default"
                >
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      isComplete
                        ? tone.complete
                        : isActive
                          ? tone.active
                          : tone.upcoming
                    }`}
                  >
                    {isComplete ? <CheckCircle2 size={15} /> : index + 1}
                  </span>

                  <span
                    className={`truncate text-xs font-semibold transition ${
                      isActive || isComplete
                        ? tone.label
                        : "text-gray-400 dark:text-[#748197]"
                    }`}
                  >
                    {step.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step content */}
        {offerId ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50/60 px-6 py-8 text-center dark:border-emerald-400/20 dark:bg-emerald-400/5">
            {completionError ? (
              <>
                <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
                  <AlertCircle size={23} />
                </div>

                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Your offer is already created
                </h3>

                <p className="mt-1.5 max-w-sm text-xs leading-5 text-gray-600 dark:text-[#aab6c9]">
                  Only the insight update needs to be retried. Your offer
                  won&rsquo;t be duplicated.
                </p>
              </>
            ) : (
              <>
                <Loader2
                  size={25}
                  className="mb-3 animate-spin text-emerald-600 dark:text-emerald-300"
                />

                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Finishing up your offer
                </h3>

                <p className="mt-1.5 text-xs text-gray-600 dark:text-[#aab6c9]">
                  Updating your insight...
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="min-w-0">
            {activeStep === 0 && (
              <div className="space-y-5">
                <OfferDeal />
                <OfferConditions />
              </div>
            )}

            {activeStep === 1 && <OfferWhenItRuns />}

            {activeStep === 2 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <OfferPromoCode />
                <OfferPhonePreview />
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export default function CreateInsightOfferDialog(props: Props) {
  return (
    <OfferFormProvider>
      <InsightOfferForm {...props} />
    </OfferFormProvider>
  );
}
