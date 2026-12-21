"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  ChartPie,
  List,
  LayoutGrid,
  Package,
  PanelsTopLeft,
  Grid3X3,
} from "lucide-react";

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

  return {
    startDate: toStr(start),
    endDate: toStr(today),
  };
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

// const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function InventoryPage() {
  const [dateRange, setDateRange] = useState<DateRangeValue>(
    getDefaultDateRange(),
  );

  // TEMPORARY: Test loading.tsx
  // await delay(300000);

  const [modalOpen, setModalOpen] = useState(false);

  const [activeView, setActiveView] = useState<"products" | "analytics">(
    "products",
  );

  // Product display mode
  const [productView, setProductView] = useState<"grid" | "list">("grid");

  // Category display mode
  const [categoryView, setCategoryView] = useState<"scroll" | "grid">("scroll");

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<ProductGridSortKey>("default");
  const [stockTab, setStockTab] = useState<ProductGridStockTab>("all");

  const [selectedCategory, setSelectedCategory] = useState<
    string | undefined
  >();

  const stickyActionsRef = useRef<HTMLDivElement | null>(null);
  const [stickyActionsWidth, setStickyActionsWidth] = useState(0);

  const [showProductToolbar, setShowProductToolbar] = useState(
    activeView === "products",
  );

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

  useEffect(() => {
    if (activeView === "products") {
      setShowProductToolbar(true);
      return;
    }

    const timeout = setTimeout(() => {
      setShowProductToolbar(false);
    }, 300);

    return () => clearTimeout(timeout);
  }, [activeView]);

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
      .map((category) => ({
        ...category,
        label: category.name,
      })),
  ];

  const defaultCategoryOptions = categoryOptions.filter(
    (category) => category.name === "All",
    // Uncategorized intentionally hidden:
    // category.name === "All" || category.name === "None",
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
  /* Header view switch                                                  */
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

  /* ------------------------------------------------------------------ */
  /* Category chips                                                      */
  /* ------------------------------------------------------------------ */

  const renderCategoryChips = (options: typeof categoryOptions) =>
    options.map((category) => {
      const selected = selectedCategory === category._id;

      return (
        <button
          key={category._id ?? category.name}
          type="button"
          onClick={() => setSelectedCategory(category._id)}
          aria-pressed={selected}
          className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-medium transition-all duration-200 sm:px-3.5 sm:text-[11px] ${
            selected
              ? "text-[var(--category-ink)] dark:text-[var(--category-ink-dark)]"
              : "border-[#dadce0] bg-white text-[#3c4043] hover:bg-[#f8f9fa] dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:hover:bg-white/10"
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

  /* ------------------------------------------------------------------ */
  /* Sticky actions                                                      */
  /* ------------------------------------------------------------------ */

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

  /* ------------------------------------------------------------------ */
  /* Toggle button styles                                                */
  /* ------------------------------------------------------------------ */

  const toggleButtonClass = (selected: boolean) =>
    `inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
      selected
        ? "border-[#244074] bg-[#244074] text-white dark:border-blue-400/40 dark:bg-[#5386E4]"
        : "border-[#dadce0] bg-white text-[#80868b] hover:bg-gray-50 dark:border-white/15 dark:bg-[#1b2436] dark:text-gray-400 dark:hover:bg-white/5"
    }`;

  /* ------------------------------------------------------------------ */
  /* Product view segmented control                                      */
  /* ------------------------------------------------------------------ */

  const productViewButton = (
    view: "grid" | "list",
    label: string,
    Icon: typeof LayoutGrid,
  ) => {
    const selected = productView === view;

    return (
      <button
        type="button"
        onClick={() => setProductView(view)}
        aria-label={`Show products in ${view} view`}
        aria-pressed={selected}
        title={`${label} view`}
        className={`relative inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244074]/30 focus-visible:ring-offset-1 ${
          selected
            ? "bg-[#244074] text-white shadow-sm dark:bg-[#5386E4] dark:text-white"
            : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-[#9aa6bd] dark:hover:bg-white/[0.07] dark:hover:text-white"
        }`}
      >
        <Icon size={14} strokeWidth={2.2} />
        <span>{label}</span>
      </button>
    );
  };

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

      <ProductStockEditModalWrapper
        open={modalOpen}
        onOpenChange={setModalOpen}
      />

      {/* Sticky toolbar */}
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
          <div className="px-3 py-2">
            {/* Products toolbar */}
            <div
              className={`grid transition-[grid-template-rows,opacity,transform] duration-300 ease-in-out motion-reduce:transition-none ${
                activeView === "products" && showProductToolbar
                  ? "grid-rows-[1fr] translate-y-0 opacity-100"
                  : "grid-rows-[0fr] -translate-y-1 opacity-0"
              }`}
              aria-hidden={activeView !== "products"}
            >
              <div className="min-h-0 overflow-hidden">
                {showProductToolbar && (
                  <div className="space-y-2">
                    {/* Row 1: Product view + date + stock */}
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      {/* Product view control */}
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 dark:border-white/10 dark:bg-white/[0.05]">
                          {productViewButton("grid", "Grid", LayoutGrid)}
                          {productViewButton("list", "List", List)}
                        </div>

                        <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:inline dark:text-[#71809a]">
                          Product View
                        </span>
                      </div>

                      {stickyActions}
                    </div>

                    {/* Row 2: Category layout toggles + All + custom categories */}
                    <div className="flex min-w-0 items-center gap-1.5 border-t border-slate-100 pt-2 dark:border-white/[0.07]">
                      {/* Category layout controls */}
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
                              title="Horizontal category layout"
                              aria-label="Show categories in horizontal scroll"
                              aria-pressed={categoryView === "scroll"}
                              className={toggleButtonClass(
                                categoryView === "scroll",
                              )}
                            >
                              <PanelsTopLeft size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => setCategoryView("grid")}
                              title="Category grid layout"
                              aria-label="Show categories in grid"
                              aria-pressed={categoryView === "grid"}
                              className={toggleButtonClass(
                                categoryView === "grid",
                              )}
                            >
                              <Grid3X3 size={14} />
                            </button>
                          </>
                        )}
                      </div>

                      <div className="mx-1 h-6 w-px shrink-0 bg-[#dadce0] dark:bg-white/15" />

                      {/* All + custom categories in one horizontal row */}
                      <div
                        className={`flex min-w-0 flex-1 items-center gap-2 scrollbar-none scrollbar-hide ${
                          categoryView === "scroll"
                            ? "overflow-x-auto"
                            : "flex-wrap"
                        }`}
                      >
                        {isCategoriesLoading ? (
                          <CategoryToolbarSkeleton />
                        ) : (
                          <>
                            {renderCategoryChips(defaultCategoryOptions)}
                            {renderCategoryChips(customCategoryOptions)}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Uncategorized intentionally hidden.
                    To restore it, add category.name === "None"
                    back to defaultCategoryOptions above. */}
                  </div>
                )}
              </div>
            </div>

            {/* Analytics toolbar */}
            {activeView === "analytics" && (
              <div className="flex justify-end">{stickyActions}</div>
            )}
          </div>
        </div>
      </div>

      {/* Products panel */}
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
              view={productView}
            />
          </Suspense>
        </ChartErrorBoundary>
      </div>

      {/* Analytics panel */}
      {activeView === "analytics" && (
        <div
          id="inventory-analytics-panel"
          role="tabpanel"
          aria-labelledby="inventory-analytics-tab"
          className="space-y-6"
        >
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
