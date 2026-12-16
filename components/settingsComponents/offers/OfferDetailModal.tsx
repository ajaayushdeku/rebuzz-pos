"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CalendarDays,
  Copy,
  Gift,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import ModalShell, { modalGhostButton } from "@/components/ui/ModalShell";
import { toBsLabel } from "@/lib/nepaliDate";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { hasAmount } from "@/services/apiOffers.client";
import type { Offer } from "@/services/apiOffers.client";
import {
  DAY_CHIPS,
  TYPE_LABEL,
  toDateInput,
  toTimeInput,
} from "./offerDisplay";

/* -------------------------------------------------------------------------- */
/*  Status                                                                    */
/* -------------------------------------------------------------------------- */

type OfferStatus = "live" | "scheduled" | "expired" | "paused";

/** Where the offer stands today, from its switch and its dates. */
function offerStatus(
  enabled: boolean,
  startDate: string,
  endDate: string,
): OfferStatus {
  if (!enabled) return "paused";
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local
  if (startDate && startDate > today) return "scheduled";
  if (endDate && endDate < today) return "expired";
  return "live";
}

const STATUS_STYLE: Record<
  OfferStatus,
  { label: string; note: string; pill: string; dot: string }
> = {
  live: {
    label: "Live",
    note: "Customers can use this offer at the till right now.",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/25",
    dot: "bg-emerald-500",
  },
  scheduled: {
    label: "Scheduled",
    note: "Switched on, but its start date has not arrived yet.",
    pill: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-400/10 dark:text-[#a8c4ee] dark:border-blue-400/25",
    dot: "bg-blue-500",
  },
  expired: {
    label: "Expired",
    note: "Its end date has passed, so it is no longer applied.",
    pill: "bg-gray-100 text-gray-600 border-gray-200 dark:bg-white/10 dark:text-[#a9b4c7] dark:border-white/15",
    dot: "bg-gray-400",
  },
  paused: {
    label: "Paused",
    note: "Saved, but switched off. It is not applied at the till.",
    pill: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:border-amber-400/25",
    dot: "bg-amber-500",
  },
};

const formatDay = (value: string) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

/* -------------------------------------------------------------------------- */
/*  Layout pieces                                                             */
/* -------------------------------------------------------------------------- */

const SECTION_TONES = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-[#7ba2e3]",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
  violet:
    "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300",
  emerald:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300",
} as const;

/** A group of facts, in a soft card with a tinted icon tile. */
function Section({
  icon: Icon,
  tone,
  title,
  children,
}: {
  icon: LucideIcon;
  tone: keyof typeof SECTION_TONES;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="mb-3 flex items-center gap-2.5">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${SECTION_TONES[tone]}`}
        >
          <Icon size={15} />
        </span>
        <h4 className="text-[13px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
          {title}
        </h4>
      </div>
      <dl className="divide-y divide-gray-100 dark:divide-white/10">
        {children}
      </dl>
    </section>
  );
}

/** One label and its value. `muted` greys out an unset value ("None"). */
function Row({
  label,
  muted = false,
  children,
}: {
  label: string;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <dt className="shrink-0 text-[12px] text-gray-400 dark:text-[#7b869b]">
        {label}
      </dt>
      <dd
        className={`min-w-0 text-right text-[12px] font-medium leading-relaxed ${
          muted
            ? "text-gray-400 dark:text-[#7b869b]"
            : "text-[#3c4043] dark:text-[#e8ecf4]"
        }`}
      >
        {children}
      </dd>
    </div>
  );
}

/** The date, with the same day in Bikram Sambat beneath it when there is one. */
function DateValue({ value }: { value: string }) {
  if (!value) return <>Not set</>;
  const bs = toBsLabel(value);
  return (
    <>
      {formatDay(value)}
      {bs && (
        <span className="block text-[11px] font-normal text-gray-400 dark:text-[#7b869b]">
          {bs}
        </span>
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  The modal: display only                                                   */
/* -------------------------------------------------------------------------- */

const OfferDetailModal = ({
  open,
  onOpenChange,
  offer: offerProp,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The offer to show. The parent can set this to null the moment it closes
   * the modal: the last offer is kept here so the drawer's exit animation
   * still has its content to slide away with.
   */
  offer: Offer | null;
}) => {
  const { currency } = useCurrency();
  const [copied, setCopied] = useState(false);

  // Hold on to the most recent offer. Adjusting state while rendering is the
  // pattern React documents for this: no effect, no extra paint, and no
  // timer in the parent to keep the content alive during the close.
  const [offer, setOffer] = useState<Offer | null>(offerProp);
  if (offerProp && offerProp !== offer) setOffer(offerProp);

  // The "Copied" tick clears itself, and is cancelled if the modal unmounts.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!offer) return null;

  const money = (v: number) =>
    formatCurrencySymbol(v, currency.symbol, currency.locale);

  // The POS answers with full ISO timestamps; these give plain dates and times.
  const startDate = toDateInput(offer.startDate);
  const endDate = toDateInput(offer.endDate);
  const startTime = toTimeInput(offer.startTime);
  const endTime = toTimeInput(offer.endTime);

  const days = offer.days ?? [];
  const everyDay = days.length === 0 || days.length === 7;
  const products = offer.products ?? [];
  const value = offer.value ?? 0;
  const minSpend = offer.minSpend ?? 0;
  const perCustomerLimit = offer.perCustomerLimit ?? 0;

  const status = STATUS_STYLE[offerStatus(offer.enabled, startDate, endDate)];

  const headline =
    offer.type === "percent"
      ? `${value}% off`
      : offer.type === "bogo"
        ? "Buy 1, Get 1"
        : offer.type === "freeItem"
          ? "Free item"
          : `${money(value)} off`;

  const copyCode = async () => {
    if (!offer.code) return;
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
    } catch {
      // Clipboard blocked: nothing to do, the code is still on screen.
    }
  };

  return (
    <ModalShell
      variant="drawer"
      open={open}
      onClose={() => onOpenChange(false)}
      maxWidth="max-w-xl"
      title="Offer details"
      subtitle={`Created ${new Date(offer.createdAt).toLocaleDateString("en-GB")}`}
      icon={Gift}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      footer={
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className={`${modalGhostButton} w-full rounded-xl border border-gray-200 bg-white py-2.5 text-center text-[12px] hover:bg-gray-50 dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10`}
        >
          Close
        </button>
      }
    >
      <div className="space-y-4">
        {/* Summary: the offer at a glance */}
        <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-violet-50/50 p-4 dark:border-blue-400/15 dark:from-blue-400/10 dark:via-[#161d2e] dark:to-violet-400/5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-2xl font-semibold tracking-tight text-[#263246] dark:text-[#edf2fc]">
                {headline}
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                {offer.name}
              </p>
              <p className="mt-0.5 text-[11px] text-gray-400 dark:text-[#7b869b]">
                {TYPE_LABEL[offer.type]}
              </p>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${status.pill}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
          </div>

          {offer.code && (
            <div className="mt-3.5 inline-flex items-center gap-1 rounded-lg border border-dashed border-blue-300 bg-white py-1 pl-3 pr-1 dark:border-blue-400/30 dark:bg-white/5">
              <span className="font-mono text-[12px] font-semibold tracking-wider text-blue-700 dark:text-[#a8c4ee]">
                {offer.code}
              </span>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Copy promo code"
                title="Copy promo code"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-gray-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {copied ? (
                  <Check size={13} className="text-emerald-500" />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>
          )}
        </div>

        <Section icon={Tag} tone="blue" title="The deal">
          <Row label="Offer title">{offer.name}</Row>
          <Row label="Deal type">{TYPE_LABEL[offer.type]}</Row>
          {hasAmount(offer.type) && (
            <Row label={offer.type === "percent" ? "Discount" : "Amount off"}>
              {offer.type === "percent" ? `${value}%` : money(value)}
            </Row>
          )}
          {offer.type === "bogo" && (
            <Row label="Applies to" muted={products.length === 0}>
              {products.length > 0
                ? `${products.length} selected item${products.length === 1 ? "" : "s"}`
                : "No items picked"}
            </Row>
          )}
          {offer.type === "freeItem" && (
            <Row label="Free item" muted={!offer.freeProduct}>
              {offer.freeProduct ? "1 item given free" : "No item picked"}
            </Row>
          )}
        </Section>

        <Section icon={SlidersHorizontal} tone="amber" title="Conditions">
          <Row label="Minimum order spend" muted={minSpend <= 0}>
            {minSpend > 0 ? money(minSpend) : "No minimum"}
          </Row>
          <Row label="Limit per customer" muted={perCustomerLimit <= 0}>
            {perCustomerLimit > 0
              ? `${perCustomerLimit} use${perCustomerLimit === 1 ? "" : "s"}`
              : "No limit"}
          </Row>
        </Section>

        <Section icon={CalendarDays} tone="violet" title="When it runs">
          <Row label="Starts" muted={!startDate}>
            <DateValue value={startDate} />
          </Row>
          <Row label="Ends" muted={!endDate}>
            <DateValue value={endDate} />
          </Row>
          <Row label="Days">
            {everyDay ? (
              "Every day"
            ) : (
              <span className="flex flex-wrap justify-end gap-1">
                {DAY_CHIPS.map((day) => {
                  const on = days.includes(day.value);
                  return (
                    <span
                      key={day.value}
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                        on
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300"
                          : "bg-gray-50 text-gray-300 dark:bg-white/5 dark:text-[#4a566b]"
                      }`}
                    >
                      {day.label}
                    </span>
                  );
                })}
              </span>
            )}
          </Row>
          <Row label="Daily hours" muted={!(startTime && endTime)}>
            {startTime && endTime ? `${startTime} – ${endTime}` : "All day"}
          </Row>
        </Section>

        <Section icon={ShieldCheck} tone="emerald" title="Availability">
          <Row label="Status">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.pill}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
          </Row>
          <Row label="Promo code" muted={!offer.code}>
            {offer.code ? (
              <span className="font-mono tracking-wider">{offer.code}</span>
            ) : (
              "No code needed"
            )}
          </Row>
          <Row label="What this means">
            <span className="font-normal text-gray-500 dark:text-[#a9b4c7]">
              {status.note}
            </span>
          </Row>
        </Section>
      </div>
    </ModalShell>
  );
};

export default OfferDetailModal;
