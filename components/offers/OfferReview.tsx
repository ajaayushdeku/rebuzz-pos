"use client";

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Gift,
  Hash,
  ShoppingBag,
  Users,
} from "lucide-react";

import { useOfferForm } from "@/providers/OfferFormContext";
import { dealById } from "@/components/offers/offerDealConfig";
import { useProductsList } from "@/hooks/useProductsList";
import { getVariants, variantLabel } from "@/lib/productVariants";

import OfferStepCard from "@/components/offers/OfferStepCard";

function formatDate(value: string) {
  if (!value) return "Not specified";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-NP", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatTime(value: string) {
  if (!value) return "";

  const [hours, minutes] = value.split(":").map(Number);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);

  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function ReviewRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f1f4f9] text-[#244074] dark:bg-white/10 dark:text-blue-300">
        <Icon size={16} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[#80868b] dark:text-[#9ba8bb]">
          {label}
        </p>
        <div className="mt-1 text-sm font-medium text-[#202124] dark:text-[#e8ecf4]">
          {children}
        </div>
      </div>
    </div>
  );
}

function getAudienceLabel(audience: string) {
  switch (audience) {
    case "first-time":
      return "First-time customers";
    case "loyalty-tier":
      return "Selected loyalty tier";
    case "birthday":
      return "Birthday customers";
    default:
      return "Everyone";
  }
}

export default function OfferReview() {
  const { form } = useOfferForm();
  const { data: products = [] } = useProductsList();

  const deal = dealById(form.discountKind);

  const findProductName = (productId: string, variantId?: string | null) => {
    if (!productId) return "";

    const product = products.find((item) => item.id === productId);

    if (!product) return "Selected product";

    if (variantId) {
      const variant = getVariants(product).find(
        (item) => item.id === variantId,
      );

      if (variant) {
        return `${product.name} · ${variantLabel(variant)}`;
      }
    }

    return product.name;
  };

  const getDealDescription = () => {
    switch (form.discountKind) {
      case "percentage":
        return `${form.value}% off the entire order`;

      case "rupee":
        return `Rs. ${form.value} off the entire order`;

      case "bogo":
        return "Buy one, get one free";

      case "free-item":
        return "Free item with order";

      case "product-percentage":
        return `${form.value}% off selected products`;

      case "product-fixed":
        return `Rs. ${form.value} off selected products`;

      case "bundle-discount":
        return `${form.value}% off a product bundle`;

      case "free-item-purchase":
        return "Free item with selected products";

      case "spend-x-get-y":
        return "Spend and unlock a reward";

      default:
        return "No deal selected";
    }
  };

  const qualifyingItems =
    form.productItems.length > 0 ? form.productItems : form.items;

  const scheduleDays =
    form.repeatingDays.length === 7
      ? "Every day"
      : form.repeatingDays.length > 0
        ? form.repeatingDays.join(", ")
        : "Not specified";

  const scheduleHours =
    form.activeHours === "all-day"
      ? "All day"
      : form.startTime && form.endTime
        ? `${formatTime(form.startTime)} – ${formatTime(form.endTime)}`
        : "Custom hours";

  return (
    <OfferStepCard
      step={5}
      title="Review your offer"
      subtitle="Make sure everything looks right before creating your offer."
      icon={CheckCircle2}
    >
      <div className="space-y-5">
        {/* Offer headline */}
        <div className="rounded-xl border border-[#dce5f3] bg-[#f5f8fd] p-4 dark:border-blue-400/20 dark:bg-blue-400/5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#6c7b91] dark:text-[#9ba8bb]">
            Offer headline
          </p>

          <h3 className="mt-2 text-lg font-semibold text-[#202124] dark:text-[#e8ecf4]">
            {form.name.trim() || "Untitled offer"}
          </h3>

          <p className="mt-1 text-sm text-[#5f6368] dark:text-[#aab6c8]">
            {getDealDescription()}
          </p>

          {deal && (
            <span className="mt-3 inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#244074] dark:bg-white/10 dark:text-blue-300">
              {deal.title}
            </span>
          )}
        </div>

        {/* Main details */}
        <div className="divide-y divide-[#edf0f4] dark:divide-white/10">
          <ReviewRow icon={ShoppingBag} label="Offer type">
            {deal?.title ?? "Not selected"}
          </ReviewRow>

          <ReviewRow icon={Users} label="Who can use it">
            {getAudienceLabel(form.audience)}
          </ReviewRow>

          {form.minSpend > 0 && (
            <ReviewRow icon={Hash} label="Minimum spend">
              Rs. {form.minSpend}
            </ReviewRow>
          )}

          {form.perCustomerLimit > 0 && (
            <ReviewRow icon={Users} label="Usage limit per customer">
              {form.perCustomerLimit} times
            </ReviewRow>
          )}

          {form.discountKind === "free-item" && form.freeProduct && (
            <ReviewRow icon={Gift} label="Free item">
              {findProductName(form.freeProduct, form.freeProductVariantId)}
            </ReviewRow>
          )}

          {qualifyingItems.length > 0 && (
            <ReviewRow icon={ShoppingBag} label="Eligible products">
              <div className="space-y-1">
                {qualifyingItems.map((item, index) => (
                  <p key={`${item.productId}-${item.variantId}-${index}`}>
                    {findProductName(item.productId, item.variantId)}
                  </p>
                ))}
              </div>
            </ReviewRow>
          )}

          <ReviewRow icon={CalendarDays} label="Offer dates">
            <div>
              <p>Starts: {formatDate(form.startDate)}</p>
              <p className="mt-1">Ends: {formatDate(form.endDate)}</p>
            </div>
          </ReviewRow>

          <ReviewRow icon={CalendarDays} label="Active days">
            {scheduleDays}
          </ReviewRow>

          <ReviewRow icon={Clock3} label="Active hours">
            {scheduleHours}
          </ReviewRow>

          <ReviewRow icon={Hash} label="Promo code">
            {form.code.trim() ? (
              <span className="inline-flex rounded-lg border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-3 py-1.5 font-mono tracking-wider dark:border-white/20 dark:bg-white/5">
                {form.code.trim().toUpperCase()}
              </span>
            ) : (
              <span className="font-normal text-[#80868b] dark:text-[#9ba8bb]">
                No promo code
              </span>
            )}
          </ReviewRow>
        </div>

        {/* Final reminder */}
        <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-400/10">
          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
          />

          <p className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
            Your offer will be created using the details above. You can go back
            to any completed step to make changes before creating it.
          </p>
        </div>
      </div>
    </OfferStepCard>
  );
}
