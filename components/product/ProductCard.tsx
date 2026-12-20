"use client";
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  getBarPercent,
  getStockStatus,
  getThresholdPercent,
  MAX_STOCK,
  InventoryItem,
} from "@/lib/mockData/mock-inventory-data";
import { formatCurrencySymbol } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";
import { useBusiness } from "@/hooks/useBusiness";
import businessLogo from "@/public/rebuzz.png";
import {
  AlertCircle,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
  CheckCircle2,
  AlertTriangle,
  CircleAlert,
  Ban,
  PackagePlus,
  Infinity as InfinityIcon,
  type LucideIcon,
} from "lucide-react";
import { useDiscounts } from "@/hooks/useDiscounts";

/**
 * Stock status presentation.
 */
const statusConfig = {
  healthy: {
    bar: "bg-emerald-500",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-gray-400/40 dark:text-emerald-300",
    label: "In Stock",
    icon: CheckCircle2,
    text: "text-emerald-600 dark:text-emerald-400",
    card: "border-gray-200/90 bg-white hover:border-blue-200 dark:border-white/[0.09] dark:bg-[#171f30] dark:hover:border-blue-400/25",
    count: "text-gray-900 dark:text-[#e8ecf4]",
  },

  warning: {
    bar: "bg-amber-400",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300",
    label: "Low Stock",
    icon: AlertTriangle,
    text: "text-amber-600 dark:text-amber-400",
    card: "border-amber-300/80 bg-amber-50/30 hover:border-amber-400 dark:border-amber-400/25 dark:bg-[#211f27] dark:hover:border-amber-400/40",
    count: "text-amber-600 dark:text-amber-400",
  },

  critical: {
    bar: "bg-red-500",
    badge:
      "border-red-200 bg-red-50 text-red-600 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-300",
    label: "Critical",
    icon: CircleAlert,
    text: "text-red-600 dark:text-red-400",
    card: "border-red-300/80 bg-red-50/30 hover:border-red-400 dark:border-red-400/30 dark:bg-[#251d29] dark:hover:border-red-400/45",
    count: "text-red-600 dark:text-red-400",
  },

  out: {
    bar: "bg-gray-900",
    badge:
      "border-yellow-400 bg-yellow-100 text-yellow-900 dark:border-yellow-400/30 dark:bg-yellow-400/10 dark:text-yellow-300",
    label: "Out of Stock",
    icon: Ban,
    text: "text-yellow-900 dark:text-yellow-300",
    card: "border-yellow-400/80 bg-yellow-50/40 hover:border-yellow-500 dark:border-yellow-400/30 dark:bg-[#25232a] dark:hover:border-yellow-400/45",
    count: "text-gray-900 dark:text-[#e8ecf4]",
  },

  overstock: {
    bar: "bg-indigo-500",
    badge:
      "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-400/10 dark:text-indigo-700",
    label: "Overstocked",
    icon: PackagePlus,
    text: "text-indigo-600 dark:text-indigo-300",
    card: "border-indigo-300/80 bg-indigo-50/30 hover:border-indigo-400 dark:border-indigo-400/25 dark:bg-[#1e2031] dark:hover:border-indigo-400/40",
    count: "text-indigo-600 dark:text-indigo-300",
  },

  untracked: {
    bar: "bg-slate-300 dark:bg-white/20",
    badge:
      "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-[#a9b4c7]",
    label: "Not Tracked",
    icon: InfinityIcon,
    text: "text-slate-500 dark:text-[#9aa6bd]",
    card: "border-dashed border-gray-300 bg-gray-50/70 hover:border-gray-400 hover:bg-white dark:border-white/15 dark:bg-[#1a2231] dark:hover:border-white/25 dark:hover:bg-[#1d283a]",
    count: "text-gray-400 dark:text-[#7b869b]",
  },
};

/**
 * Combines percentage and fixed discounts into one percentage.
 */
function combinedDiscountPercent(
  price: number,
  applied: { rate: number; type: "percentage" | "fixed" }[],
): number {
  if (price <= 0 || applied.length === 0) return 0;

  const totalDiscount = applied.reduce(
    (sum, discount) =>
      sum +
      (discount.type === "percentage"
        ? (price * discount.rate) / 100
        : discount.rate),
    0,
  );

  return Math.min(100, Math.round((totalDiscount / price) * 100));
}

/**
 * Compact pricing information row.
 */
function StatRow({
  label,
  value,
  tone = "text-gray-700 dark:text-[#c3ccdc]",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-gray-500 dark:text-[#9aa6bd]">
        {label}
      </span>

      <span className={`text-[11px] font-semibold tabular-nums ${tone}`}>
        {value}
      </span>
    </div>
  );
}

const HAZARD_STRIPES: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(45deg, #FACC15 0 8px, #111827 8px 16px)",
};

export default function ProductCard({
  item,
  revenue,
  netProfit,
  orderCount,
  view = "grid",
}: {
  item: InventoryItem;
  revenue?: number;
  netProfit?: number;
  orderCount?: number;
  sharedVariants?: number;
  view?: "grid" | "list";
}) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  const status = getStockStatus(item);
  const barPct = getBarPercent(item);
  const thresholdPct = getThresholdPercent(item);

  const cfg = statusConfig[status];
  const StatusIcon: LucideIcon = cfg.icon;

  const isOut = status === "out";

  const { currency } = useCurrency();
  const { data: business } = useBusiness();
  const { data: allDiscounts = [] } = useDiscounts();

  const fmt = (value: number) =>
    formatCurrencySymbol(value, currency.symbol, currency.locale);

  // Ordering app information.
  // const isOrderingEnabled = Boolean(item.showInOrdering);
  // const orderingPrice = item.orderingPrice ?? item.price;

  // Combine the main image and additional images, removing duplicates.
  const gallery = useMemo(
    () =>
      Array.from(
        new Set(
          [item.image, ...(item.images ?? [])].filter(Boolean) as string[],
        ),
      ),
    [item.image, item.images],
  );

  const activeImage = gallery[activeImageIndex] ?? gallery[0];
  const activeImageFailed = activeImage
    ? failedImages.includes(activeImage)
    : false;

  // Only enabled discounts are included.
  const discountPercent = useMemo(() => {
    const ids = item.discounts ?? [];
    if (ids.length === 0) return 0;

    const applied = allDiscounts
      .filter((discount) => ids.includes(discount._id) && discount.isEnabled)
      .map((discount) => ({
        rate: discount.rate,
        type: discount.type,
      }));

    return combinedDiscountPercent(item.price, applied);
  }, [item.discounts, item.price, allDiscounts]);

  const hasSales =
    revenue !== undefined ||
    netProfit !== undefined ||
    orderCount !== undefined;

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const showPrev = () =>
    setLightboxIndex((index) =>
      index === null ? 0 : (index - 1 + gallery.length) % gallery.length,
    );

  const showNext = () =>
    setLightboxIndex((index) =>
      index === null ? 0 : (index + 1) % gallery.length,
    );

  const thresholdNote = () => {
    switch (status) {
      case "out":
        return "Restock required";
      case "critical":
        return `Below minimum · ${item.lowStock}`;
      case "warning":
        return `Near minimum · ${item.lowStock}`;
      case "overstock":
        return `Above max · ${MAX_STOCK.toLocaleString()}`;
      default:
        return `Minimum · ${item.lowStock}`;
    }
  };

  // Simplified inventory list card.
  if (view === "list") {
    return (
      <>
        <div
          className={`group flex min-h-[68px] min-w-0 items-center gap-2.5 rounded-xl border px-2.5 py-2     transition-all duration-300 ease-in-out sm:gap-3 sm:px-3 ${cfg.card}`}
        >
          {/* Product image */}
          <button
            type="button"
            onClick={() => gallery.length > 0 && openLightbox(activeImageIndex)}
            disabled={!gallery.length}
            aria-label={`View image of ${item.name}`}
            className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-black/[0.04] dark:bg-[#111827] dark:ring-white/[0.06] sm:h-12 sm:w-12"
          >
            {activeImage && !activeImageFailed ? (
              <img
                key={activeImage}
                src={activeImage}
                alt={item.name}
                loading="lazy"
                onError={() =>
                  setFailedImages((previous) =>
                    previous.includes(activeImage)
                      ? previous
                      : [...previous, activeImage],
                  )
                }
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <img
                src={business?.logo || businessLogo.src}
                alt=""
                className="h-full w-full object-contain p-2.5 opacity-50"
              />
            )}

            {/* Multiple image indicator */}
            {gallery.length > 1 && (
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 px-1 py-0.5 text-[8px] font-medium text-white">
                {gallery.length}
              </span>
            )}
          </button>

          {/* Product name and availability */}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h3 className="truncate text-[12px] font-semibold leading-4 text-[#303744] dark:text-[#e8ecf4] sm:text-[13px]">
                {item.name}
              </h3>

              {!item.isAvailable && (
                <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[8px] font-semibold text-rose-600 dark:bg-rose-400/10 dark:text-rose-300">
                  Unavailable
                </span>
              )}
            </div>

            <div className="mt-1 flex min-w-0 items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  item.usesStocks
                    ? status === "healthy" || status === "overstock"
                      ? "bg-emerald-500"
                      : status === "warning"
                        ? "bg-amber-400"
                        : status === "critical" || status === "out"
                          ? "bg-red-500"
                          : "bg-slate-400"
                    : "bg-slate-400"
                }`}
              />

              <span className="truncate text-[10px] text-gray-500 dark:text-[#9aa6bd]">
                {item.usesStocks ? cfg.label : "Stock not tracked"}
              </span>

              {hasSales && (
                <>
                  <span className="text-gray-300 dark:text-white/15">·</span>
                  <span className="flex shrink-0 items-center gap-1 text-[10px] text-gray-500 dark:text-[#9aa6bd]">
                    <TrendingUp size={10} />
                    {(orderCount ?? 0).toLocaleString()} orders
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Selling price */}
          <div className="w-[88px] shrink-0 text-right sm:w-[112px]">
            <span className="block text-[8px] font-medium uppercase tracking-[0.08em] text-gray-400 dark:text-[#8491a8]">
              Price
            </span>

            <div className="mt-0.5 flex items-center justify-end gap-1">
              <span className="truncate text-[12px] font-bold tabular-nums text-[#303744] dark:text-[#e8ecf4] sm:text-[13px]">
                {fmt(item.price)}
              </span>

              {discountPercent > 0 && (
                <span className="hidden rounded bg-emerald-50 px-1 py-0.5 text-[8px] font-bold text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400 sm:inline-block">
                  {discountPercent}%
                </span>
              )}
            </div>
          </div>

          {/* Stock quantity and status */}
          <div className="w-[76px] shrink-0 text-right sm:w-[92px]">
            <span className="block text-[8px] font-medium uppercase tracking-[0.08em] text-gray-400 dark:text-[#8491a8]">
              Stock
            </span>

            <div className="mt-0.5 flex items-center justify-end gap-1">
              <span
                className={`text-[12px] font-bold tabular-nums sm:text-[13px] ${
                  item.usesStocks
                    ? cfg.text
                    : "text-gray-400 dark:text-gray-500"
                }`}
              >
                {item.usesStocks ? item.inStock.toLocaleString() : "—"}
              </span>

              {item.usesStocks && (
                <span className="hidden text-[9px] text-gray-400 dark:text-[#8491a8] sm:inline">
                  units
                </span>
              )}
            </div>
          </div>

          {/* Compact navigation indicator */}
          <ChevronRight
            size={15}
            className="ml-0.5 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500 dark:text-gray-600 dark:group-hover:text-gray-300"
          />
        </div>

        {/* Lightbox */}
        {lightboxIndex !== null &&
          gallery.length > 0 &&
          createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4"
              onClick={closeLightbox}
            >
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close image viewer"
                className="absolute right-4 top-4 text-white/80 hover:text-white"
              >
                <X size={26} />
              </button>

              <div
                className="w-full max-w-3xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="relative">
                  <img
                    src={gallery[lightboxIndex]}
                    alt={item.name}
                    className="max-h-[75vh] w-full rounded-lg bg-black object-contain"
                  />

                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={showPrev}
                        aria-label="Previous image"
                        className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white"
                      >
                        <ChevronLeft size={20} />
                      </button>

                      <button
                        type="button"
                        onClick={showNext}
                        aria-label="Next image"
                        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white"
                      >
                        <ChevronRight size={20} />
                      </button>
                    </>
                  )}
                </div>

                <p className="mt-2 truncate text-center text-xs text-white/70">
                  {item.name}
                </p>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border transition-colors duration-200 sm:rounded-2xl ${cfg.card}`}
    >
      {/* Product image */}
      <div className="group/image relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => gallery.length > 0 && openLightbox(activeImageIndex)}
          disabled={!gallery.length}
          aria-label={`View image of ${item.name}`}
          className="absolute inset-0 h-full w-full cursor-pointer overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
        >
          {activeImage && !activeImageFailed ? (
            <img
              key={activeImage}
              src={activeImage}
              alt={item.name}
              loading="lazy"
              onError={() =>
                setFailedImages((previous) =>
                  previous.includes(activeImage)
                    ? previous
                    : [...previous, activeImage],
                )
              }
              className="h-full w-full animate-image-reveal object-cover transition-transform duration-700 ease-out group-hover/image:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <img
                src={business?.logo || businessLogo.src}
                alt=""
                className="h-14 w-14 object-contain opacity-50 transition-all duration-500 group-hover/image:scale-110 group-hover/image:opacity-70"
              />
            </div>
          )}

          {/* Subtle image overlay */}
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/10 opacity-60 transition-opacity duration-300 group-hover/image:opacity-100" />

          {/* Expand image */}
          {gallery.length > 0 && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-9 w-9 scale-90 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white opacity-0 shadow-lg backdrop-blur-md transition-all duration-300 group-hover/image:scale-100 group-hover/image:opacity-100">
                <Expand size={16} strokeWidth={1.8} />
              </span>
            </span>
          )}
        </button>

        {/* Stock status */}
        <div className="pointer-events-none absolute left-3 top-3 z-10">
          <span
            className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2.5 text-[10px] font-semibold shadow-sm backdrop-blur-xl md:h-7 ${cfg.badge}`}
          >
            <StatusIcon size={12} strokeWidth={2} />
            {cfg.label}
          </span>
        </div>

        {/* Ordering app status */}
        {/* <div className="pointer-events-none absolute right-3 top-3 z-10">
          <span
            className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2.5 text-[9px] font-semibold shadow-sm backdrop-blur-xl md:h-7 ${
              isOrderingEnabled
                ? "border-emerald-200/70 bg-emerald-50/90 text-emerald-700 dark:border-emerald-400/20 dark:bg-[#102c27]/90 dark:text-emerald-300"
                : "border-white/20 bg-black/40 text-white/85"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOrderingEnabled ? "bg-emerald-500" : "bg-white/50"
              }`}
            />
            Ordering {isOrderingEnabled ? "On" : "Off"}
          </span>
        </div> */}

        {/* Unavailable indicator */}
        {!item.isAvailable && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-10">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-gray-950/75 px-2.5 py-1.5 text-[9px] font-bold tracking-wide text-white backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              UNAVAILABLE
            </span>
          </div>
        )}

        {/* Image navigation dots */}
        {gallery.length > 1 && (
          <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-2.5 py-1.5 shadow-sm backdrop-blur-xl">
            {gallery.map((src, index) => (
              <button
                key={`${src}-${index}`}
                type="button"
                onClick={() => setActiveImageIndex(index)}
                aria-label={`Show image ${index + 1} of ${gallery.length}`}
                aria-current={index === activeImageIndex ? "true" : undefined}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === activeImageIndex
                    ? "w-4 bg-white"
                    : "w-1.5 bg-white/50 hover:bg-white/90"
                }`}
              />
            ))}
          </div>
        )}

        {/* Image count */}
        {gallery.length > 1 && (
          <span className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-md border border-white/15 bg-black/40 px-2 py-1 text-[9px] font-medium tabular-nums text-white/90 backdrop-blur-xl">
            {activeImageIndex + 1} / {gallery.length}
          </span>
        )}
      </div>

      {/* Product information */}
      <div className="flex flex-1 flex-col p-3">
        {/* Product name */}
        <h3 className="line-clamp-2 text-[14px] font-bold leading-[1.15rem] tracking-[0.02em] text-[#303744] dark:text-[#e8ecf4]">
          {item.name}
        </h3>

        {/* Selling price and quantity */}
        <div className="mt-2.5 grid grid-cols-2 gap-3 border-b border-gray-100 py-2.5 dark:border-white/[0.08]">
          <div className="min-w-0">
            <span className="block text-[9px] font-medium uppercase tracking-[0.1em] text-gray-400 dark:text-[#8491a8]">
              Selling price
            </span>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="text-lg font-bold leading-none tracking-tight tabular-nums text-[#303744] dark:text-[#e8ecf4]">
                {fmt(item.price)}
              </span>

              {discountPercent > 0 && (
                <span className="rounded bg-emerald-50 px-1 py-0.5 text-[8px] font-bold text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400">
                  {discountPercent}% OFF
                </span>
              )}
            </div>
          </div>

          <div className="min-w-0 text-right">
            <span className="block text-[9px] font-medium uppercase tracking-[0.1em] text-gray-400 dark:text-[#8491a8]">
              Quantity
            </span>

            <span
              className={`mt-1 block text-lg font-bold leading-none tabular-nums ${
                item.usesStocks ? cfg.text : "text-gray-400 dark:text-gray-500"
              }`}
            >
              {item.usesStocks ? item.inStock.toLocaleString() : "—"}
              {item.usesStocks && (
                <span className="ml-1 text-[9px] font-medium">units</span>
              )}
            </span>
          </div>
        </div>

        {/* Ordering price — only shown when ordering app is enabled */}
        {/* {isOrderingEnabled && (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-3 py-2 dark:border-emerald-400/15 dark:bg-emerald-400/[0.05]">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                <ShoppingBag size={14} strokeWidth={1.8} />
              </span>

              <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                Ordering price
              </span>
            </div>

            <span className="shrink-0 text-sm font-bold tabular-nums tracking-tight text-emerald-700 dark:text-emerald-300">
              {fmt(orderingPrice)}
            </span>
          </div>
        )} */}

        {/* Stock information */}
        <div className="pt-3">
          {item.usesStocks ? (
            <>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-medium text-gray-500 dark:text-[#9aa6bd]">
                    Stock level
                  </span>

                  {(status === "critical" || isOut) && (
                    <AlertCircle
                      size={12}
                      className={isOut ? "text-yellow-600" : "text-red-400"}
                    />
                  )}
                </div>

                <span className={`text-[10px] font-semibold ${cfg.text}`}>
                  {thresholdNote()}
                </span>
              </div>

              <div
                className={`relative h-2.5 w-full overflow-hidden rounded-full ${
                  isOut
                    ? "ring-1 ring-yellow-500/60"
                    : "bg-gray-200 dark:bg-white/10"
                }`}
                style={isOut ? HAZARD_STRIPES : undefined}
                role="img"
                aria-label={`${item.inStock} of ${MAX_STOCK} units — ${cfg.label}`}
              >
                {!isOut && (
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${cfg.bar}`}
                    style={{ width: `${barPct}%` }}
                  />
                )}

                {!isOut && thresholdPct > 0 && thresholdPct < 100 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-full w-px bg-gray-600/50 dark:bg-white/50"
                    style={{ left: `${thresholdPct}%` }}
                  />
                )}
              </div>

              <div className="mt-1 flex items-center justify-between text-[9px] text-gray-400 dark:text-[#8491a8]">
                <span>{item.inStock.toLocaleString()} in stock</span>
                {item.orderedCount > 0 && (
                  <span className="flex items-center gap-1 font-medium text-blue-500 dark:text-[#7ba2e3]">
                    <TrendingUp size={10} />
                    {item.orderedCount} sold
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-gray-300 bg-white/60 px-2.5 py-2 dark:border-white/15 dark:bg-white/[0.03]">
              <StatusIcon size={15} className={`shrink-0 ${cfg.text}`} />

              <div>
                <p className="text-[10px] font-semibold text-gray-600 dark:text-[#a9b4c7]">
                  Stock not tracked
                </p>
                <p className="text-[9px] text-gray-400 dark:text-[#7b869b]">
                  No inventory count is maintained
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sales summary */}
        <div className="mt-3 border-t border-gray-100 pt-2.5 dark:border-white/[0.08]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold text-gray-600 dark:text-[#c3ccdc]">
              Sales performance
            </span>

            <span className="text-[9px] text-gray-400 dark:text-[#8491a8]">
              Selected range
            </span>
          </div>

          {hasSales ? (
            <div className="grid grid-cols-3 divide-x divide-gray-100 dark:divide-white/10">
              <div className="min-w-0 pr-2">
                <span className="block truncate text-[9px] text-gray-400 dark:text-[#8491a8]">
                  Revenue
                </span>
                <span className="mt-1 block truncate text-[11px] font-semibold tabular-nums text-blue-600 dark:text-[#7ba2e3]">
                  {fmt(revenue ?? 0)}
                </span>
              </div>

              <div className="min-w-0 px-2">
                <span className="block truncate text-[9px] text-gray-400 dark:text-[#8491a8]">
                  Orders
                </span>
                <span className="mt-1 block truncate text-[11px] font-semibold tabular-nums text-violet-700 dark:text-violet-300">
                  {(orderCount ?? 0).toLocaleString()}
                </span>
              </div>

              <div className="min-w-0 pl-2">
                <span className="block truncate text-[9px] text-gray-400 dark:text-[#8491a8]">
                  Net profit
                </span>
                <span
                  className={`mt-1 block truncate text-[11px] font-semibold tabular-nums ${
                    (netProfit ?? 0) >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-red-500 dark:text-red-400"
                  }`}
                >
                  {fmt(netProfit ?? 0)}
                </span>
              </div>
            </div>
          ) : (
            <p className="py-1 text-center text-[10px] text-gray-400 dark:text-[#8491a8]">
              No sales data for this selected date range.
            </p>
          )}
        </div>

        {/* Pricing details */}
        <div className="mt-3 space-y-1.5 border-t border-gray-100 pt-2.5 dark:border-white/[0.08]">
          <StatRow label="Cost price" value={fmt(item.costPrice)} />

          {item.usesStocks && (
            <>
              <StatRow
                label="Stock value (selling)"
                value={fmt(item.price * item.inStock)}
              />

              <StatRow
                label="Stock value (cost)"
                value={fmt(item.costPrice * item.inStock)}
              />
            </>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null &&
        gallery.length > 0 &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4"
            onClick={closeLightbox}
          >
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close image viewer"
              className="absolute right-4 top-4 text-white/80 transition-colors hover:text-white"
            >
              <X size={26} />
            </button>

            <div
              className="w-full max-w-3xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="relative">
                <img
                  src={gallery[lightboxIndex]}
                  alt={item.name}
                  className="max-h-[75vh] w-full rounded-lg bg-black object-contain"
                />

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={showPrev}
                      aria-label="Previous image"
                      className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
                    >
                      <ChevronLeft size={20} />
                    </button>

                    <button
                      type="button"
                      onClick={showNext}
                      aria-label="Next image"
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {gallery.map((src, index) => (
                    <button
                      key={`${src}-${index}`}
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={`View image ${index + 1}`}
                      className={`h-14 w-14 overflow-hidden rounded-lg border-2 transition-all ${
                        index === lightboxIndex
                          ? "border-white"
                          : "border-transparent opacity-50 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={src}
                        alt={`${item.name} ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              <p className="mt-2 truncate text-center text-xs text-white/70">
                {item.name}
                {gallery.length > 1 &&
                  ` · ${lightboxIndex + 1}/${gallery.length}`}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
