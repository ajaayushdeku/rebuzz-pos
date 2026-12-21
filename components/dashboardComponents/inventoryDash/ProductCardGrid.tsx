"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import {
  Search,
  ArrowUpDown,
  X,
  BoxesIcon,
  ChevronUp,
  ChevronDown,
  PackageCheck,
  PackageX,
  type LucideIcon,
} from "lucide-react";

import { InventoryItem } from "@/lib/mockData/mock-inventory-data";
import { useSalesByItemQuery } from "@/hooks/useInventory";
import { nameTokens } from "@/lib/salesVelocity";
import ProductCard from "@/components/product/ProductCard";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { useCategories } from "@/hooks/useCategories";

const INITIAL_COUNT = 8;
const LOAD_MORE_COUNT = 8;

type ItemSortKey =
  | "stock-desc"
  | "stock-asc"
  | "price-desc"
  | "price-asc"
  | "cost-desc"
  | "cost-asc";

type SalesSortKey =
  | "revenue-desc"
  | "revenue-asc"
  | "profit-desc"
  | "profit-asc";

export type ProductGridSortKey = "default" | ItemSortKey | SalesSortKey;

export type ProductGridStockTab = "all" | "tracked" | "untracked";

export type ProductGridView = "grid" | "list";

export interface ProductGridFilters {
  search: string;
  setSearch: (value: string) => void;
  sortBy: ProductGridSortKey;
  setSortBy: (value: ProductGridSortKey) => void;
  stockTab: ProductGridStockTab;
  setStockTab: (value: ProductGridStockTab) => void;
  selectedCategory: string | undefined;
  setSelectedCategory: (value: string | undefined) => void;
}

export const STOCK_TABS: {
  value: ProductGridStockTab;
  label: string;
  icon: LucideIcon;
}[] = [
  { value: "all", label: "All", icon: BoxesIcon },
  { value: "tracked", label: "Tracked", icon: PackageCheck },
  { value: "untracked", label: "Untracked", icon: PackageX },
];

export const SORT_OPTIONS: { value: ProductGridSortKey; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "stock-desc", label: "Stock: High → Low" },
  { value: "stock-asc", label: "Stock: Low → High" },
  { value: "price-desc", label: "Selling Price: High → Low" },
  { value: "price-asc", label: "Selling Price: Low → High" },
  { value: "cost-desc", label: "Cost Price: High → Low" },
  { value: "cost-asc", label: "Cost Price: Low → High" },
  { value: "revenue-desc", label: "Revenue: High → Low" },
  { value: "revenue-asc", label: "Revenue: Low → High" },
  { value: "profit-desc", label: "Net Profit: High → Low" },
  { value: "profit-asc", label: "Net Profit: Low → High" },
];

const SORT_COMPARATORS: Record<
  ItemSortKey,
  (a: InventoryItem, b: InventoryItem) => number
> = {
  "stock-desc": (a, b) => b.inStock - a.inStock,
  "stock-asc": (a, b) => a.inStock - b.inStock,
  "price-desc": (a, b) => b.price - a.price,
  "price-asc": (a, b) => a.price - b.price,
  "cost-desc": (a, b) => b.costPrice - a.costPrice,
  "cost-asc": (a, b) => a.costPrice - b.costPrice,
};

const SALES_SORT_KEYS: SalesSortKey[] = [
  "revenue-desc",
  "revenue-asc",
  "profit-desc",
  "profit-asc",
];

type SaleFigures = {
  revenue: number;
  netProfit: number;
  orderCount: number;
};

function SkeletonCard({ view = "grid" }: { view?: ProductGridView }) {
  const isGrid = view === "grid";

  return (
    <div
      className={`animate-pulse overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white dark:border-white/10 dark:bg-[#161d2e] ${
        isGrid ? "p-3.5" : "p-3"
      }`}
    >
      {isGrid ? (
        /* Grid skeleton */
        <div className="flex flex-col gap-3">
          {/* Image + availability */}
          <div className="relative">
            <div className="h-36 w-full rounded-xl bg-gray-200 dark:bg-white/10 sm:h-40" />

            <div className="absolute right-2 top-2 h-6 w-16 rounded-full bg-gray-100 dark:bg-white/10" />
          </div>

          {/* Product information */}
          <div className="space-y-2">
            <div className="h-3.5 w-3/4 rounded bg-gray-200 dark:bg-white/15" />
            <div className="h-2.5 w-1/2 rounded bg-gray-100 dark:bg-white/10" />
          </div>

          {/* Price */}
          <div className="flex items-center justify-between">
            <div className="h-4 w-20 rounded bg-gray-200 dark:bg-white/15" />
            <div className="h-3 w-14 rounded bg-gray-100 dark:bg-white/10" />
          </div>

          {/* Stock information */}
          <div className="space-y-2 rounded-xl bg-gray-50 p-2.5 dark:bg-white/[0.04]">
            <div className="flex items-center justify-between">
              <div className="h-2.5 w-16 rounded bg-gray-200 dark:bg-white/10" />
              <div className="h-2.5 w-10 rounded bg-gray-200 dark:bg-white/10" />
            </div>

            <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between border-t border-gray-100 pt-2.5 dark:border-white/[0.07]">
            <div className="h-2.5 w-20 rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-7 w-7 rounded-full bg-gray-200 dark:bg-white/10" />
          </div>
        </div>
      ) : (
        /* List skeleton */
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Thumbnail */}
          <div className="h-16 w-16 shrink-0 rounded-xl bg-gray-200 sm:h-[72px] sm:w-[72px] dark:bg-white/10" />

          {/* Main product information */}
          <div className="min-w-0 flex-1">
            <div className="space-y-2">
              <div className="h-3.5 w-2/3 max-w-48 rounded bg-gray-200 dark:bg-white/15" />
              <div className="h-2.5 w-1/3 max-w-28 rounded bg-gray-100 dark:bg-white/10" />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="h-3.5 w-16 rounded bg-gray-200 dark:bg-white/15" />
              <div className="h-2.5 w-20 rounded bg-gray-100 dark:bg-white/10" />
            </div>
          </div>

          {/* Stock details */}
          <div className="hidden w-28 shrink-0 space-y-2 sm:block">
            <div className="flex items-center justify-between">
              <div className="h-2.5 w-10 rounded bg-gray-100 dark:bg-white/10" />
              <div className="h-2.5 w-8 rounded bg-gray-200 dark:bg-white/10" />
            </div>

            <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Trailing action */}
          <div className="h-7 w-7 shrink-0 rounded-full bg-gray-100 dark:bg-white/10" />
        </div>
      )}
    </div>
  );
}

const ProductCardGrid = ({
  items,
  startDate,
  endDate,
  filters,
  view = "grid",
}: {
  items: InventoryItem[];
  startDate: string;
  endDate: string;
  filters: ProductGridFilters;
  view?: ProductGridView;
}) => {
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const [loading, setLoading] = useState(false);

  const {
    search,
    setSearch,
    sortBy,
    setSortBy,
    stockTab,
    setStockTab,
    selectedCategory,
    setSelectedCategory,
  } = filters;

  const { data: categories = [] } = useCategories();

  useEffect(() => {
    if (!selectedCategory && categories.length) {
      const allCategory = categories.find((cat) => cat.name === "All");
      setSelectedCategory(allCategory?._id);
    }
  }, [categories, selectedCategory, setSelectedCategory]);

  // Sales figures for the selected date range.
  const { data: sales } = useSalesByItemQuery(startDate, endDate);

  const salesMap = useMemo(() => {
    const map = new Map<string, SaleFigures>();

    for (const s of sales ?? []) {
      map.set(nameTokens(s.name), {
        revenue: s.totalRevenue ?? 0,
        netProfit: s.netProfit ?? 0,
        orderCount: s.count ?? 0,
      });
    }

    return map;
  }, [sales]);

  // Expand products with variants into individual inventory items.
  const expandedItems = useMemo(() => {
    const out: InventoryItem[] = [];

    for (const item of items) {
      if (item.variants && item.variants.length > 0) {
        for (const v of item.variants) {
          out.push({
            ...item,
            id: v.id,
            name:
              v.optionValues.length > 0
                ? `${item.name} [${v.optionValues.join(",")}]`
                : item.name,
            price: v.price,
            costPrice: v.costPrice,
            orderingPrice: v.orderingPrice ?? v.price,
            inStock: v.inStock,
            lowStock: v.lowStock,
            usesStocks: item.usesStocks,
            showInOrdering: item.showInOrdering,
            isAvailable: v.isAvailable,
            variants: undefined,
          });
        }
      } else {
        out.push(item);
      }
    }

    return out;
  }, [items]);

  // Map variant card IDs to their parent product.
  const parentByCardId = useMemo(() => {
    const map = new Map<string, { name: string; variantCount: number }>();

    for (const item of items) {
      const variants = item.variants ?? [];

      if (variants.length === 0) continue;

      for (const v of variants) {
        map.set(v.id, {
          name: item.name,
          variantCount: variants.length,
        });
      }
    }

    return map;
  }, [items]);

  // Resolve sales figures for each card.
  const salesFor = useCallback(
    (item: InventoryItem): { sale?: SaleFigures; sharedVariants: number } => {
      const own = salesMap.get(nameTokens(item.name));

      if (own) {
        return { sale: own, sharedVariants: 0 };
      }

      const parent = parentByCardId.get(item.id);

      if (!parent) {
        return { sharedVariants: 0 };
      }

      const parentSale = salesMap.get(nameTokens(parent.name));

      return parentSale
        ? { sale: parentSale, sharedVariants: parent.variantCount }
        : { sharedVariants: 0 };
    },
    [salesMap, parentByCardId],
  );

  // Counts for stock tracking tabs.
  const stockCounts = useMemo(() => {
    const tracked = expandedItems.filter((i) => i.usesStocks).length;

    return {
      all: expandedItems.length,
      tracked,
      untracked: expandedItems.length - tracked,
    };
  }, [expandedItems]);

  // Filtering and sorting.
  const processed = useMemo(() => {
    // 1. Stock filter
    const byStock =
      stockTab === "all"
        ? expandedItems
        : expandedItems.filter((i) =>
            stockTab === "tracked" ? i.usesStocks : !i.usesStocks,
          );

    // 2. Search filter
    const q = search.trim().toLowerCase();

    const bySearch = q
      ? byStock.filter((i) => i.name.toLowerCase().includes(q))
      : byStock;

    // 3. Category filter
    const allCategoryId = categories.find((cat) => cat.name === "All")?._id;
    const noneCategoryId = categories.find((cat) => cat.name === "None")?._id;

    const byCategory =
      selectedCategory === allCategoryId
        ? bySearch
        : selectedCategory === noneCategoryId
          ? bySearch.filter((i) => !i.categories)
          : bySearch.filter((i) => i.categories === selectedCategory);

    if (sortBy === "default") {
      return byCategory;
    }

    // 4. Sales-based sorting
    if ((SALES_SORT_KEYS as string[]).includes(sortBy)) {
      const metric = (item: InventoryItem) => {
        const { sale } = salesFor(item);

        return sortBy.startsWith("revenue")
          ? (sale?.revenue ?? 0)
          : (sale?.netProfit ?? 0);
      };

      const dir = sortBy.endsWith("-asc") ? 1 : -1;

      return [...byCategory].sort((a, b) => (metric(a) - metric(b)) * dir);
    }

    // 5. Item-based sorting
    return [...byCategory].sort(SORT_COMPARATORS[sortBy as ItemSortKey]);
  }, [
    expandedItems,
    search,
    selectedCategory,
    categories,
    sortBy,
    salesFor,
    stockTab,
  ]);

  // Reset pagination when filters change.
  const filterKey = `${search}|${sortBy}|${stockTab}`;

  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);

  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(INITIAL_COUNT);
  }

  const visibleItems = processed.slice(0, visibleCount);

  const hasMore = visibleCount < processed.length;
  const canHide = visibleCount > INITIAL_COUNT;

  const handleLoadMore = useCallback(() => {
    setLoading(true);

    setTimeout(() => {
      setVisibleCount((prev) =>
        Math.min(prev + LOAD_MORE_COUNT, processed.length),
      );

      setLoading(false);
    }, 600);
  }, [processed.length]);

  const handleHide = useCallback(() => {
    setVisibleCount(INITIAL_COUNT);
  }, []);

  const skeletonCount = Math.min(
    LOAD_MORE_COUNT,
    processed.length - visibleCount,
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar: Search + Sort + Stock filters */}
      <div className="mb-4 mt-6 flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative min-w-0 flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#7b869b]"
          />

          <input
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#dadce0] bg-white pl-9 pr-9 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10 dark:border-white/15 dark:bg-white/[0.04] dark:text-[#e8ecf4]"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-[#7b869b] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Controls */}
        <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:shrink-0">
          {/* Sort */}
          <div className="flex h-10 min-w-0 flex-1 items-center gap-1.5 lg:flex-none lg:gap-2">
            <ArrowUpDown
              size={14}
              className="shrink-0 text-gray-400 dark:text-[#7b869b]"
            />

            <FilterSelect
              value={sortBy}
              options={SORT_OPTIONS}
              onChange={(val) => setSortBy(val as ProductGridSortKey)}
              className="min-w-0 flex-1 py-1.5 text-[13px] lg:w-[170px]"
              buttonClassName="h-10 w-full rounded-xl px-3 text-xs tracking-wide"
              menuClassName="w-48 max-w-[calc(100vw-2rem)]"
            />
          </div>

          {/* Vertical divider */}
          <div className="mx-0.5 hidden h-6 w-px shrink-0 bg-[#dadce0] dark:bg-white/15 lg:inline" />

          {/* Stock filters */}
          <div className="flex min-w-0 flex-1 items-center lg:flex-none lg:gap-2.5">
            <span className="hidden shrink-0 text-xs font-semibold text-gray-500 dark:text-[#9aa6bd] lg:inline">
              Stock
            </span>

            <div
              role="radiogroup"
              aria-label="Stock tracking"
              className="flex w-full min-w-0 items-center gap-0.5 rounded-xl border border-gray-200/80 bg-gray-100/80 p-0.5 lg:w-auto dark:border-white/10 dark:bg-white/[0.04]"
            >
              {STOCK_TABS.map((tab) => {
                const selected = stockTab === tab.value;
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setStockTab(tab.value)}
                    className={`flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-xs transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#171e2c] lg:flex-none lg:gap-1.5 lg:px-3 ${
                      selected
                        ? "bg-white font-semibold text-[#244074] shadow-sm ring-1 ring-black/[0.04] dark:bg-[#263750] dark:text-[#c2d8ff] dark:ring-white/[0.08]"
                        : "font-medium text-gray-500 hover:bg-white/60 hover:text-gray-800 dark:text-[#9aa6bd] dark:hover:bg-white/[0.06] dark:hover:text-[#e8ecf4]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        selected
                          ? "text-[#244074] dark:text-[#a8c4ee]"
                          : "text-gray-400 dark:text-[#7b869b]"
                      }`}
                      aria-hidden
                    />

                    <span className="hidden truncate text-xs md:inline">
                      {tab.label}
                    </span>

                    <span
                      className={`inline-flex min-w-[22px] items-center justify-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                        selected
                          ? "bg-blue-50 text-[#244074] dark:bg-white/10 dark:text-[#c2d8ff]"
                          : "bg-gray-200/70 text-gray-500 dark:bg-white/[0.07] dark:text-[#a9b4c7]"
                      }`}
                    >
                      {stockCounts[tab.value]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {processed.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <BoxesIcon
              size={24}
              className="text-[#9aa0a6] dark:text-[#9aa6bd]"
            />
          </div>

          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            No products found
          </p>

          <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            Filtered product data will appear here
          </p>

          {search && (
            <p className="mt-1 text-xs text-gray-300 dark:text-[#6b7588]">
              Try a different search term.
            </p>
          )}
        </div>
      )}

      {/* Product Display: Grid or List */}
      <div
        key={view}
        className={`mb-3 ${
          view === "grid"
            ? "grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
            : "flex flex-col gap-2"
        }`}
      >
        {visibleItems.map((item, idx) => {
          const { sale, sharedVariants } = salesFor(item);

          return (
            <div
              key={item.id}
              className="product-view-enter min-w-0"
              style={{
                animationDelay: `${Math.min(idx, 8) * 35}ms`,
              }}
            >
              <ProductCard
                item={item}
                revenue={sale?.revenue}
                netProfit={sale?.netProfit}
                orderCount={sale?.orderCount}
                sharedVariants={sharedVariants}
                view={view}
              />
            </div>
          );
        })}

        {/* Loading skeleton cards */}
        {loading &&
          Array.from({ length: skeletonCount }).map((_, i) => (
            <div key={`skeleton-${i}`} className="min-w-0">
              <SkeletonCard view={view} />
            </div>
          ))}
      </div>

      {/* Pagination Actions */}
      {(hasMore || canHide) && (
        <div className="mb-3 flex items-center justify-center gap-3">
          {hasMore && (
            <button
              onClick={handleLoadMore}
              disabled={loading}
              className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3 py-1 text-[11px] text-[#3c4043] transition-colors hover:bg-[#f8f9fa] disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:hover:bg-white/10"
            >
              {loading && (
                <svg
                  className="h-3.5 w-3.5 animate-spin text-gray-500 dark:text-[#9aa6bd]"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
              )}

              {loading ? (
                "Loading..."
              ) : (
                <span className="flex flex-row items-center gap-1">
                  <ChevronDown size={12} />
                  Show more
                </span>
              )}
            </button>
          )}

          {canHide && (
            <button
              onClick={handleHide}
              disabled={loading}
              className="flex cursor-pointer flex-row items-center gap-1 rounded-full border border-[#dadce0] bg-white px-3 py-1 text-[11px] text-[#3c4043] transition-colors hover:bg-[#f8f9fa] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:hover:bg-white/10"
            >
              <ChevronUp size={12} />
              Show less
            </button>
          )}
        </div>
      )}

      {/* Product view transition */}
      <style jsx global>{`
        @keyframes productViewEnter {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.985);
          }

          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .product-view-enter {
          animation: productViewEnter 280ms cubic-bezier(0.2, 0.7, 0.3, 1) both;
        }

        @media (prefers-reduced-motion: reduce) {
          .product-view-enter {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
};

export default ProductCardGrid;
