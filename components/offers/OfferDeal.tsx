"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronsUpDown,
  Lock,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

import {
  useOfferForm,
  type OfferItem,
  type OfferScope,
  type RewardType,
} from "@/providers/OfferFormContext";
import { useCurrency } from "@/providers/CurrencyContext";
import { useProductsList } from "@/hooks/useProductsList";
import OfferStepCard from "./OfferStepCard";
import { AUDIENCES, DEAL_KINDS, autoCopy, dealById } from "./offerDealConfig";
import { getVariants, productLabel, variantLabel } from "@/lib/productVariants";
import { Product } from "@/lib/types/product";

const FIELD =
  "h-11 w-full rounded-xl border border-[#dadce0] bg-white px-3.5 text-sm text-[#3c4043] outline-none transition placeholder:text-[#9aa0a6] hover:border-[#bdc1c6] focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-white/10 dark:bg-white/5 dark:text-[#e8ecf4] dark:placeholder:text-[#77849b] dark:hover:border-white/20 dark:focus:border-emerald-400 dark:focus:ring-emerald-400/15 appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]";

const LABEL =
  "mb-1.5 block text-[13px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]";

const HELPER =
  "mt-1.5 text-[11px] leading-relaxed text-[#80868b] dark:text-[#9aa6bd]";

type FreeItem = { id: string; variantId?: string };

type PickerRow = {
  key: string;
  productId: string;
  variantId: string | null;
  label: string;
  search: string;
  available: boolean;
};

const toRows = (products: Product[]): PickerRow[] => {
  return products.flatMap((product): PickerRow[] => {
    const variants = getVariants(product);

    if (variants.length === 0) {
      return [
        {
          key: product.id,
          productId: product.id,
          variantId: null,
          label: product.name,
          search: product.name.toLowerCase(),
          available: true,
        },
      ];
    }

    return variants.map((variant) => {
      const label = `${product.name} · ${variantLabel(variant)}`;

      return {
        key: `${product.id}:${variant.id}`,
        productId: product.id,
        variantId: variant.id,
        label,
        search: label.toLowerCase(),
        available: variant.isAvailable && (variant.inStock ?? 0) > 0,
      };
    });
  });
};

function ProductPicker({
  value,
  variantValue,
  onChange,
  placeholder,
}: {
  value: string;
  variantValue?: string | null;
  onChange: (id: string, variantId: string | null) => void;
  placeholder: string;
}) {
  const { data: products = [], isLoading } = useProductsList();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => toRows(products), [products]);

  const selected = rows.find(
    (r) => r.productId === value && r.variantId === (variantValue ?? null),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.search.includes(q)) : rows;
  }, [rows, query]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`${FIELD} flex items-center justify-between text-left`}
      >
        <span
          className={
            selected
              ? "truncate text-[#3c4043] dark:text-[#e8ecf4]"
              : "truncate text-[#9aa0a6] dark:text-[#9aa6bd]"
          }
        >
          {selected ? selected.label : placeholder}
        </span>

        <ChevronsUpDown
          size={15}
          className="ml-2 shrink-0 text-[#9aa0a6] dark:text-[#9aa6bd]"
        />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close product list"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />

          <div className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#dadce0] bg-white shadow-lg dark:border-white/15 dark:bg-[#1b2436]">
            <div className="sticky top-0 bg-white p-2 dark:bg-[#1b2436]">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa0a6] dark:text-[#9aa6bd]"
                />

                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search items..."
                  className="w-full rounded-lg border-0 bg-[#f3f5f7] py-2.5 pl-8 pr-3 text-sm text-[#3c4043] outline-none transition placeholder:text-[#9aa0a6] focus:bg-[#eef1f4] focus:ring-2 focus:ring-emerald-400/20 dark:bg-white/[0.06] dark:text-[#e8ecf4] dark:placeholder:text-[#77849b] dark:focus:bg-white/[0.09]"
                />
              </div>
            </div>

            {isLoading ? (
              <p className="px-3 py-6 text-center text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                Loading items...
              </p>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                No items match “{query}”
              </p>
            ) : (
              filtered.map((row) => (
                <button
                  key={row.key}
                  type="button"
                  disabled={!row.available}
                  onClick={() => {
                    onChange(row.productId, row.variantId);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-[#f8f9fa] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/5"
                >
                  <span className="truncate text-[#3c4043] dark:text-[#e8ecf4]">
                    {row.label}
                  </span>

                  {row.variantId && row.variantId === variantValue && (
                    <Check
                      size={14}
                      className="shrink-0 text-blue-600 dark:text-blue-300"
                    />
                  )}

                  {!row.variantId && row.productId === value && (
                    <Check
                      size={14}
                      className="shrink-0 text-blue-600 dark:text-blue-300"
                    />
                  )}

                  {!row.available && (
                    <span className="shrink-0 text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
                      Unavailable
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

function ProductMultiPicker({
  value,
  onChange,
  placeholder,
}: {
  value: OfferItem[];
  onChange: (items: OfferItem[]) => void;
  placeholder: string;
}) {
  const { data: products = [], isLoading } = useProductsList();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => toRows(products), [products]);

  const picked = useMemo(
    () =>
      new Set(
        value.map((item) =>
          item.variantId
            ? `${item.productId}:${item.variantId}`
            : item.productId,
        ),
      ),
    [value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.search.includes(q)) : rows;
  }, [rows, query]);

  const toggle = (row: PickerRow) => {
    onChange(
      picked.has(row.key)
        ? value.filter(
            (item) =>
              !(
                item.productId === row.productId &&
                item.variantId === row.variantId
              ),
          )
        : [...value, { productId: row.productId, variantId: row.variantId }],
    );
  };

  const chips = value
    .map((item) => {
      const key = item.variantId
        ? `${item.productId}:${item.variantId}`
        : item.productId;

      return { key, label: rows.find((r) => r.key === key)?.label };
    })
    .filter((chip): chip is { key: string; label: string } => !!chip.label);

  return (
    <div>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`${FIELD} flex items-center justify-between text-left`}
        >
          <span
            className={
              value.length > 0
                ? "truncate text-[#3c4043] dark:text-[#e8ecf4]"
                : "truncate text-[#9aa0a6] dark:text-[#9aa6bd]"
            }
          >
            {value.length === 0
              ? placeholder
              : `${value.length} item${value.length > 1 ? "s" : ""} selected`}
          </span>

          <ChevronsUpDown
            size={15}
            className="ml-2 shrink-0 text-[#9aa0a6] dark:text-[#9aa6bd]"
          />
        </button>

        {open && (
          <>
            <button
              type="button"
              aria-label="Close product list"
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 cursor-default"
            />

            <div className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#dadce0] bg-white shadow-lg dark:border-white/15 dark:bg-[#1b2436]">
              <div className="sticky top-0 bg-white p-2 dark:bg-[#1b2436]">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa0a6] dark:text-[#9aa6bd]"
                  />

                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search items..."
                    className="w-full rounded-lg border-0 bg-[#f3f5f7] py-2.5 pl-8 pr-3 text-sm text-[#3c4043] outline-none transition placeholder:text-[#9aa0a6] focus:bg-[#eef1f4] focus:ring-2 focus:ring-emerald-400/20 dark:bg-white/[0.06] dark:text-[#e8ecf4] dark:placeholder:text-[#77849b] dark:focus:bg-white/[0.09]"
                  />
                </div>
              </div>

              {isLoading ? (
                <p className="px-3 py-6 text-center text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                  Loading items...
                </p>
              ) : filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                  No items match “{query}”
                </p>
              ) : (
                filtered.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    disabled={!row.available}
                    onClick={() => toggle(row)}
                    aria-pressed={picked.has(row.key)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-[#f8f9fa] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/5"
                  >
                    <span className="truncate text-[#3c4043] dark:text-[#e8ecf4]">
                      {row.label}
                    </span>

                    {picked.has(row.key) && (
                      <Check
                        size={14}
                        className="shrink-0 text-blue-600 dark:text-blue-300"
                      />
                    )}

                    {!row.available && (
                      <span className="shrink-0 text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
                        Unavailable
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dadce0] bg-white px-2.5 py-1.5 text-[12px] text-[#3c4043] dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4]"
            >
              {chip.label}

              <button
                type="button"
                aria-label={`Remove ${chip.label}`}
                onClick={() =>
                  onChange(
                    value.filter(
                      (item) =>
                        (item.variantId
                          ? `${item.productId}:${item.variantId}`
                          : item.productId) !== chip.key,
                    ),
                  )
                }
                className="cursor-pointer text-[#9aa0a6] transition-colors hover:text-[#3c4043] dark:text-[#9aa6bd] dark:hover:text-[#e8ecf4]"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OfferDeal() {
  const { form, updateField, patchForm } = useOfferForm();
  const { currency } = useCurrency();
  const { data: products = [] } = useProductsList();

  const selected = dealById(form.discountKind);

  const suggestedTitle = (
    dealId: string,
    amount: number,
    freeItem?: FreeItem,
  ) =>
    autoCopy({
      dealId,
      amount,
      freeItemName: productLabel(
        products,
        freeItem
          ? freeItem.id
          : dealId === "free-item-purchase"
            ? form.rewardProduct
            : form.freeProduct,
        freeItem
          ? freeItem.variantId
          : dealId === "free-item-purchase"
            ? form.rewardProductVariantId
            : form.freeProductVariantId,
      ),
      currency: currency.symbol,
    }).headline;

  const retitle = (dealId: string, amount: number, freeItem?: FreeItem) => {
    const mine = suggestedTitle(form.discountKind, form.value);

    return form.name === "" || form.name === mine
      ? { name: suggestedTitle(dealId, amount, freeItem) }
      : {};
  };

  const chooseDeal = (id: string) => {
    const deal = dealById(id);
    if (!deal) return;

    const amount = deal.value ? form.value : 0;

    patchForm({
      discountKind: id,
      offerScope: deal.scope,
      isUiOnlyOffer: deal.isUiOnly,
      type: deal.discountType,
      value: amount,

      // Existing BOGO continues using the API-backed `items` field.
      ...(deal.discountType === "bogo" ? {} : { items: [] }),

      // New product-level configurations use separate UI-only state.
      productItems: [],
      rewardProduct: "",
      rewardProductVariantId: undefined,
      rewardType: "percent",
      rewardValue: 0,

      // Preserve the existing free-item product only for that offer.
      ...(id === "free-item"
        ? {}
        : {
            freeProduct: "",
            freeProductVariantId: undefined,
          }),

      // minSpend is intentionally not changed here.
      // It belongs to the separate OfferCondition step.

      ...retitle(id, amount),
    });
  };

  const accents = [
    {
      icon: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300",
      active: "border-violet-400 ring-violet-500/10",
      glow: "from-violet-500/[0.09]",
      dot: "bg-violet-500",
    },
    {
      icon: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300",
      active: "border-blue-400 ring-blue-500/10",
      glow: "from-blue-500/[0.09]",
      dot: "bg-blue-500",
    },
    {
      icon: "bg-orange-50 text-orange-600 dark:bg-orange-400/10 dark:text-orange-300",
      active: "border-orange-400 ring-orange-500/10",
      glow: "from-orange-500/[0.09]",
      dot: "bg-orange-500",
    },
    {
      icon: "bg-pink-50 text-pink-600 dark:bg-pink-400/10 dark:text-pink-300",
      active: "border-pink-400 ring-pink-500/10",
      glow: "from-pink-500/[0.09]",
      dot: "bg-pink-500",
    },
    {
      icon: "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300",
      active: "border-teal-400 ring-teal-500/10",
      glow: "from-teal-500/[0.09]",
      dot: "bg-teal-500",
    },
  ];

  return (
    <OfferStepCard
      step={1}
      title="The Deal"
      subtitle="Choose what discount or freebie your customers receive."
      icon={Tag}
      accent="emerald"
    >
      {/* Offer level selection */}
      <div className="mb-7">
        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
              Where should this offer apply?
            </p>
            <p className="mt-1 text-xs text-[#80868b] dark:text-[#9aa6bd]">
              Choose products or the entire order.
            </p>
          </div>

          <span className="rounded-full bg-[#f1f3f4] px-2.5 py-1 text-[10px] font-semibold text-[#687078] dark:bg-white/5 dark:text-[#a9b4c7]">
            STEP 01
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                id: "product",
                title: "Product-level",
                description: "Discount selected products.",
                detail: "Specific items",
                icon: ShoppingBag,
                gradient: "from-blue-500/10 via-indigo-500/5 to-transparent",
                activeIcon:
                  "bg-blue-600 text-white shadow-lg shadow-blue-600/20",
                inactiveIcon:
                  "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300",
                activeBorder: "border-blue-500/60",
                activeRing: "ring-blue-500/10",
                dot: "bg-blue-500",
              },
              {
                id: "order",
                title: "Order-level",
                description: "Discount the entire order.",
                detail: "Entire order",
                icon: ReceiptText,
                gradient: "from-emerald-500/10 via-teal-500/5 to-transparent",
                activeIcon:
                  "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20",
                inactiveIcon:
                  "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300",
                activeBorder: "border-emerald-500/60",
                activeRing: "ring-emerald-500/10",
                dot: "bg-emerald-500",
              },
            ] as {
              id: OfferScope;
              title: string;
              description: string;
              detail: string;
              icon: React.ElementType;
              gradient: string;
              activeIcon: string;
              inactiveIcon: string;
              activeBorder: string;
              activeRing: string;
              dot: string;
            }[]
          ).map((option) => {
            const active = form.offerScope === option.id;
            const Icon = option.icon;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  patchForm({
                    offerScope: option.id,
                    discountKind: "",
                    isUiOnlyOffer: false,
                    name: "",
                    value: 0,
                    items: [],
                    productItems: [],
                    freeProduct: "",
                    freeProductVariantId: undefined,
                    rewardProduct: "",
                    rewardProductVariantId: undefined,
                    rewardType: "percent",
                    rewardValue: 0,
                    // minSpend remains untouched.
                  });
                }}
                aria-pressed={active}
                className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 sm:p-5 ${
                  active
                    ? `${option.activeBorder} bg-white shadow-md ring-4 ${option.activeRing} dark:bg-[#1c293d]`
                    : "border-[#e5e7eb] bg-white hover:-translate-y-0.5 hover:border-[#cbd0d7] hover:shadow-md dark:border-white/10 dark:bg-[#161d2e] dark:hover:border-white/20"
                }`}
              >
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${option.gradient} transition-opacity duration-200 ${
                    active
                      ? "opacity-100"
                      : "opacity-40 group-hover:opacity-100"
                  }`}
                />

                <div className="relative">
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-200 ${
                        active
                          ? option.activeIcon
                          : `${option.inactiveIcon} group-hover:scale-105`
                      }`}
                    >
                      <Icon size={21} strokeWidth={1.8} />
                    </div>

                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-200 ${
                        active
                          ? "scale-100 border-emerald-500 bg-emerald-500 text-white"
                          : "border-[#dfe2e6] bg-white/70 text-transparent dark:border-white/15 dark:bg-white/5"
                      }`}
                    >
                      <Check size={13} strokeWidth={3} />
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="text-[15px] font-bold text-[#30343b] dark:text-[#e8ecf4]">
                      {option.title}
                    </p>

                    <p className="mt-1.5 min-h-[34px] text-xs leading-relaxed text-[#7b818a] dark:text-[#9aa6bd]">
                      {option.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#9298a1] dark:text-[#8491a7]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${option.dot}`}
                      />
                      {option.detail}
                    </span>

                    <ArrowUpRight
                      size={15}
                      className={`transition-all duration-200 ${
                        active
                          ? "translate-x-0 text-[#3c4043] dark:text-white"
                          : "-translate-x-1 text-[#aeb4bc] opacity-0 group-hover:translate-x-0 group-hover:opacity-100 dark:text-[#9aa6bd]"
                      }`}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Offer type selection */}
      <div className="mt-7">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
              Pick your offer type
            </p>
            <p className="mt-1 text-xs text-[#80868b] dark:text-[#9aa6bd]">
              Choose your deal.
            </p>
          </div>

          <span className="shrink-0 rounded-lg border border-[#e8eaed] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#7b818a] dark:border-white/10 dark:bg-white/5 dark:text-[#a9b4c7]">
            {DEAL_KINDS.filter((deal) => deal.scope === form.offerScope).length}{" "}
            DEAL TYPES
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {DEAL_KINDS.filter((deal) => deal.scope === form.offerScope).map(
            (deal, index) => {
              const active = form.discountKind === deal.id;
              const accent = accents[index % accents.length];

              return (
                <button
                  key={deal.id}
                  type="button"
                  onClick={() => chooseDeal(deal.id)}
                  aria-pressed={active}
                  className={`group relative isolate min-h-[154px] overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${
                    active
                      ? `border-emerald-400 bg-white shadow-md ring-4 ring-emerald-500/10 dark:bg-[#1c293d]`
                      : "border-[#e5e7eb] bg-white hover:-translate-y-1 hover:border-[#cbd0d7] hover:shadow-lg dark:border-white/10 dark:bg-[#161d2e] dark:hover:border-white/20"
                  }`}
                >
                  <div
                    className={`pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br ${accent.glow} via-transparent to-transparent transition-opacity duration-200 ${
                      active
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100"
                    }`}
                  />

                  {deal.isUiOnly && (
                    <div className="pointer-events-none absolute inset-0 -z-10 bg-amber-400/[0.035] dark:bg-amber-300/[0.025]" />
                  )}

                  <div className="absolute right-3 top-3 flex items-center gap-1.5">
                    {deal.isUiOnly && (
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 shadow-sm dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300">
                        <Lock size={13} />
                      </span>
                    )}

                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full transition-all duration-200 ${
                        active
                          ? "scale-100 bg-emerald-500 text-white"
                          : "scale-75 bg-transparent text-transparent"
                      }`}
                    >
                      <Check size={13} strokeWidth={3} />
                    </span>
                  </div>

                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl text-[22px] transition-transform duration-200 group-hover:scale-110 ${accent.icon}`}
                  >
                    {deal.icon}
                  </div>

                  <div className="mt-4 pr-5">
                    <p className="text-[13px] font-bold leading-snug text-[#30343b] dark:text-[#e8ecf4]">
                      {deal.title}
                    </p>

                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#80868b] dark:text-[#9aa6bd]">
                      {deal.subtitle}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    {deal.isUiOnly ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        <Lock size={10} />
                        Coming soon
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${accent.dot}`}
                        />
                        Available
                      </span>
                    )}

                    <ArrowUpRight
                      size={15}
                      className={`transition-all duration-200 ${
                        active
                          ? "translate-x-0 text-emerald-600 opacity-100 dark:text-emerald-300"
                          : "-translate-x-1 text-[#aeb4bc] opacity-0 group-hover:translate-x-0 group-hover:opacity-100 dark:text-[#9aa6bd]"
                      }`}
                    />
                  </div>
                </button>
              );
            },
          )}
        </div>
      </div>

      {/* Configuration fields */}
      {selected && (
        <div className="mt-7 space-y-6">
          {/* Discount value */}
          {selected.value && (
            <div className="max-w-md">
              <label className={LABEL}>
                {selected.value.label} <span className="text-red-500">*</span>
              </label>

              <div className="relative">
                {selected.value.prefix && (
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#80868b] dark:text-[#9aa6bd]">
                    {selected.value.prefix}
                  </span>
                )}

                <input
                  type="number"
                  min={0}
                  value={form.value || ""}
                  onChange={(e) => {
                    const amount = Number(e.target.value);

                    patchForm({
                      value: amount,
                      ...retitle(form.discountKind, amount),
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                  }}
                  onWheelCapture={(e) => {
                    e.currentTarget.blur();
                  }}
                  placeholder={selected.value.placeholder}
                  className={`${FIELD} tabular-nums ${
                    selected.value.prefix ? "pl-10" : "pl-3.5"
                  } ${selected.value.suffix ? "pr-10" : "pr-3.5"}`}
                />

                {selected.value.suffix && (
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#80868b] dark:text-[#9aa6bd]">
                    {selected.value.suffix}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Product-level qualifying products */}
          {[
            "product-percentage",
            "product-fixed",
            "bundle-discount",
            "free-item-purchase",
          ].includes(form.discountKind) && (
            <div className="max-w-md">
              <label className={LABEL}>
                {form.discountKind === "bundle-discount"
                  ? "Which products must be purchased together?"
                  : form.discountKind === "free-item-purchase"
                    ? "Which products qualify for this offer?"
                    : "Which products receive this discount?"}{" "}
                <span className="text-red-500">*</span>
              </label>

              <ProductMultiPicker
                value={form.productItems}
                onChange={(items) => updateField("productItems", items)}
                placeholder="Choose qualifying products..."
              />

              <p className={HELPER}>Select products or specific variants.</p>
            </div>
          )}

          {/* {[
  "product-percentage",
  "product-fixed",
  "free-item-purchase",
].includes(form.discountKind) && (
  <div className="max-w-md">
    <label className={LABEL}>
      {form.discountKind === "free-item-purchase"
        ? "Which product qualifies for this offer?"
        : "Which product receives this discount?"}{" "}
      <span className="text-red-500">*</span>
    </label>

    <ProductPicker
      value={form.productItems[0]?.productId ?? ""}
      variantValue={form.productItems[0]?.variantId ?? null}
      onChange={(productId, variantId) =>
        updateField("productItems", [
          { productId, variantId },
        ])
      }
      placeholder="Choose a product..."
    />

    <p className={HELPER}>
      Select one product or a specific variant.
    </p>
  </div>
)}

{form.discountKind === "bundle-discount" && (
  <div className="max-w-md">
    <label className={LABEL}>
      Which products must be purchased together?{" "}
      <span className="text-red-500">*</span>
    </label>

    <ProductMultiPicker
      value={form.productItems}
      onChange={(items) => updateField("productItems", items)}
      placeholder="Choose bundle products..."
    />

    <p className={HELPER}>
      Select multiple products or specific variants to create your bundle.
    </p>
  </div>
)} */}

          {/* Product-level free reward */}
          {form.discountKind === "free-item-purchase" && (
            <div className="max-w-md">
              <label className={LABEL}>
                Which item does the customer get free?{" "}
                <span className="text-red-500">*</span>
              </label>

              <ProductPicker
                value={form.rewardProduct}
                variantValue={form.rewardProductVariantId || null}
                onChange={(id, variantId) => {
                  patchForm({
                    rewardProduct: id,
                    rewardProductVariantId: variantId ?? undefined,
                    ...retitle(form.discountKind, form.value, {
                      id,
                      variantId: variantId ?? undefined,
                    }),
                  });
                }}
                placeholder="Choose the free reward..."
              />
            </div>
          )}

          {/* Existing BOGO */}
          {form.discountKind === "bogo" && (
            <div className="max-w-md">
              <label className={LABEL}>
                Which items is this offer on?{" "}
                <span className="text-red-500">*</span>
              </label>

              <ProductMultiPicker
                value={form.items}
                onChange={(items) => updateField("items", items)}
                placeholder="Choose the items..."
              />

              <p className={HELPER}>
                Each selected product or variant is treated as a separate
                eligible item.
              </p>
            </div>
          )}

          {/* Existing order-level free item.
              Minimum spend is configured in OfferCondition. */}
          {form.discountKind === "free-item" && (
            <div className="max-w-md">
              <label className={LABEL}>
                Which item is free? <span className="text-red-500">*</span>
              </label>

              <ProductPicker
                value={form.freeProduct}
                variantValue={form.freeProductVariantId || null}
                onChange={(id, variantId) => {
                  patchForm({
                    freeProduct: id,
                    freeProductVariantId: variantId ?? undefined,
                    ...retitle(form.discountKind, form.value, {
                      id,
                      variantId: variantId ?? undefined,
                    }),
                  });
                }}
                placeholder="Choose the free item..."
              />

              <p className={HELPER}>
                Minimum order amount is configured in Offer Conditions.
              </p>
            </div>
          )}

          {/* Spend X Get Y.
              Minimum spend is configured in OfferCondition. */}
          {form.discountKind === "spend-x-get-y" && (
            <div className="space-y-4">
              <div className="max-w-md">
                <label className={LABEL}>What does the customer get?</label>

                <select
                  value={form.rewardType}
                  onChange={(e) =>
                    patchForm({
                      rewardType: e.target.value as RewardType,
                      rewardValue: 0,
                      rewardProduct: "",
                      rewardProductVariantId: undefined,
                    })
                  }
                  className={FIELD}
                >
                  <option value="percent">Percentage discount</option>
                  <option value="amount">Fixed amount discount</option>
                  <option value="freeItem">Free item</option>
                </select>
              </div>

              {form.rewardType !== "freeItem" ? (
                <div className="max-w-md">
                  <label className={LABEL}>
                    {form.rewardType === "percent"
                      ? "Reward discount percentage"
                      : "Reward discount amount"}{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <div className="relative">
                    {form.rewardType === "amount" && (
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#80868b] dark:text-[#9aa6bd]">
                        {currency.symbol}
                      </span>
                    )}

                    <input
                      type="number"
                      min={0}
                      max={form.rewardType === "percent" ? 99 : undefined}
                      value={form.rewardValue || ""}
                      onChange={(e) =>
                        updateField("rewardValue", Number(e.target.value))
                      }
                      placeholder={form.rewardType === "percent" ? "10" : "100"}
                      className={`${FIELD} ${
                        form.rewardType === "amount" ? "pl-10" : "pl-3.5"
                      } ${form.rewardType === "percent" ? "pr-10" : ""}`}
                    />

                    {form.rewardType === "percent" && (
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#80868b] dark:text-[#9aa6bd]">
                        %
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="max-w-md">
                  <label className={LABEL}>
                    Which item is the reward?{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <ProductPicker
                    value={form.rewardProduct}
                    variantValue={form.rewardProductVariantId || null}
                    onChange={(id, variantId) =>
                      patchForm({
                        rewardProduct: id,
                        rewardProductVariantId: variantId ?? undefined,
                      })
                    }
                    placeholder="Choose the reward item..."
                  />
                </div>
              )}
            </div>
          )}

          {/* UI-only offer notice */}
          {selected.isUiOnly && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-400/20 dark:bg-amber-400/[0.07]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                <Lock size={15} />
              </span>

              <div>
                <p className="text-[13px] font-semibold text-amber-900 dark:text-amber-200">
                  Configuration preview
                </p>

                <p className="mt-1 text-[12px] leading-relaxed text-amber-800/80 dark:text-amber-200/70">
                  This offer type is available to explore, but it cannot be
                  created yet. Saving will be enabled once the POS supports this
                  offer type.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Offer title */}
      {selected && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-400/25 dark:bg-emerald-400/[0.06] sm:p-5">
          <label className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
            <Sparkles
              size={14}
              className="text-emerald-600 dark:text-emerald-300"
            />
            Offer title
          </label>

          <input
            type="text"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder={suggestedTitle(form.discountKind, form.value)}
            className="h-11 w-full rounded-xl border border-emerald-200 bg-white px-3.5 text-sm text-[#3c4043] outline-none transition placeholder:text-[#9aa0a6] focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-emerald-400/20 dark:bg-white/5 dark:text-[#e8ecf4] dark:placeholder:text-[#77849b]"
          />

          <p className="mt-2 text-[11px] leading-relaxed text-[#5f6368] dark:text-[#a9b4c7]">
            This is the headline customers read and the name you will find the
            offer under. Edit it and it stops following the deal.
          </p>
        </div>
      )}

      {/* Customer audience — locked */}
      <div
        aria-hidden
        className="mt-6 cursor-not-allowed border-t border-[#e8eaed] pt-5 opacity-50 dark:border-white/10"
      >
        <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[#5f6368] dark:text-[#a9b4c7]">
          <Lock size={12} className="shrink-0" />
          Who can use this
        </p>

        <div className="flex flex-wrap gap-2">
          {AUDIENCES.map((option) => (
            <button
              key={option.id}
              type="button"
              disabled
              tabIndex={-1}
              className="h-8 cursor-not-allowed rounded-lg border border-[#dadce0] bg-white px-4 text-[13px] font-semibold text-[#5f6368] dark:border-white/15 dark:bg-white/5 dark:text-[#a9b4c7]"
            >
              {option.label}
            </button>
          ))}
        </div>

        <p className="mt-2.5 text-[12px] text-[#9aa0a6] dark:text-[#9aa6bd]">
          Coming soon — offers currently apply to every customer.
        </p>
      </div>
    </OfferStepCard>
  );
}
