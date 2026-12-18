"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Box, ChartPie, List, LayoutGrid, Package } from "lucide-react";

import ChartErrorBoundary from "@/components/ui/charterrorboundary";
import {
  DateRangeFilter,
  type DateRangeValue,
} from "@/components/dashboardComponents/staffDash/DateRangeFilter";
import {
  InventoryValueSummaryWrapper,
  InventoryAlertsWrapper,
  ProductCardGridWrapper,
  FastSlowMovingItemsWrapper,
  StockMovementChartWrapper,
  InventoryMovementAnalysisWrapper,
  PredictiveRestockingSuggestionsWrapper,
  ProductStockEditModalWrapper,
} from "@/components/componentWrappers/InventoryWrapper";
import {
  InventoryAlertsSkeleton,
  ProductCardGridSkeleton,
  FastSlowMovingItemsSkeleton,
  StockMovementChartSkeleton,
  InventoryMovementAnalysisSkeleton,
  PredictiveRestockingSkeleton,
} from "@/components/dashboardComponents/inventoryDash/InventorySkeletons";
import PageHeader from "@/components/ui/PageHeader";
import { useCategories } from "@/hooks/useCategories";
import { normalizeColor } from "@/services/category.client";
import {
  type ProductGridFilters,
  type ProductGridSortKey,
  type ProductGridStockTab,
} from "@/components/dashboardComponents/inventoryDash/ProductCardGrid";

/** Default revenue/profit window: last 30 days. */
function getDefaultDateRange(): DateRangeValue {
  const today = new Date();
  const toStr = (d: Date) => d.toISOString().split("T")[0];
  const start = new Date(today);
  start.setDate(today.getDate() - 29);
  return { startDate: toStr(start), endDate: toStr(today) };
}

function CategoryToolbarSkeleton({ custom = false }: { custom?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 ${
        custom ? "flex-wrap" : "overflow-hidden"
      }`}
    >
      {(custom ? [72, 88, 64, 104, 76, 92] : [48, 76, 64, 88]).map(
        (width, index) => (
          <div
            key={index}
            className="h-6 shrink-0 animate-pulse rounded-full bg-gray-200/80 dark:bg-white/[0.08]"
            style={{ width }}
          />
        ),
      )}
    </div>
  );
}

export default function InventoryPage() {
  // Shared date range — applied ONLY to the revenue/profit metrics in the
  // Inventory Valuation summary and product cards. Most stock analysis is
  // date-independent.
  const [dateRange, setDateRange] = useState<DateRangeValue>(
    getDefaultDateRange(),
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [activeView, setActiveView] = useState<"products" | "analytics">(
    "products",
  );
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<ProductGridSortKey>("default");
  const [stockTab, setStockTab] = useState<ProductGridStockTab>("all");
  const [selectedCategory, setSelectedCategory] = useState<
    string | undefined
  >();
  const [categoryView, setCategoryView] = useState<"scroll" | "grid">("scroll");
  const stickyActionsRef = useRef<HTMLDivElement | null>(null);
  const [stickyActionsWidth, setStickyActionsWidth] = useState(0);

  const { data: categories = [], isLoading: isCategoriesLoading } =
    useCategories();

  useEffect(() => {
    const actions = stickyActionsRef.current;
    if (!actions) return;

    const updateWidth = () => {
      setStickyActionsWidth(
        Math.ceil(actions.getBoundingClientRect().width) + 24,
      );
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(actions);
    return () => observer.disconnect();
  }, [activeView]);

  useEffect(() => {
    if (!selectedCategory && categories.length) {
      setSelectedCategory(
        categories.find((category) => category.name === "All")?._id,
      );
    }
  }, [categories, selectedCategory]);

  const selectedCategoryData = categories.find(
    (category) => category._id === selectedCategory,
  );
  const selectedCategoryColor = selectedCategoryData
    ? normalizeColor(selectedCategoryData.color)
    : "#3b82f6";

  const categoryOptions = [
    ...categories
      .filter((category) => category.name === "All" || category.name === "None")
      .map((category) => ({
        ...category,
        label: category.name === "None" ? "Uncategorized" : category.name,
      })),
    ...categories
      .filter((category) => category.name !== "All" && category.name !== "None")
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((category) => ({ ...category, label: category.name })),
  ];
  const defaultCategoryOptions = categoryOptions.filter(
    (category) => category.name === "All" || category.name === "None",
  );
  const customCategoryOptions = categoryOptions.filter(
    (category) => category.name !== "All" && category.name !== "None",
  );

  const productFilters = useMemo<ProductGridFilters>(
    () => ({
      search,
      setSearch,
      sortBy,
      setSortBy,
      stockTab,
      setStockTab,
      selectedCategory,
      setSelectedCategory,
    }),
    [search, sortBy, stockTab, selectedCategory],
  );

  /* ------------------------------------------------------------------ */
  /*  Header view switch and sticky category filters                    */
  /* ------------------------------------------------------------------ */

  const viewTabButton = (
    view: "products" | "analytics",
    label: string,
    Icon: typeof Package,
  ) => {
    const selected = activeView === view;
    return (
      <button
        id={`inventory-${view}-tab`}
        type="button"
        role="tab"
        aria-selected={selected}
        aria-controls={`inventory-${view}-panel`}
        aria-label={label}
        title={label}
        onClick={() => setActiveView(view)}
        className={`flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors sm:px-4 ${
          selected
            ? "bg-background text-foreground shadow-sm dark:bg-white/15 dark:text-[#e8ecf4] dark:shadow-none"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Icon className="h-4 w-4" />
        <span className="hidden md:block">{label}</span>
      </button>
    );
  };

  const renderCategoryChips = (options: typeof categoryOptions) =>
    options.map((category) => {
      const selected = selectedCategory === category._id;
      return (
        <button
          key={category._id ?? category.name}
          type="button"
          onClick={() => setSelectedCategory(category._id)}
          aria-pressed={selected}
          className={`shrink-0 cursor-pointer rounded-full border bg-white px-1.5 py-1 text-[10px] transition-colors hover:bg-[#f8f9fa] dark:bg-white/5 dark:hover:bg-white/10 sm:px-3.5 sm:text-[11px] ${
            selected
              ? "text-[var(--category-ink)] dark:text-[var(--category-ink-dark)]"
              : "border-[#dadce0] text-[#3c4043] dark:border-white/15 dark:text-[#e8ecf4]"
          }`}
          style={
            selected
              ? ({
                  "--category-ink": `color-mix(in oklab, ${selectedCategoryColor}, black 45%)`,
                  "--category-ink-dark": `color-mix(in oklab, ${selectedCategoryColor}, white 45%)`,
                  borderColor: selectedCategoryColor,
                  backgroundColor: `${selectedCategoryColor}20`,
                } as React.CSSProperties)
              : undefined
          }
        >
          {category.label}
        </button>
      );
    });

  const stickyActions = (
    <div ref={stickyActionsRef} className="flex shrink-0 items-center gap-1.5">
      <DateRangeFilter
        value={dateRange}
        onChange={setDateRange}
        storageKey="rebuzz-inventory-date-filter"
      />
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        aria-label="Add Stock"
        title="Add Stock"
        className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#c3ccdc] dark:hover:bg-white/[0.08] dark:hover:text-white"
      >
        <Box size={14} />
        <span className="hidden sm:inline">Add Stock</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <PageHeader
        title="Inventory Management"
        subtitle="Monitor stock levels and manage supply intake."
        actions={
          <div
            role="tablist"
            aria-label="Inventory views"
            className="flex items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted/50 p-1 dark:bg-white/10 sm:w-auto sm:rounded-xl"
          >
            {viewTabButton("products", "Products", Package)}
            {viewTabButton("analytics", "Analytics", ChartPie)}
          </div>
        }
      />

      {/* Modal renders immediately (non-suspense) so it can open on demand. */}
      <ProductStockEditModalWrapper
        open={modalOpen}
        onOpenChange={setModalOpen}
      />

      {/* Sticky toolbar: date and stock actions, plus category filters for the
          product view. The analytics view keeps this as a compact action row. */}
      <div className="sticky top-0 z-30 -mx-6 flex justify-end bg-transparent px-6 py-1.5 md:-mx-10 md:px-10">
        <div
          className="relative max-w-full overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-[0_6px_10px_-14px_rgba(15,23,42,0.45)] transition-[width] duration-300 ease-in-out motion-reduce:transition-none dark:border-white/10 dark:bg-[#161d2e]/95"
          style={{
            width:
              activeView === "analytics" && stickyActionsWidth > 0
                ? `${stickyActionsWidth}px`
                : "100%",
          }}
        >
          {/* <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500" /> */}

          <div className="px-3 py-2">
            {activeView === "products" && (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  {/* Category view controls */}
                  <div className="flex shrink-0 items-center gap-1">
                    {isCategoriesLoading ? (
                      <>
                        <div className="h-7 w-7 animate-pulse rounded-full bg-gray-200 dark:bg-white/[0.08]" />
                        <div className="h-7 w-7 animate-pulse rounded-full bg-gray-200 dark:bg-white/[0.08]" />
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setCategoryView("scroll")}
                          title="Horizontal scroll"
                          aria-label="Show categories in horizontal scroll"
                          aria-pressed={categoryView === "scroll"}
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            categoryView === "scroll"
                              ? "border-[#244074] bg-[#244074] text-white dark:border-blue-400/40 dark:bg-[#5386E4]"
                              : "border-[#dadce0] bg-white text-[#80868b] hover:bg-gray-50 dark:border-white/15 dark:bg-[#1b2436] dark:text-gray-400 dark:hover:bg-white/5"
                          }`}
                        >
                          <List size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setCategoryView("grid")}
                          title="Grid view"
                          aria-label="Show categories in grid"
                          aria-pressed={categoryView === "grid"}
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            categoryView === "grid"
                              ? "border-[#244074] bg-[#244074] text-white dark:border-blue-400/40 dark:bg-[#5386E4]"
                              : "border-[#dadce0] bg-white text-[#80868b] hover:bg-gray-50 dark:border-white/15 dark:bg-[#1b2436] dark:text-gray-400 dark:hover:bg-white/5"
                          }`}
                        >
                          <LayoutGrid size={14} />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="mx-1 h-6 w-px shrink-0 bg-[#dadce0] dark:bg-white/15" />

                  {/* Default category filters */}
                  <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scrollbar-none">
                    {isCategoriesLoading ? (
                      <CategoryToolbarSkeleton />
                    ) : (
                      renderCategoryChips(defaultCategoryOptions)
                    )}
                  </div>

                  {/* Date and stock actions */}
                  {stickyActions}
                </div>

                {/* Custom category filters */}
                {(isCategoriesLoading || customCategoryOptions.length > 0) && (
                  <div className="mt-1.5 border-t border-slate-100 pt-1.5 dark:border-white/[0.07]">
                    {isCategoriesLoading ? (
                      <CategoryToolbarSkeleton custom />
                    ) : (
                      <div
                        className={
                          categoryView === "scroll"
                            ? "flex w-max items-center gap-2"
                            : "flex flex-wrap items-center gap-2"
                        }
                      >
                        {renderCategoryChips(customCategoryOptions)}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {activeView === "analytics" && (
              <div className="flex justify-end">{stickyActions}</div>
            )}
          </div>
        </div>
      </div>

      <div
        id="inventory-products-panel"
        role="tabpanel"
        aria-labelledby="inventory-products-tab"
        className="space-y-6"
        hidden={activeView !== "products"}
      >
        <ChartErrorBoundary>
          <Suspense fallback={<ProductCardGridSkeleton />}>
            <ProductCardGridWrapper
              startDate={dateRange.startDate}
              endDate={dateRange.endDate}
              filters={productFilters}
            />
          </Suspense>
        </ChartErrorBoundary>
      </div>

      {activeView === "analytics" && (
        <div
          id="inventory-analytics-panel"
          role="tabpanel"
          aria-labelledby="inventory-analytics-tab"
          className="space-y-6"
        >
          {/* Inventory valuation — manages its own loading/empty state. */}
          <InventoryValueSummaryWrapper
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
          />

          <ChartErrorBoundary>
            <Suspense fallback={<InventoryAlertsSkeleton />}>
              <InventoryAlertsWrapper />
            </Suspense>
          </ChartErrorBoundary>

          <ChartErrorBoundary>
            <Suspense fallback={<FastSlowMovingItemsSkeleton />}>
              <FastSlowMovingItemsWrapper />
            </Suspense>
          </ChartErrorBoundary>

          <ChartErrorBoundary>
            <Suspense fallback={<StockMovementChartSkeleton />}>
              <StockMovementChartWrapper />
            </Suspense>
          </ChartErrorBoundary>

          <ChartErrorBoundary>
            <Suspense fallback={<PredictiveRestockingSkeleton />}>
              <PredictiveRestockingSuggestionsWrapper />
            </Suspense>
          </ChartErrorBoundary>

          <ChartErrorBoundary>
            <Suspense fallback={<InventoryMovementAnalysisSkeleton />}>
              <InventoryMovementAnalysisWrapper />
            </Suspense>
          </ChartErrorBoundary>
        </div>
      )}
    </div>
  );
}
