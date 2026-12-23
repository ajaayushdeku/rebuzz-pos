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
    if (initialized.current) return;

    initialized.current = true;

    if (!open || !dealConfig) return;

    const dates = getDefaultOfferDates();
    const code = createPromoCode(itemName);

    const productItems = (offer.productIds ?? []).map((id) => ({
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
  }, [open, dealConfig, offer, itemName, productId, variantId, patchForm]);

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
        title="Create suggested offer"
        subtitle="This offer type is not currently supported by the offer builder."
        icon={Tag}
        iconColor="text-emerald-600 dark:text-emerald-300"
        iconBgColor="bg-emerald-50 dark:bg-emerald-400/10"
        maxWidth="max-w-xl"
        bodyMaxHeight="max-h-[68vh]"
        busy={busy}
      >
        <div className="p-5 text-sm text-[#5f6368] dark:text-[#a9b4c7]">
          The suggested offer type <strong>{offer.type}</strong> cannot
          currently be created using the POS offer configuration.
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
