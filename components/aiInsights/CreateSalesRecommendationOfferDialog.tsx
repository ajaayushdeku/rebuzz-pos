"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gift,
  Loader2,
} from "lucide-react";

import ModalShell from "@/components/ui/ModalShell";
import { OfferFormProvider, useOfferForm } from "@/providers/OfferFormContext";
import OfferDeal from "@/components/offers/OfferDeal";
import OfferConditions from "@/components/offers/OfferConditions";
import OfferWhenItRuns from "@/components/offers/OfferWhenItRuns";
import OfferPromoCode from "@/components/offers/OfferPromoCode";

import { completeSalesRecommendationAction } from "@/services/apiPeriodInsights.client";

import type { PeriodKind } from "@/services/apiPeriodInsights.client";

type Props = {
  open: boolean;
  onClose: () => void;
  recommendationTitle: string;
  kind: PeriodKind;
  periodId: string;
  promptVersion: string;
  suggestionId: string;
  pendingOfferId: string | null;
  onOfferCreated: (offerId: string) => void;
  onCompleted: () => void;
};

const STEPS = [
  {
    title: "Offer details",
    description: "Configure your offer and conditions",
  },
  {
    title: "Schedule",
    description: "Choose when the offer runs",
  },
  {
    title: "Promo code",
    description: "Review and create your offer",
  },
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

function SalesRecommendationOfferForm({
  open,
  onClose,
  recommendationTitle,
  kind,
  periodId,
  promptVersion,
  suggestionId,
  pendingOfferId,
  onOfferCreated,
  onCompleted,
}: Props) {
  const { patchForm, handleSave } = useOfferForm();

  const initialized = useRef(false);
  const submissionInProgress = useRef(false);

  const [activeStep, setActiveStep] = useState(pendingOfferId ? 2 : 0);
  const [offerId, setOfferId] = useState<string | null>(pendingOfferId);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionError, setCompletionError] = useState("");

  useEffect(() => {
    if (pendingOfferId) {
      setOfferId(pendingOfferId);
      setActiveStep(2);
    }
  }, [pendingOfferId]);

  // Initialize only neutral defaults. No AI recommendation fields are copied.
  useEffect(() => {
    if (initialized.current) return;

    initialized.current = true;

    patchForm({
      name: "",
      discountKind: "percentage",
      type: "percent",
      value: 0,

      freeProduct: "",
      freeProductVariantId: undefined,
      items: [],

      minSpend: 0,
      perCustomerLimit: 0,
      maxCap: 0,

      audience: "all",
      audienceTierId: "",

      repeatingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      startTime: "10:00",
      endTime: "22:00",
      activeHours: "all-day",

      ...getDefaultOfferDates(),

      festival: "",
      customFestival: "",

      code: "",
      enabled: true,
    });
  }, [patchForm]);

  const completeOffer = async (id: string) => {
    setIsCompleting(true);
    setCompletionError("");

    try {
      await completeSalesRecommendationAction({
        kind,
        id: periodId,
        promptVersion,
        suggestionId,
        actionType: "promotion-created",
        offerId: id,
      });

      onCompleted();
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : "The offer was created, but the recommendation could not be updated. Try again.",
      );
    } finally {
      setIsCompleting(false);
    }
  };

  const handleCreateOrRetry = async () => {
    if (submissionInProgress.current) return;

    submissionInProgress.current = true;

    try {
      if (offerId) {
        await completeOffer(offerId);
        return;
      }

      if (activeStep !== STEPS.length - 1) return;

      setIsSaving(true);
      setCompletionError("");

      const createdOffer = await handleSave();

      if (!createdOffer?._id) return;

      setOfferId(createdOffer._id);
      onOfferCreated(createdOffer._id);

      await completeOffer(createdOffer._id);
    } finally {
      submissionInProgress.current = false;
      setIsSaving(false);
    }
  };

  const busy = isSaving || isCompleting;
  const isLastStep = activeStep === STEPS.length - 1;
  const progress = (activeStep / (STEPS.length - 1)) * 100;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Create promotional offer"
      subtitle="Configure a whole-order offer for this recommendation"
      icon={Gift}
      iconColor="text-cyan-600 dark:text-cyan-300"
      iconBgColor="bg-cyan-50 dark:bg-cyan-400/10"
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
                  The offer was created, but the recommendation wasn&rsquo;t
                  updated.
                </p>
                <p className="mt-1">{completionError}</p>
                <p className="mt-1">
                  Retry below. Your existing offer will not be created again.
                </p>
              </div>
            </div>
          )}

          {offerId && !completionError && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 size={15} />
              Offer created. Updating recommendation...
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {!offerId && activeStep > 0 ? (
              <button
                type="button"
                onClick={() => setActiveStep((step) => Math.max(0, step - 1))}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-gray-100 disabled:opacity-50 dark:text-[#c3ccdc] dark:hover:bg-white/10"
              >
                <ChevronLeft size={16} />
                Back
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={
                offerId || isLastStep
                  ? handleCreateOrRetry
                  : () =>
                      setActiveStep((step) =>
                        Math.min(STEPS.length - 1, step + 1),
                      )
              }
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}

              {isSaving
                ? "Creating offer..."
                : isCompleting
                  ? "Updating recommendation..."
                  : offerId
                    ? "Retry recommendation update"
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

          <div
            className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
            role="progressbar"
            aria-label="Offer creation progress"
            aria-valuemin={1}
            aria-valuemax={3}
            aria-valuenow={activeStep + 1}
          >
            <div
              className="h-full rounded-full bg-cyan-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {STEPS.map((step, index) => {
              const isActive = activeStep === index;
              const isComplete = activeStep > index;

              return (
                <button
                  key={step.title}
                  type="button"
                  disabled={busy || !!offerId}
                  onClick={() => setActiveStep(index)}
                  className="group flex min-w-0 items-center gap-2 text-left disabled:cursor-default"
                >
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isComplete
                        ? "bg-cyan-500 text-white"
                        : isActive
                          ? "bg-cyan-600 text-white ring-4 ring-cyan-500/10"
                          : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-[#8996aa]"
                    }`}
                  >
                    {isComplete ? <CheckCircle2 size={15} /> : index + 1}
                  </span>

                  <span
                    className={`truncate text-xs font-semibold ${
                      isActive
                        ? "text-cyan-700 dark:text-cyan-300"
                        : isComplete
                          ? "text-gray-700 dark:text-gray-300"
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

        {offerId ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-cyan-200 bg-cyan-50/60 px-6 py-8 text-center dark:border-cyan-400/20 dark:bg-cyan-400/5">
            {completionError ? (
              <>
                <AlertCircle
                  size={25}
                  className="mb-3 text-amber-600 dark:text-amber-300"
                />
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Your offer is already created
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-5 text-gray-600 dark:text-[#aab6c9]">
                  Only the recommendation update needs to be retried. Your offer
                  won't be duplicated.
                </p>
              </>
            ) : (
              <>
                <Loader2
                  size={25}
                  className="mb-3 animate-spin text-cyan-600 dark:text-cyan-300"
                />
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Finishing up your offer
                </h3>
                <p className="mt-1.5 text-xs text-gray-600 dark:text-[#aab6c9]">
                  Updating your Sales Recommendation...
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
              <div className="min-w-0">
                <OfferPromoCode />
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export default function CreateSalesRecommendationOfferDialog(props: Props) {
  return (
    <OfferFormProvider>
      <SalesRecommendationOfferForm {...props} />
    </OfferFormProvider>
  );
}
