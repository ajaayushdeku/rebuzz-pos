"use client";

import { useMemo, useState } from "react";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol, formatNumber } from "@/utils/helper";
import {
  Search,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Percent,
  Package,
  Edit3,
  Trash2,
  ChevronRight,
  ChevronLeft,
  CornerDownRight,
  BadgePercent,
  Layers,
} from "lucide-react";
import { Product } from "@/lib/types/product";
import { initials } from "@/lib/utils";
import ProductDetailModal from "./ProductDetailModal";
import ProductFormModal from "./ProductFormModal";
import DeleteProductModal from "./DeleteProductModal";
import LoadingState from "@/components/ui/LoadingState";
import PhotoViewer from "@/components/ui/PhotoViewer";
import ColumnPicker, {
  readStoredColumns,
  storeColumns,
  type TableColumn,
} from "@/components/ui/ColumnPicker";
import { useDeleteProduct } from "@/hooks/useProducts";
import toast from "react-hot-toast";
import { useCategories } from "@/hooks/useCategories";
import { normalizeColor } from "@/services/category.client";
import { useDiscounts } from "@/hooks/useDiscounts";
import { Discount } from "@/services/apiDiscounts.client";

const getTotalDiscountPercent = (
  sellingPrice: number,
  discounts: Discount[],
) => {
  if (sellingPrice <= 0) return 0;

  const finalPrice = discounts
    .filter((discount) => discount.isEnabled)
    .reduce((currentPrice, discount) => {
      const discountedPrice =
        discount.type === "percentage"
          ? currentPrice - (currentPrice * discount.rate) / 100
          : currentPrice - discount.rate;

      return Math.max(0, discountedPrice);
    }, sellingPrice);

  return ((sellingPrice - finalPrice) / sellingPrice) * 100;
};

type SortConfig = { key: string; direction: "asc" | "desc" } | null;

const PRODUCT_COLUMNS: TableColumn[] = [
  { key: "profile", label: "Profile" },
  { key: "name", label: "Product" },
  { key: "description", label: "Description" },
  { key: "price", label: "Price" },
  { key: "orderingPrice", label: "Ordering Price" },
  { key: "orderingApp", label: "Ordering App" },
  { key: "category", label: "Category" },
  { key: "tax", label: "Tax" },
  { key: "addon", label: "Addons" },
  { key: "stock", label: "Stock" },
  { key: "lowstock", label: "Low Stock Limit" },
  { key: "actions", label: "Actions", locked: true },
];

/**
 * Each column's width. Declared rather than measured: with auto layout the
 * columns were sized from whatever rows were on screen — expanding a product's
 * variants alone re-sized them. Description is left out on purpose: it takes
 * the remaining space.
 */
const COLUMN_WIDTHS: Record<string, string> = {
  profile: "w-25",
  name: "w-65",
  price: "w-42",
  orderingPrice: "w-42",
  orderingApp: "w-36",
  category: "w-42",
  tax: "w-40",
  addon: "w-36",
  stock: "w-40",
  lowstock: "w-36",
  actions: "w-25",
};

const COLUMNS_STORAGE_KEY = "rebuzz-product-table-columns";
const MIN_COLUMNS = 3;

function ProductThumb({
  name,
  src,
  onOpen,
}: {
  name: string;
  src?: string | null;

  onOpen?: () => void;
}) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        onClick={onOpen}
        title={onOpen ? "View photo" : undefined}
        className={`h-9 w-9 shrink-0 rounded-md border border-gray-200 bg-gray-50 object-cover dark:border-white/10 dark:bg-white/5 ${
          onOpen ? "cursor-pointer transition hover:brightness-90" : ""
        }`}
      />
    );
  }

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-gray-100 to-gray-200 text-[11px] font-bold text-gray-500 dark:from-white/15 dark:to-white/5 dark:text-[#c3ccdc]">
      {initials(name)}
    </span>
  );
}

export default function ProductTable({
  products,
  isLoading = false,
}: {
  products: Product[];
  isLoading?: boolean;
}) {
  const { currency } = useCurrency();
  const deleteMutation = useDeleteProduct();
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<SortConfig>(null);
  const [page, setPage] = useState(0);
  /** Product ids whose variant rows are showing. */
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  /** The photo being shown full-size, if any. */
  const [photoTarget, setPhotoTarget] = useState<{
    src: string | null;
    name: string;
  } | null>(null);
  const pageSize = 10;

  const fmt = (v: number) =>
    formatCurrencySymbol(v, currency.symbol, currency.locale);

  const handleRowClick = (product: Product) => {
    setDetailProduct(product);
    setDetailOpen(true);
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormModalOpen(true);
  };

  const handleDelete = (product: Product) => {
    setDeleteTarget(product);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Product "${deleteTarget.name}" deleted`);
        setDeleteTarget(null);
      },
    });
  };

  const toggleExpanded = (productId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  // ── Search & sort ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return products;

    // Match on variant option values too, so searching "cherry" finds the
    // parent that owns that variant rather than nothing.
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.variants ?? []).some((v) =>
          v.optionValues.join(" ").toLowerCase().includes(q),
        ),
    );
  }, [products, search]);

  // One row per product. Variants are nested under their parent rather than
  // living in a separate tab, so this is the only list the table pages over.
  const sortedProducts = useMemo(() => {
    if (!sortConfig) return filtered;
    return [...filtered].sort((a, b) => {
      const dir = sortConfig.direction === "asc" ? 1 : -1;
      if (sortConfig.key === "price") return dir * (a.price - b.price);
      const cmp = String(a.name).localeCompare(String(b.name), undefined, {
        numeric: true,
      });
      return dir * cmp;
    });
  }, [filtered, sortConfig]);

  const rowCount = sortedProducts.length;
  const totalPages = Math.max(1, Math.ceil(rowCount / pageSize));
  // Clamp rather than reset: a search can leave `page` past the end, which
  // would render an empty table with no way back.
  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * pageSize;
  const pagedProducts = sortedProducts.slice(start, start + pageSize);

  const totalVariants = useMemo(
    () => sortedProducts.reduce((n, p) => n + (p.variants?.length ?? 0), 0),
    [sortedProducts],
  );

  const toggleSort = (key: string) => {
    setSortConfig((prev) =>
      prev?.key === key && prev.direction === "asc"
        ? { key, direction: "desc" }
        : { key, direction: "asc" },
    );
  };

  const SortIcon = ({ colKey }: { colKey: string }) =>
    sortConfig?.key === colKey ? (
      sortConfig.direction === "asc" ? (
        <ChevronUp className="h-3 w-3" />
      ) : (
        <ChevronDown className="h-3 w-3" />
      )
    ) : (
      <ArrowUpDown className="h-3 w-3 opacity-30" />
    );

  /** A parent with variants carries price on the variants, so show the span. */
  const priceLabel = (product: Product) => {
    const variants = product.variants ?? [];
    if (variants.length === 0) return fmt(product.price);

    const prices = variants.map((v) => v.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
  };

  const orderingPriceLabel = (product: Product) => {
    const variants = product.variants ?? [];

    if (variants.length === 0) {
      return fmt(product.orderingPrice ?? 0);
    }

    const prices = variants.map((v) => v.orderingPrice ?? v.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);

    return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
  };

  /** Likewise stock: the base row reads 0, the variants hold the real counts. */
  // Initialiser, not an effect: reading storage in an effect renders one frame
  // with the wrong columns, and this repo's lint rules forbid it besides.
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() =>
    readStoredColumns(COLUMNS_STORAGE_KEY, PRODUCT_COLUMNS, MIN_COLUMNS),
  );

  const shownColumns = new Set(visibleColumns);
  const showColumn = (key: string) =>
    shownColumns.has(key) ||
    PRODUCT_COLUMNS.some((c) => c.key === key && c.locked);

  // The loading and empty rows span the whole table, so this has to move with
  // whichever headers are actually rendered.
  const colCount = PRODUCT_COLUMNS.filter((c) => showColumn(c.key)).length;

  const handleColumnsChange = (next: string[]) => {
    setVisibleColumns(next);
    storeColumns(COLUMNS_STORAGE_KEY, next);
    // Sorting by a column you can no longer see leaves the rows in an order
    // with nothing on screen to explain it.
    setSortConfig((prev) => (prev && !next.includes(prev.key) ? null : prev));
  };

  const stockOf = (product: Product) => {
    const variants = product.variants ?? [];
    if (variants.length === 0) return product.inStock ?? 0;
    return variants.reduce((sum, v) => sum + (v.inStock ?? 0), 0);
  };

  const TaxBadge = ({ taxable }: { taxable: boolean }) =>
    taxable ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-400/15 dark:text-rose-200 dark:border-rose-400/45">
        <Percent className="h-3 w-3" />
        Taxable
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-50 text-gray-400 border border-gray-200 dark:bg-white/5 dark:text-[#9aa6bd] dark:border-white/15">
        Non-taxable
      </span>
    );

  const isEmpty = pagedProducts.length === 0;

  const { data: categories = [] } = useCategories();
  const { data: discounts = [] } = useDiscounts();

  return (
    <>
      {/* ── Search + column picker ───────────────────────── */}
      <div className="mb-4 mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#7b869b]"
          />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search products or variants..."
            className="w-full pl-9 pr-4 py-2.5 text-[13px] border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:placeholder:text-[#7b869b]"
          />
        </div>

        <ColumnPicker
          columns={PRODUCT_COLUMNS}
          visible={visibleColumns}
          onChange={handleColumnsChange}
          minVisible={MIN_COLUMNS}
          className="w-full sm:w-[150px]"
        />
      </div>

      {/* ── Table ────────────────────────────────────────── */}
      <div className="bg-white overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:bg-transparent">
        <table
          className="w-full table-fixed text-sm"
          // Scales with what is actually shown. A fixed floor sized for every
          // column left a horizontal scrollbar over empty space once a few
          // were hidden.
          style={{ minWidth: `${Math.max(940, colCount * 180)}px` }}
        >
          {/* Built from the visible columns, in the same order the header
              draws them, so hiding one drops its track with it. Description
              carries no width: it takes the slack. */}
          <colgroup>
            {PRODUCT_COLUMNS.filter((column) => showColumn(column.key)).map(
              (column) => (
                <col key={column.key} className={COLUMN_WIDTHS[column.key]} />
              ),
            )}
          </colgroup>
          <thead>
            <tr className="border-b text-[11px] tracking-wider border-[#e8eaed] dark:border-white/10 text-[#5f6368] dark:text-[#a9b4c7]">
              {/* <th className="text-left pb-3 pt-3 px-4 font-medium w-12">
                S.No
              </th> */}
              {/* No label: the column is one thumbnail wide, and "Image" over
                  it would be wider than the thing it names. */}
              {/* <th className="w-12 pb-3 pt-3 px-4 font-medium" /> */}
              {showColumn("profile") && (
                <th className=" text-left pb-3 pt-3 px-4 font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]">
                  Profile
                </th>
              )}
              {showColumn("name") && (
                <th
                  className="text-left pb-3 pt-3 px-4  font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]"
                  onClick={() => toggleSort("name")}
                >
                  <span className="flex items-center gap-1">
                    Product
                    {SortIcon({ colKey: "name" })}
                  </span>
                </th>
              )}
              {showColumn("description") && (
                <th className="text-left pb-3 pt-3 px-4 font-normal">
                  Description
                </th>
              )}
              {showColumn("price") && (
                <th
                  className="text-right pb-3 pt-3 px-4 font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]"
                  onClick={() => toggleSort("price")}
                >
                  <span className="flex items-center justify-end gap-1">
                    Price
                    {SortIcon({ colKey: "price" })}
                  </span>
                </th>
              )}

              {showColumn("orderingPrice") && (
                <th className="text-right pb-3 pt-3 px-4 font-normal">
                  Ordering Price
                </th>
              )}

              {showColumn("orderingApp") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">
                  Ordering App
                </th>
              )}

              {showColumn("category") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">
                  Category
                </th>
              )}

              {showColumn("tax") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">Tax</th>
              )}
              {showColumn("addon") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">
                  Addons
                </th>
              )}

              {showColumn("stock") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">
                  Stock
                </th>
              )}

              {showColumn("lowstock") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">
                  Low Stock Limit
                </th>
              )}
              <th className="text-right pb-3 pt-3 px-4 font-normal">Actions</th>
            </tr>
          </thead>
          <tbody>
            {/* Loading lives in the tbody so the header row and the toolbar
                above stay visible, matching the settings tables. */}
            {isLoading ? (
              <tr>
                <td colSpan={colCount}>
                  <LoadingState message="Loading products..." />
                </td>
              </tr>
            ) : isEmpty ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="text-center py-2 text-sm text-gray-400 dark:text-[#9aa6bd]"
                >
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3 dark:bg-white/10">
                      <Package
                        size={24}
                        className="text-gray-500 dark:text-[#9aa6bd]"
                      />
                    </div>
                    <p className="text-sm font-medium text-gray-500 dark:text-[#c3ccdc]">
                      No products found
                    </p>
                    <p className="text-xs text-gray-400 mt-1 dark:text-[#7b869b]">
                      Products you add will appear here.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              pagedProducts.map((product) => {
                const variants = product.variants ?? [];
                const variantCount = variants.length;
                const isExpanded = expandedIds.has(product.id);
                const addonCount = product.addons?.length ?? 0;

                const category = categories.find(
                  (c) => c._id === product?.categories,
                );

                const categoryColor = category
                  ? normalizeColor(category.color)
                  : null;

                const productDiscounts = discounts.filter((discount) =>
                  product?.discounts?.includes(discount._id),
                );

                const discountCount = productDiscounts.length;

                const variantDiscountPercents = variants.map((variant) =>
                  getTotalDiscountPercent(variant.price, productDiscounts),
                );

                const discountPercents =
                  variantCount > 0
                    ? variantDiscountPercents
                    : [
                        getTotalDiscountPercent(
                          product.price,
                          productDiscounts,
                        ),
                      ];

                const minDiscountPercent = Math.min(...discountPercents);
                const maxDiscountPercent = Math.max(...discountPercents);
                return [
                  // ── Parent row ──────────────────────────────────────────
                  <tr
                    key={product.id}
                    onClick={() => handleRowClick(product)}
                    className={`border-b border-gray-50 last:border-0 cursor-pointer transition-colors dark:border-white/5 ${
                      isExpanded
                        ? "bg-blue-50/40 dark:bg-blue-400/10"
                        : "hover:bg-gray-50 dark:hover:bg-white/5"
                    }`}
                  >
                    {/* <td className="py-3 px-4 text-gray-400 text-xs">
                      {start + idx + 1}
                    </td> */}
                    {/* The row opens the product's detail modal; the photo
                        opens the photo. Without stopping propagation the click
                        would do both. */}
                    {showColumn("profile") && (
                      <td
                        className="py-3 px-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ProductThumb
                          // Keyed by the row's product: without it, paging
                          // reuses the same component instance and a failed
                          // image would keep the next product's photo hidden.
                          key={product.id}
                          name={product.name}
                          src={product.image}
                          onOpen={() =>
                            setPhotoTarget({
                              src: product.image ?? null,
                              name: product.name,
                            })
                          }
                        />
                      </td>
                    )}
                    {showColumn("name") && (
                      <td className="py-3  px-4">
                        <span className="flex flex-col  items-left gap-2">
                          <span className="font-medium text-[13px]  text-[#3c4043] dark:text-[#e8ecf4]">
                            {product.name}
                          </span>
                          <span className="flex flex-row items-center justify-between gap-2">
                            <div className="flex flex-row items-center gap-2">
                              {variantCount > 0 && (
                                <span className="inline-flex flex-row items-center gap-1       s px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-purple-50 text-purple-600 border border-purple-200 dark:bg-purple-400/15 dark:text-purple-300 dark:border-purple-400/25">
                                  {variantCount} variant
                                  {variantCount > 1 ? "s" : ""}
                                  <Layers size={11} className="shrink-0" />
                                </span>
                              )}

                              {discountCount !== 0 && (
                                <span className="inline-flex flex-row items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:border-blue-400/25 dark:bg-blue-400/10 dark:text-blue-300">
                                  {discountCount} discount
                                  {discountCount > 1 ? "s" : ""} applied{" "}
                                  <BadgePercent
                                    size={11}
                                    className="shrink-0"
                                  />
                                </span>
                              )}
                            </div>

                            {/* Expander sits in the name cell rather than taking a
                              column of its own, so the header stays unchanged. */}
                            {variantCount > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpanded(product.id);
                                }}
                                aria-expanded={isExpanded}
                                aria-label={
                                  isExpanded
                                    ? `Hide variants of ${product.name}`
                                    : `Show variants of ${product.name}`
                                }
                                className="shrink-0 rounded-md p-0.5 text-gray-400 transition-colors hover:bg-blue-100 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-[#7b869b] dark:hover:bg-blue-400/20 dark:hover:text-[#a8c4ee]"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                              </button>
                            ) : (
                              // Keeps names aligned down the column whether or not
                              // a product has variants.
                              <span className="w-[1.125rem] shrink-0" />
                            )}
                          </span>
                        </span>
                      </td>
                    )}
                    {showColumn("description") && (
                      <td className="py-3 px-4">
                        <span className="text-[13px] truncate max-w-[200px] block text-[#3c4043] dark:text-[#e8ecf4]">
                          {product.description || "—"}
                        </span>
                      </td>
                    )}

                    {showColumn("price") && (
                      <td className="px-4 py-3 text-right text-[13px] font-medium tabular-nums text-[#3c4043] dark:text-[#e8ecf4]">
                        <div className="flex flex-col items-end gap-1">
                          <span>{priceLabel(product)}</span>

                          {maxDiscountPercent > 0 && (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              {minDiscountPercent.toFixed(2) ===
                              maxDiscountPercent.toFixed(2)
                                ? `${Number(maxDiscountPercent.toFixed(2))}% OFF`
                                : `${Number(minDiscountPercent.toFixed(2))}% – ${Number(maxDiscountPercent.toFixed(2))}% OFF`}
                            </span>
                          )}
                        </div>
                      </td>
                    )}

                    {showColumn("orderingPrice") && (
                      <td className="px-4 py-3 text-right text-[13px] font-medium tabular-nums text-[#3c4043] dark:text-[#e8ecf4]">
                        {product.showInOrdering ? (
                          orderingPriceLabel(product)
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                            —
                          </span>
                        )}
                      </td>
                    )}

                    {showColumn("orderingApp") && (
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            product.showInOrdering
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-gray-400 dark:text-[#7b869b]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              product.showInOrdering
                                ? "bg-emerald-500"
                                : "bg-gray-400 dark:bg-[#7b869b]"
                            }`}
                          />
                          {product.showInOrdering ? "On" : "Off"}
                        </span>
                      </td>
                    )}

                    {showColumn("category") && (
                      <td className="px-4 py-3 text-center">
                        {category?.name ? (
                          <span className="inline-flex max-w-full items-center justify-center gap-2 text-[13px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10 dark:ring-white/20"
                              style={{
                                backgroundColor: categoryColor ?? "#e2e8f0",
                              }}
                            />
                            <span className="truncate">{category.name}</span>
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-gray-400 dark:text-[#7b869b]">
                            Uncategorized
                          </span>
                        )}
                      </td>
                    )}

                    {showColumn("tax") && (
                      <td className="py-3 px-4 text-center">
                        <TaxBadge taxable={product.isTaxable} />
                      </td>
                    )}

                    {showColumn("addon") && (
                      <td className="px-4 py-3 text-center">
                        {addonCount > 0 ? (
                          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-400/10 dark:text-indigo-300">
                            {addonCount} {addonCount === 1 ? "Addon" : "Addons"}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                            No Addons
                          </span>
                        )}
                      </td>
                    )}

                    {showColumn("stock") && (
                      <td className="py-3 px-4 text-center">
                        {!product.usesStocks ? (
                          <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                            Not tracked
                          </span>
                        ) : (
                          <div className="flex  flex-col items-center justify-center gap-1.5">
                            <div className="flex flex-row items-center gap-1.5">
                              {" "}
                              <Package className="h-3.5 w-3.5 text-blue-500 dark:text-[#7ba2e3]" />
                              <span className="text-[13px] font-medium tabular-nums  tracking-wide text-[#3c4043] dark:text-[#e8ecf4]">
                                {formatNumber(stockOf(product))}
                              </span>
                            </div>
                            {/* {product.lowStock !== undefined &&
                              product.lowStock > 0 &&
                              variantCount === 0 && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600 font-semibold border border-amber-200 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25">
                                  Low: {product.lowStock}
                                </span>
                              )} */}
                          </div>
                        )}
                      </td>
                    )}

                    {showColumn("lowstock") && (
                      <td className="px-4 py-3 text-center">
                        {!product.usesStocks ? (
                          <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                            Not tracked
                          </span>
                        ) : product.lowStock !== undefined &&
                          product.lowStock > 0 &&
                          variantCount === 0 ? (
                          <span className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                            <Package className="h-3.5 w-3.5 shrink-0" />
                            {product.lowStock}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-300 dark:text-[#596579]">
                            —
                          </span>
                        )}
                      </td>
                    )}

                    <td className="py-3 px-4">
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleEdit(product)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors dark:text-[#7b869b] dark:hover:bg-blue-400/15 dark:hover:text-[#a8c4ee]"
                          title="Edit product"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(product)}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors dark:text-[#7b869b] dark:hover:bg-red-400/15 dark:hover:text-[#f87171]"
                          title="Delete product"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>,

                  // ── Variant rows, only while expanded ───────────────────
                  ...(isExpanded
                    ? variants.map((variant) => (
                        <tr
                          key={`${product.id}-${variant.id}`}
                          onClick={() => handleRowClick(product)}
                          className="cursor-pointer border-b border-gray-50 bg-gray-50/50 transition-colors last:border-0 hover:bg-gray-100/70 dark:border-white/5 dark:bg-white/5 dark:hover:bg-white/10"
                        >
                          {/* <td className="py-2.5 px-4" /> */}
                          {/* A variant has no picture of its own — it shares
                              the product's — so the column stays empty rather
                              than repeating the parent's thumbnail down the
                              group. */}
                          {showColumn("profile") && (
                            <td className="py-2.5 px-4" />
                          )}
                          {showColumn("name") && (
                            <td className="py-2.5 pr-4">
                              <span className="flex items-center gap-1.5 pl-6">
                                <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-gray-300 dark:text-[#6b7588]" />
                                <span className="text-xs font-medium capitalize  text-[#3c4043] dark:text-[#e8ecf4]">
                                  {variant.optionValues.length > 0
                                    ? variant.optionValues.join(" · ")
                                    : "Default"}
                                </span>
                              </span>
                            </td>
                          )}
                          {showColumn("description") && (
                            <td className="py-2.5 px-4">
                              <span className="block max-w-[200px] truncate text-xs  text-[#3c4043] dark:text-[#e8ecf4]">
                                Variant of {product.name}
                              </span>
                            </td>
                          )}
                          {showColumn("price") && (
                            <td className="py-2.5 px-4 text-right text-xs font-medium tabular-nums  text-[#3c4043] dark:text-[#e8ecf4]">
                              {fmt(variant.price)}
                            </td>
                          )}
                          {showColumn("category") && (
                            <td className="px-4 py-3 text-center">
                              {category?.name ? (
                                <span className="inline-flex max-w-full items-center justify-center gap-2 text-xs font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full ring-1 ring-inset ring-black/10 dark:ring-white/20"
                                    style={{
                                      backgroundColor:
                                        categoryColor ?? "#e2e8f0",
                                    }}
                                  />
                                  <span className="truncate">
                                    {category.name}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-gray-400 dark:text-[#7b869b]">
                                  Uncategorized
                                </span>
                              )}
                            </td>
                          )}
                          {showColumn("tax") && (
                            <td className="py-2.5 px-4 text-center">
                              {/* Tax status is inherited from the parent product */}
                              <TaxBadge taxable={product.isTaxable} />
                            </td>
                          )}
                          {showColumn("addon") && (
                            <td className="px-4 py-3 text-center">
                              {addonCount > 0 ? (
                                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-400/10 dark:text-indigo-300">
                                  {addonCount}{" "}
                                  {addonCount === 1 ? "Addon" : "Addons"}
                                </span>
                              ) : (
                                <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                                  No Addons
                                </span>
                              )}
                            </td>
                          )}
                          {showColumn("stock") && (
                            <td className="py-2.5 px-4 text-center">
                              {!product.usesStocks ? (
                                <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                                  Not tracked
                                </span>
                              ) : (
                                <div className="flex items-center justify-center gap-1.5">
                                  <Package className="h-3.5 w-3.5 text-blue-400 dark:text-[#7ba2e3]" />
                                  <span className="text-xs font-medium tabular-nums text-gray-600 dark:text-[#c3ccdc]">
                                    {formatNumber(Number(variant.inStock)) ?? 0}
                                  </span>
                                  {/* {variant.lowStock !== undefined &&
                                    variant.lowStock > 0 && (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600 font-semibold border border-amber-200 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25">
                                        Low: {variant.lowStock}
                                      </span>
                                    )} */}
                                </div>
                              )}
                            </td>
                          )}

                          {showColumn("lowstock") && (
                            <td className="px-4 py-2.5 text-center">
                              {!product.usesStocks ? (
                                <span className="text-xs text-gray-400 dark:text-[#7b869b]">
                                  Not tracked
                                </span>
                              ) : variant.lowStock !== undefined &&
                                variant.lowStock > 0 ? (
                                <span className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                                  <Package className="h-3.5 w-3.5 shrink-0" />
                                  {variant.lowStock}
                                </span>
                              ) : (
                                <span className="text-xs text-gray-300 dark:text-[#596579]">
                                  —
                                </span>
                              )}
                            </td>
                          )}

                          <td className="py-2.5 px-4">
                            <div
                              className="flex items-center justify-end gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* Variants are edited through their parent;
                                  deleting is intentionally absent so a whole
                                  product can't be removed from a variant row. */}
                              <button
                                onClick={() => handleEdit(product)}
                                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors dark:text-[#7b869b] dark:hover:bg-blue-400/15 dark:hover:text-[#a8c4ee]"
                                title={`Edit ${product.name}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    : []),
                ];
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ──────────────────────────────────── */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100 dark:border-white/10">
        <button
          onClick={() => setPage(Math.max(0, safePage - 1))}
          disabled={safePage === 0}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-medium transition-colors ${
            safePage === 0
              ? "text-gray-300 cursor-not-allowed dark:text-[#6b7588]"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-[#a9b4c7] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
          }`}
        >
          <ChevronLeft size={14} />
          Previous
        </button>

        <span className="text-[10px] sm:text-xs text-gray-400 font-medium tabular-nums dark:text-[#9aa6bd]">
          Page {safePage + 1} of {totalPages} · {rowCount} product
          {rowCount === 1 ? "" : "s"}
          {totalVariants > 0 && `, ${totalVariants} variants`}
        </span>

        <button
          onClick={() => setPage(Math.min(totalPages - 1, safePage + 1))}
          disabled={safePage >= totalPages - 1}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-medium transition-colors ${
            safePage >= totalPages - 1
              ? "text-gray-300 cursor-not-allowed dark:text-[#6b7588]"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-[#a9b4c7] dark:hover:bg-white/10 dark:hover:text-[#e8ecf4]"
          }`}
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>

      <ProductDetailModal
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setDetailProduct(null);
        }}
        product={detailProduct}
      />

      <ProductFormModal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingProduct(null);
        }}
        product={editingProduct}
      />

      <DeleteProductModal
        product={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        deleting={deleteMutation.isPending}
        onConfirm={confirmDelete}
      />

      <PhotoViewer
        open={!!photoTarget}
        src={photoTarget?.src ?? null}
        alt={photoTarget?.name ?? ""}
        onClose={() => setPhotoTarget(null)}
      />
    </>
  );
}
