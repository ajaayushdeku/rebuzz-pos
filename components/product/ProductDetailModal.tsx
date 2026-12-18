"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  Package,
  Percent,
  Scale,
  Layers,
  Ban,
  AlertTriangle,
  X,
  ImageOff,
  BadgePercent,
  ShoppingBag,
  Check,
} from "lucide-react";
import Image from "next/image";
import { Product, ProductVariant } from "@/lib/types/product";
import { useCurrency } from "@/providers/CurrencyContext";
import { useCategories } from "@/hooks/useCategories";
import { normalizeColor } from "@/services/category.client";
import { formatCurrencySymbol } from "@/utils/helper";
import { useAddons } from "@/hooks/useAddons";
import { useDiscounts } from "@/hooks/useDiscounts";
import { modalGhostButton } from "../ui/ModalShell";

/**
 * Colour is a code here, not decoration: each data domain owns one hue, and it
 * only ever appears on that domain's label, icon and 3px rail. The figures
 * themselves stay near-black so the numbers read first.
 */
const DOMAIN = {
  price: {
    rail: "bg-emerald-500",
    label: "text-emerald-700 dark:text-emerald-300",
  },
  cost: { rail: "bg-amber-500", label: "text-amber-700 dark:text-amber-300" },
  stock: { rail: "bg-blue-500", label: "text-blue-700 dark:text-[#a8c4ee]" },
  variant: {
    rail: "bg-violet-500",
    label: "text-violet-700 dark:text-violet-300",
  },
} as const;

interface ProductDetailModalProps {
  open: boolean;
  onClose: () => void;
  product: Product | null;
}

/** Section heading — an eyebrow with an optional right-hand note. */
function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-[#9aa6bd]">
          {title}
        </h3>
        {note && (
          <span className="text-[11px] text-slate-400 dark:text-[#9aa6bd]">
            {note}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/** A headline figure with its domain rail. The rail carries the colour code. */
function Figure({
  domain,
  label,
  value,
  sub,
}: {
  domain: keyof typeof DOMAIN;
  label: string;
  value: string;
  sub?: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span
        className={`w-[3px] shrink-0 rounded-full ${DOMAIN[domain].rail}`}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p
          className={`text-[10px] font-semibold uppercase tracking-[0.08em] ${DOMAIN[domain].label}`}
        >
          {label}
        </p>
        <p className="truncate text-[20px] font-semibold leading-snug tracking-tight text-slate-900 tabular-nums sm:text-[22px] dark:text-[#e8ecf4]">
          {value}
        </p>
        {sub && (
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-[#9aa6bd]">
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

/** Key/value row for the details list. */
function MetaRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 sm:gap-4">
      <span className="shrink-0 text-[11px] font-medium uppercase tracking-[0.06em] text-slate-400 dark:text-[#9aa6bd]">
        {label}
      </span>
      <span className="min-w-0 truncate text-right text-[13px] text-slate-700 dark:text-[#c3ccdc]">
        {children}
      </span>
    </div>
  );
}

export default function ProductDetailModal({
  open,
  onClose,
  product: incomingProduct,
}: ProductDetailModalProps) {
  const { currency } = useCurrency();
  const { data: categories = [] } = useCategories();
  const { data: addons = [] } = useAddons();
  const { data: discounts = [] } = useDiscounts();
  const [mounted, setMounted] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [retainedProduct, setRetainedProduct] = useState<Product | null>(
    incomingProduct,
  );
  const product = incomingProduct ?? retainedProduct;

  useEffect(() => {
    if (incomingProduct) setRetainedProduct(incomingProduct);
  }, [incomingProduct]);

  useEffect(() => setMounted(true), []);

  // Keep the last product mounted until the drawer's exit animation finishes.
  useEffect(() => {
    if (open) {
      setIsRendered(true);
      return;
    }

    if (!isRendered) return;

    const timeout = window.setTimeout(() => setIsRendered(false), 300);
    return () => window.clearTimeout(timeout);
  }, [open, isRendered]);

  // Escape closes, matching the backdrop click.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const category = useMemo(
    () => categories.find((c) => c._id === product?.categories),
    [categories, product?.categories],
  );

  const productAddons = useMemo(
    () => addons.filter((addon) => product?.addons?.includes(addon._id)),
    [addons, product?.addons],
  );

  const productDiscounts = useMemo(
    () =>
      discounts.filter((discount) =>
        product?.discounts?.includes(discount._id),
      ),
    [discounts, product?.discounts],
  );

  const variants: ProductVariant[] = useMemo(
    () => product?.variants ?? [],
    [product?.variants],
  );
  const hasVariants = variants.length > 0;
  const showInOrdering = product?.showInOrdering === true;

  /**
   * A product with variants carries price, cost and stock on the variants —
   * its own row reads 0 for all three. Reading the parent's fields shows
   * "Rs 0.00" and "0 in stock" for the products that hold the most inventory,
   * so everything below is rolled up from the variants instead.
   */
  const rollup = useMemo(() => {
    if (!hasVariants) return null;

    const prices = variants.map((v) => v.price ?? 0);
    const costs = variants.map((v) => v.costPrice ?? 0).filter((c) => c > 0);

    return {
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      minCost: costs.length ? Math.min(...costs) : null,
      maxCost: costs.length ? Math.max(...costs) : null,
      costsKnown: costs.length,
      totalStock: variants.reduce((sum, v) => sum + (v.inStock ?? 0), 0),
      lowCount: variants.filter(
        (v) =>
          (v.lowStock ?? 0) > 0 && (v.inStock ?? 0) <= (v.lowStock as number),
      ).length,
      unavailable: variants.filter((v) => v.isAvailable === false).length,
    };
  }, [hasVariants, variants]);

  if (!isRendered || !mounted || !product) return null;

  const fmt = (v: number) =>
    formatCurrencySymbol(v, currency.symbol, currency.locale);

  /** One figure when every variant agrees, a span when they don't. */
  const range = (min: number, max: number) =>
    min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;

  /**
   * Ordering price belongs to each variant when variants exist.
   * Fall back to the regular variant price if no separate ordering price
   * has been configured for that variant.
   */
  const orderingPrices = variants.map(
    (variant) => variant.orderingPrice ?? variant.price ?? 0,
  );

  const orderingPriceLabel =
    hasVariants && orderingPrices.length > 0
      ? range(Math.min(...orderingPrices), Math.max(...orderingPrices))
      : fmt(product.orderingPrice ?? product.price ?? 0);

  const orderingPriceVaries =
    hasVariants &&
    orderingPrices.length > 0 &&
    Math.min(...orderingPrices) !== Math.max(...orderingPrices);

  const applyDiscounts = (price: number) => {
    return productDiscounts
      .filter((discount) => discount.isEnabled)
      .reduce((currentPrice, discount) => {
        const discounted =
          discount.type === "percentage"
            ? currentPrice - (currentPrice * discount.rate) / 100
            : currentPrice - discount.rate;

        return Math.max(0, discounted);
      }, price);
  };

  const categoryColor = category ? normalizeColor(category.color) : null;

  const marginOf = (price: number, cost?: number) =>
    cost !== undefined && cost > 0 ? price - cost : null;

  const marginPct = (price: number, cost: number) =>
    cost > 0 ? Math.round(((price - cost) / cost) * 100) : null;

  // ── Non-variant figures ──
  const flatMargin = !hasVariants
    ? marginOf(product.price, product.costPrice)
    : null;
  const flatMarginPct =
    !hasVariants && product.costPrice
      ? marginPct(product.price, product.costPrice)
      : null;

  const flatLow =
    !hasVariants &&
    product.usesStocks &&
    (product.lowStock ?? 0) > 0 &&
    (product.inStock ?? 0) <= (product.lowStock as number);

  const variantLabel = (v: ProductVariant) =>
    v.optionValues.length > 0 ? v.optionValues.join(" · ") : "Default";

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50 flex justify-end">
      {/* Right-side drawer; the body scrolls while the header and footer stay put. */}
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="product-detail-title"
        className={`pointer-events-auto relative flex h-full w-[min(88vw,34rem)] flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#161d2e] ${
          open
            ? "animate-in slide-in-from-right duration-300"
            : "animate-out slide-out-to-right fill-mode-forwards duration-300"
        } lg:w-[min(42vw,36rem)]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5 dark:border-white/10">
          <div className="flex min-w-0 gap-3 sm:gap-4">
            {/* Product Image */}
            {product.image ? (
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:h-16 sm:w-16 dark:border-white/15 dark:bg-white/5">
                <Image
                  src={product.image}
                  alt={product.name}
                  width={64}
                  height={64}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:h-16 sm:w-16 dark:border-white/15 dark:bg-white/5">
                <ImageOff className="h-5 w-5 text-slate-300 sm:h-6 sm:w-6 dark:text-[#6b7588]" />
              </div>
            )}

            <div className="min-w-0">
              <h2
                id="product-detail-title"
                className="break-words text-base font-bold text-slate-800 sm:text-lg dark:text-[#e8ecf4]"
              >
                {product.name}
              </h2>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 sm:line-clamp-none dark:text-[#9aa6bd]">
                {product.description || "Product details"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:text-[#9aa6bd] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* ── Body ── */}
        <div className="scrollbar-hide min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:space-y-7 sm:px-6 sm:py-5">
          {/* Ordering app pricing — intentionally prominent when enabled. */}
          {showInOrdering && (
            <section className="overflow-hidden rounded-xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-slate-50 dark:border-blue-400/20 dark:from-blue-400/10 dark:via-[#1b2436] dark:to-[#1b2436]">
              <div className="flex items-center justify-between gap-3 border-b border-blue-100/80 px-4 py-3 dark:border-blue-400/15">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300">
                    <ShoppingBag className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-800 dark:text-[#e8ecf4]">
                      Ordering app price
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-[#9aa6bd]">
                      Customer-facing price
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  On
                </span>
              </div>

              <div className="flex items-end justify-between gap-3 px-4 py-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-blue-700 dark:text-blue-300">
                    {hasVariants ? "Price range" : "Selling price"}
                  </p>
                  <p className="mt-1 break-words text-[25px] font-bold leading-tight tracking-tight text-slate-900 tabular-nums sm:text-[29px] dark:text-[#e8ecf4]">
                    {orderingPriceLabel}
                  </p>
                  {orderingPriceVaries && (
                    <p className="mt-1 text-[10px] text-slate-500 dark:text-[#9aa6bd]">
                      Varies by variant
                    </p>
                  )}
                </div>

                {hasVariants && (
                  <span className="mb-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-100/80 px-2 py-1 text-[10px] font-medium text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                    <Layers className="h-3 w-3" />
                    {variants.length} variants
                  </span>
                )}
              </div>
            </section>
          )}

          {/* Headline figures */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
            <Figure
              domain="price"
              label="Price"
              value={
                hasVariants && rollup
                  ? range(rollup.minPrice, rollup.maxPrice)
                  : fmt(product.price)
              }
              sub={
                productDiscounts.some((discount) => discount.isEnabled) ? (
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    After discount:{" "}
                    {hasVariants
                      ? range(
                          Math.min(
                            ...variants.map((v) =>
                              applyDiscounts(v.price ?? 0),
                            ),
                          ),
                          Math.max(
                            ...variants.map((v) =>
                              applyDiscounts(v.price ?? 0),
                            ),
                          ),
                        )
                      : fmt(applyDiscounts(product.price))}
                  </span>
                ) : hasVariants &&
                  rollup &&
                  rollup.minPrice !== rollup.maxPrice ? (
                  "varies by variant"
                ) : undefined
              }
            />

            <Figure
              domain="cost"
              label="Cost"
              value={
                hasVariants && rollup
                  ? rollup.minCost !== null
                    ? range(rollup.minCost, rollup.maxCost as number)
                    : "—"
                  : (product.costPrice ?? 0) > 0
                    ? fmt(product.costPrice as number)
                    : "—"
              }
              sub={
                hasVariants &&
                rollup &&
                rollup.costsKnown > 0 &&
                rollup.costsKnown < variants.length
                  ? `${rollup.costsKnown} of ${variants.length} recorded`
                  : undefined
              }
            />

            <Figure
              domain="stock"
              label="In stock"
              value={
                hasVariants && rollup
                  ? rollup.totalStock.toLocaleString()
                  : product.usesStocks
                    ? (product.inStock ?? 0).toLocaleString()
                    : "—"
              }
              sub={
                hasVariants && rollup ? (
                  rollup.lowCount > 0 ? (
                    <span className="font-medium text-amber-600 dark:text-amber-300">
                      {rollup.lowCount} variant
                      {rollup.lowCount > 1 ? "s" : ""} low
                    </span>
                  ) : (
                    `across ${variants.length} variants`
                  )
                ) : !product.usesStocks ? (
                  "not tracked"
                ) : flatLow ? (
                  <span className="font-medium text-amber-600 dark:text-amber-300">
                    at or below {product.lowStock}
                  </span>
                ) : (
                  `low at ${product.lowStock ?? 0}`
                )
              }
            />
          </div>

          {/* Margin — one line, and only when there's a single price pair to
              compare. With variants it belongs per row, in the table below. */}
          {flatMargin !== null && (
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/10">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-slate-400 dark:text-[#9aa6bd]">
                Margin per unit
              </span>
              <span
                className={`flex items-center gap-1.5 text-[13px] font-semibold tabular-nums ${
                  flatMargin >= 0
                    ? "text-emerald-600 dark:text-emerald-300"
                    : "text-rose-600 dark:text-rose-300"
                }`}
              >
                {flatMargin >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {fmt(flatMargin)}
                {flatMarginPct !== null && (
                  <span className="font-normal text-slate-400 dark:text-[#9aa6bd]">
                    ({flatMarginPct}%)
                  </span>
                )}
              </span>
            </div>
          )}

          {/* Variants */}
          {hasVariants && rollup && (
            <Section
              title="Variants"
              note={
                rollup.unavailable > 0
                  ? `${rollup.unavailable} unavailable`
                  : `${variants.length} total`
              }
            >
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/15">
                <table className="w-full text-[12px]">
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#1b2436]">
                    <tr className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-[#9aa6bd]">
                      <th className="px-2.5 py-2 text-left font-semibold sm:px-3">
                        Variant
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold sm:px-3">
                        Price
                      </th>
                      {showInOrdering && (
                        <th className="bg-blue-50/70 px-2.5 py-2 text-right font-semibold text-blue-700 sm:px-3 dark:bg-blue-400/10 dark:text-blue-300">
                          Ordering
                        </th>
                      )}
                      <th className="hidden px-3 py-2 text-right font-semibold sm:table-cell">
                        Cost
                      </th>
                      <th className="hidden px-3 py-2 text-right font-semibold sm:table-cell">
                        Margin
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold sm:px-3">
                        Stock
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {variants.map((v) => {
                      const stock = v.inStock ?? 0;
                      const low =
                        (v.lowStock ?? 0) > 0 &&
                        stock <= (v.lowStock as number);
                      const m = marginOf(v.price, v.costPrice);
                      const unavailable = v.isAvailable === false;

                      return (
                        <tr
                          key={v.id}
                          className={unavailable ? "opacity-55" : undefined}
                        >
                          <td className="px-2.5 py-2.5 sm:px-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`h-3.5 w-1 shrink-0 rounded-full ${DOMAIN.variant.rail}`}
                                aria-hidden="true"
                              />
                              <span className="truncate font-medium capitalize text-slate-800 dark:text-[#e8ecf4]">
                                {variantLabel(v)}
                              </span>
                              {unavailable && (
                                <Ban className="h-3 w-3 shrink-0 text-slate-400 dark:text-[#9aa6bd]" />
                              )}
                            </div>
                            <p className="mt-1 pl-3 text-[10px] tabular-nums text-slate-400 sm:hidden dark:text-[#9aa6bd]">
                              Cost{" "}
                              {(v.costPrice ?? 0) > 0
                                ? fmt(v.costPrice as number)
                                : "—"}
                              <span className="px-1 text-slate-300 dark:text-[#4a5468]">
                                ·
                              </span>
                              Margin{" "}
                              <span
                                className={
                                  m === null
                                    ? undefined
                                    : m >= 0
                                      ? "font-medium text-emerald-600 dark:text-emerald-300"
                                      : "font-medium text-rose-600 dark:text-rose-300"
                                }
                              >
                                {m === null ? "—" : fmt(m)}
                              </span>
                            </p>
                          </td>

                          <td className="px-2.5 py-2.5 text-right align-top font-semibold tabular-nums text-slate-900 sm:px-3 sm:align-middle dark:text-[#e8ecf4]">
                            {fmt(v.price)}
                          </td>

                          {showInOrdering && (
                            <td className="bg-blue-50/40 px-2.5 py-2.5 text-right align-top font-semibold tabular-nums text-blue-700 sm:px-3 sm:align-middle dark:bg-blue-400/5 dark:text-blue-300">
                              {fmt(v.orderingPrice ?? v.price ?? 0)}
                            </td>
                          )}

                          <td className="hidden px-3 py-2.5 text-right tabular-nums text-slate-500 sm:table-cell dark:text-[#9aa6bd]">
                            {(v.costPrice ?? 0) > 0
                              ? fmt(v.costPrice as number)
                              : "—"}
                          </td>

                          <td
                            className={`hidden px-3 py-2.5 text-right font-medium tabular-nums sm:table-cell ${
                              m === null
                                ? "text-slate-300 dark:text-[#6b7588]"
                                : m >= 0
                                  ? "text-emerald-600 dark:text-emerald-300"
                                  : "text-rose-600 dark:text-rose-300"
                            }`}
                          >
                            {m === null ? "—" : fmt(m)}
                          </td>

                          <td className="px-2.5 py-2.5 text-right align-top tabular-nums sm:px-3 sm:align-middle">
                            <span
                              className={
                                low
                                  ? "inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300"
                                  : "text-slate-600 dark:text-[#a9b4c7]"
                              }
                            >
                              {low && <AlertTriangle className="h-3 w-3" />}
                              {stock.toLocaleString()}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {/* Details */}
          <Section title="Details">
            <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/10 dark:border-white/10">
              <MetaRow label="Category">
                {product.categories ? (
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10 dark:ring-white/20"
                      style={{ backgroundColor: categoryColor ?? "#e2e8f0" }}
                    />
                    {category?.name ?? "Uncategorised"}
                  </span>
                ) : (
                  <span className="text-slate-400 dark:text-[#9aa6bd]">
                    Not assigned
                  </span>
                )}
              </MetaRow>

              {/* When enabled, status is already highlighted in the ordering
                  price panel. When disabled, show the status here instead. */}
              {!showInOrdering && (
                <MetaRow label="Ordering app">
                  <span className="inline-flex items-center gap-1.5 text-slate-400 dark:text-[#9aa6bd]">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-[#7b869b]" />
                    Off
                  </span>
                </MetaRow>
              )}

              {product.addons?.length !== 0 && (
                <MetaRow label="Addons">
                  {productAddons.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {productAddons.map((addon) => (
                        <span
                          key={addon._id}
                          className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200"
                        >
                          {addon.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400 dark:text-[#9aa6bd]">
                      No matching addons found
                    </span>
                  )}
                </MetaRow>
              )}

              {product.discounts?.length !== 0 && (
                <MetaRow label="Discounts Applied">
                  {productDiscounts.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {productDiscounts.map((discount) => (
                        <span
                          key={discount._id}
                          className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200"
                        >
                          <BadgePercent
                            size={13}
                            className="shrink-0 text-emerald-600 dark:text-emerald-400"
                          />
                          <span>{discount.name}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400 dark:text-[#9aa6bd]">
                      No discount applied
                    </span>
                  )}
                </MetaRow>
              )}

              <MetaRow label="Tax">
                <span
                  className={
                    product.isTaxable
                      ? "inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300"
                      : "inline-flex items-center gap-1.5 text-slate-400 dark:text-[#9aa6bd]"
                  }
                >
                  <Percent className="h-3 w-3" />
                  {product.isTaxable ? "Taxable" : "Non-taxable"}
                </span>
              </MetaRow>

              <MetaRow label="Stock">
                <span
                  className={
                    product.usesStocks
                      ? "inline-flex items-center gap-1.5 font-medium text-blue-700 dark:text-[#a8c4ee]"
                      : "flex flex-row items-center gap-1.5 text-slate-400 dark:text-[#9aa6bd]"
                  }
                >
                  <Package className="h-3 w-3" />
                  {product.usesStocks ? "Tracked" : "Not tracked"}
                </span>
              </MetaRow>

              {hasVariants && (
                <MetaRow label="Structure">
                  <span className="inline-flex items-center gap-1.5 font-medium text-violet-700 dark:text-violet-300">
                    <Layers className="h-3 w-3" />
                    {variants.length} variant{variants.length > 1 ? "s" : ""}
                  </span>
                </MetaRow>
              )}

              {product.soldBy && (
                <MetaRow label="Sold by">
                  <span className="inline-flex items-center gap-1.5 capitalize">
                    <Scale className="h-3 w-3 text-slate-400 dark:text-[#9aa6bd]" />
                    {product.soldBy}
                  </span>
                </MetaRow>
              )}
            </div>
          </Section>
        </div>

        {/* ── Footer ── */}
        <footer className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-2 dark:border-white/10 dark:bg-white/5">
          <button
            type="button"
            onClick={onClose}
            className={`${modalGhostButton} w-full rounded-xl border border-gray-200 bg-white py-2.5 text-center text-[12px] hover:bg-gray-50 dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10`}
          >
            Close
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
