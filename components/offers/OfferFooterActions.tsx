"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useOfferForm } from "@/providers/OfferFormContext";

type Props = {
  currentStep: 1 | 2 | 3 | 4 | 5;
  onBack: () => void;
  onContinue: () => void;
};

export default function OfferFooterActions({
  currentStep,
  onBack,
  onContinue,
}: Props) {
  const { handleSave, isSaving, validateStep } = useOfferForm();

  const isReview = currentStep === 5;

  const handleContinue = () => {
    if (!validateStep(currentStep)) return;
    onContinue();
  };

  const handleCreate = async () => {
    // Final full-form validation remains inside handleSave.
    await handleSave();
  };

  return (
    <div className="flex flex-col-reverse gap-2.5 border-t border-[#e8eaed] pt-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={onBack}
        disabled={currentStep === 1 || isSaving}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#dadce0] bg-white px-5 text-sm font-semibold text-[#5f6368] transition hover:bg-[#f8f9fa] disabled:invisible dark:border-white/10 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10 sm:w-auto"
      >
        <ArrowLeft size={16} />
        Back
      </button>

      {isReview ? (
        <button
          type="button"
          onClick={handleCreate}
          disabled={isSaving}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-7 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <Check size={16} />
          {isSaving ? "Creating..." : "Create offer"}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleContinue}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#244074] px-7 text-sm font-semibold text-white transition hover:bg-[#1b3159] sm:w-auto"
        >
          Continue
          <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
