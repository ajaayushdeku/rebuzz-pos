"use client";

import { useState, useEffect, useRef } from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  ImageIcon,
  Loader2,
  Package,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { Product } from "@/lib/types/product";
import { FREE_PRODUCT_LIMIT } from "@/lib/config/plans";
import ModalShell, {
  modalGhostButton,
  modalPrimaryButton,
} from "@/components/ui/ModalShell";
// import SelectMenu from "@/components/ui/SelectMenu";
import {
  VariantOptionsEditor,
  VariantRowsEditor,
  buildVariantRows,
  rowKey,
  usableOptions,
  type VariantOption,
  type VariantRow,
} from "@/components/product/ProductVariantsEditor";
import { useCreateProduct, useUpdateProduct } from "@/hooks/useProducts";
import { useCategories, useCreateCategory } from "@/hooks/useCategories";
import { useDiscounts } from "@/hooks/useDiscounts";
import { CreateDiscountDialog } from "@/components/invoice/CreateDiscount";
import toast from "react-hot-toast";
import { formatCurrencySymbolOnly } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";
import FilterSelect from "../ui/FilterSelect";
import { useAddons, useCreateAddon } from "@/hooks/useAddons";
import { CreateAddonPayload } from "@/lib/types/addons";
import {
  removeProductAddons,
  removeProductDiscounts,
} from "@/services/product/apiProduct.client";
import { useGenerateProductDescription } from "@/hooks/useGenerateProductDescription";

/**
 * Same colour code as the product detail modal: each data domain owns one hue,
 * used only on labels, icons and rails — never as a fill.
 */
const DOMAIN = {
  price: {
    rail: "bg-emerald-500",
    label: "text-emerald-700 dark:text-emerald-300",
  },
  cost: { rail: "bg-amber-500", label: "text-amber-700 dark:text-amber-300" },
  stock: { rail: "bg-blue-500", label: "text-blue-700 dark:text-[#a8c4ee]" },
  discount: { rail: "bg-cyan-500", label: "text-cyan-700 dark:text-cyan-300" },
} as const;

type ProductFormData = {
  name: string;
  price: number | undefined;
  costPrice: number | undefined;
  description: string;
  isTaxable: boolean;
  usesStocks: boolean;
  inStock: number | undefined;
  lowStock: number | undefined;
  showInOrdering: boolean;
  orderingPrice: number | undefined;
  categoryId: string;
  addons: string[];
  discounts: string[];
};

export type ProductFormInitialValues = Partial<
  Pick<ProductFormData, "name" | "description" | "price">
>;

type FormErrors = Partial<Record<keyof ProductFormData, string>>;

/** "812 KB" / "1.4 MB" — shown next to the stated upload limit. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

const INITIAL_FORM: ProductFormData = {
  name: "",
  price: 0,
  costPrice: 0,
  description: "",
  isTaxable: false,
  usesStocks: false,
  inStock: 0,
  lowStock: 0,
  showInOrdering: false,
  orderingPrice: 0,
  categoryId: "",
  addons: [],
  discounts: [],
};

// ── Reusable toggle ──
function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 ${
        checked ? "bg-blue-600" : "bg-slate-200 dark:bg-white/10"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? "translate-x-[18px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

type Step = "details" | "options" | "variants";

const STEPS: { id: Step; label: string }[] = [
  { id: "details", label: "Product" },
  { id: "options", label: "Options" },
  { id: "variants", label: "Pricing" },
];

/**
 * Where you are in the variant flow. Steps already behind you are buttons —
 * going back a page should not mean hunting for the footer.
 */
function StepBar({
  step,
  onStep,
  canPrice,
}: {
  step: Step;
  onStep: (step: Step) => void;
  /** Pricing is only reachable once the options produce combinations. */
  canPrice: boolean;
}) {
  const current = STEPS.findIndex((s) => s.id === step);

  return (
    <nav aria-label="Product form steps" className="flex items-center gap-1">
      {STEPS.map((s, i) => {
        const isCurrent = i === current;
        // Options is always open — the bar is only rendered once variants are
        // on. Pricing waits until the options actually generate rows.
        const reachable =
          i < current ||
          s.id === "options" ||
          (s.id === "variants" && canPrice);

        return (
          <div key={s.id} className="flex items-center gap-1">
            {i > 0 && (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-[#6b7588]" />
            )}
            <button
              type="button"
              disabled={isCurrent || !reachable}
              onClick={() => onStep(s.id)}
              aria-current={isCurrent ? "step" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[12px] font-semibold transition ${
                isCurrent
                  ? "bg-blue-50/90 text-cyan-700 ring-1 ring-inset ring-blue-100 dark:bg-blue-400/10 dark:ring-blue-400/25 dark:text-cyan-300"
                  : reachable
                    ? "text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 dark:text-[#9aa6bd]"
                    : "text-slate-300 dark:text-[#6b7588]"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                  isCurrent
                    ? "bg-cyan-600 text-white"
                    : i < current
                      ? "bg-slate-800 text-white"
                      : "bg-slate-100 text-slate-400 dark:text-[#9aa6bd] dark:bg-white/10"
                }`}
              >
                {i < current ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {s.label}
            </button>
          </div>
        );
      })}
    </nav>
  );
}

/** Section heading — an eyebrow with an optional right-hand note. */
function Section({
  title,
  note,
  button,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  button?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5 justify-between w-full">
          <h3 className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-600 dark:text-[#9aa6bd]">
            {title}
          </h3>

          {button && <div className="flex items-center">{button}</div>}
        </div>

        {note && (
          <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-[#9aa6bd]">
            {note}
          </span>
        )}
      </div>

      {/* Section content */}
      {children}
    </section>
  );
}
/** Label + control + error, with an optional domain rail on the label. */
function Field({
  label,
  domain,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  domain?: keyof typeof DOMAIN;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5">
        {domain && (
          <span
            className={`h-3 w-[3px] rounded-full ${DOMAIN[domain].rail}`}
            aria-hidden="true"
          />
        )}
        <label
          className={`text-[11px] font-medium uppercase tracking-[0.06em] ${
            domain ? DOMAIN[domain].label : "text-gray-600  dark:text-[#9aa6bd]"
          }`}
        >
          {label}
          {required && (
            <span className="text-rose-500 dark:text-[#f87171]"> *</span>
          )}
        </label>
      </div>
      {children}
      {error ? (
        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-slate-400 dark:text-[#9aa6bd]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const inputBase =
  "w-full h-10 rounded-lg border px-3 text-[13px] text-slate-800 placeholder:text-slate-300 dark:bg-white/5 focus:outline-none focus:ring-2 focus:border-transparent transition dark:placeholder:text-[#7b869b] dark:text-[#e8ecf4]";
const inputClass = `${inputBase} appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none  border-slate-300 focus:ring-blue-500 dark:border-white/15`;
const inputErrorClass = `${inputBase} border-rose-300 focus:ring-rose-400 dark:border-rose-400/40`;

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
  initialName?: string;
  initialValues?: ProductFormInitialValues;
  onSuccess?: (product: Product) => void;
  limitReached?: boolean;
}
const normalizeProductName = (name: string) => name.trim().replace(/\s+/g, " ");

export default function ProductFormModal({
  open,
  onClose,
  product,
  initialName,
  initialValues,
  onSuccess,
  limitReached = false,
}: ProductFormModalProps) {
  const { currency } = useCurrency();

  const isEditMode = !!product;
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const { data: categories = [] } = useCategories();
  const createCategoryMutation = useCreateCategory();
  const { data: discounts = [] } = useDiscounts();
  const generateDescription = useGenerateProductDescription();

  const [form, setForm] = useState<ProductFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState("#60a5fa");

  // ── Variants ──
  const [hasVariants, setHasVariants] = useState(false);
  const [options, setOptions] = useState<VariantOption[]>([]);
  const [variantRows, setVariantRows] = useState<VariantRow[]>([]);
  const [variantErrors, setVariantErrors] = useState<Record<string, string>>(
    {},
  );
  const [step, setStep] = useState<Step>("details");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const { data: addons = [] } = useAddons();
  const createAddonMutation = useCreateAddon();

  const [showNewAddon, setShowNewAddon] = useState(false);
  const [newAddon, setNewAddon] = useState<CreateAddonPayload>({
    name: "",
    price: 0,
    description: "",
    maxAvailable: 0,
  });
  const [isRemovingAddons, setIsRemovingAddons] = useState(false);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 1 * 1024 * 1024) {
      toast.error("Image must be under 1MB");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(product?.image ?? null);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  // Populate form when editing
  useEffect(() => {
    if (product && open) {
      setForm({
        name: product.name,
        price: product.price,
        costPrice: product.costPrice ?? 0,
        description: product.description ?? "",
        isTaxable: product.isTaxable,
        usesStocks: product.usesStocks,
        inStock: product.inStock ?? 0,
        lowStock: product.lowStock ?? 0,
        showInOrdering: product.showInOrdering ?? true,
        orderingPrice: product.orderingPrice ?? product.price ?? 0,
        categoryId: product.categories ?? "",
        addons: product.addons ?? [],
        discounts: product.discounts ?? [],
      });
      setErrors({});
      setSubmitError(null);
      setImageFile(null);
      setImagePreview(product.image ?? null);

      // Rebuild the editor from the option groups and their saved rows.
      const loadedOptions: VariantOption[] = (product.options ?? []).map(
        (o) => ({ id: o.id, title: o.title, values: o.values ?? [] }),
      );
      const loadedRows: VariantRow[] = (product.variants ?? []).map((v) => ({
        key: rowKey(v.optionValues),
        id: v.id,
        optionValues: v.optionValues,
        isAvailable: v.isAvailable ?? true,
        costPrice: v.costPrice ?? 0,
        price: v.price ?? 0,
        orderingPrice: v.orderingPrice ?? v.price ?? 0,
        inStock: v.inStock ?? 0,
        lowStock: v.lowStock ?? 0,
      }));
      setHasVariants(loadedRows.length > 0);
      setOptions(loadedOptions);
      setVariantRows(
        loadedOptions.length > 0
          ? buildVariantRows(loadedOptions, loadedRows)
          : loadedRows,
      );
      setVariantErrors({});
      setStep("details");
    } else if (!product && open) {
      setForm({
        ...INITIAL_FORM,
        ...initialValues,
        name: initialValues?.name ?? initialName ?? "",
      });
      setErrors({});
      setSubmitError(null);
      setImageFile(null);
      setImagePreview(null);
      setHasVariants(false);
      setOptions([]);
      setVariantRows([]);
      setVariantErrors({});
      setStep("details");
    }
  }, [product, open, initialName, initialValues]);

  const set = <K extends keyof ProductFormData>(
    key: K,
    value: ProductFormData[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setErrors({});
    setSubmitError(null);
    setShowNewCategory(false);
    setNewCategoryName("");
    setNewCategoryColor("#60a5fa");
    setImageFile(null);
    setImagePreview(null);
    setHasVariants(false);
    setOptions([]);
    setVariantRows([]);
    setVariantErrors({});
    setStep("details");
    setShowNewAddon(false);
    setNewAddon({
      name: "",
      price: 0,
      description: "",
    });
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  // ── Validation ──
  /**
   * Returns the page the first problem is on, so a failed save can take the
   * user to it — an error on a page they cannot see is a dead end.
   */
  const validate = (): { ok: boolean; step?: Step } => {
    const e: FormErrors = {};
    if (!normalizeProductName(form.name)) {
      e.name = "Product name is required.";
    }
    if ((form.price ?? 0) < 0) e.price = "Price cannot be negative.";
    if ((form.costPrice ?? 0) < 0)
      e.costPrice = "Cost price cannot be negative.";
    // Stock lives on the variants when there are any, so the parent's own
    // stock fields aren't in play.
    if (form.usesStocks && !hasVariants) {
      if ((form.inStock ?? 0) < 0) e.inStock = "In stock cannot be negative.";
      if ((form.lowStock ?? 0) < 0)
        e.lowStock = "Low stock cannot be negative.";
      if ((form.lowStock ?? 0) > (form.inStock ?? 0))
        e.lowStock = "Low stock cannot exceed in stock.";
    }

    const ve: Record<string, string> = {};
    if (hasVariants) {
      const named = options.filter((o) => o.title.trim() && o.values.length);
      if (named.length === 0) {
        e.name = e.name ?? undefined;
        toast.error("Give each option a name and at least one value");
        setErrors(e);
        setVariantErrors({});
        return { ok: false, step: "options" };
      }

      for (const row of variantRows) {
        if (
          (row.price ?? 0) < 0 ||
          (row.costPrice ?? 0) < 0 ||
          (row.orderingPrice ?? 0) < 0
        ) {
          ve[row.key] = "Price, cost and ordering price cannot be negative.";
        } else if (form.usesStocks) {
          // Stock is only in play while the product tracks it.
          if ((row.inStock ?? 0) < 0 || (row.lowStock ?? 0) < 0) {
            ve[row.key] = "Stock values cannot be negative.";
          } else if ((row.lowStock ?? 0) > (row.inStock ?? 0)) {
            ve[row.key] = "Low stock cannot exceed in stock.";
          }
        }
      }
    }

    setErrors(e);
    setVariantErrors(ve);

    if (Object.keys(e).length > 0) return { ok: false, step: "details" };
    if (Object.keys(ve).length > 0) return { ok: false, step: "variants" };
    return { ok: true };
  };

  const handleGenerateDescription = async () => {
    const productName = normalizeProductName(form.name);

    if (!productName) {
      toast.error("Enter a product name first.");
      return;
    }

    const selectedCategory = categories.find(
      (category) => category._id === form.categoryId,
    );

    if (!selectedCategory) {
      toast.error("Select a category first.");
      return;
    }

    try {
      const result = await generateDescription.mutateAsync({
        productName,
        category: selectedCategory.name,
      });

      set("description", result.description);

      toast.success("Product description generated!");
    } catch (error) {
      console.error("[Product Description] Generation failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to generate product description.",
      );
    }
  };

  const handleSave = async () => {
    setSubmitError(null);
    const check = validate();
    if (!check.ok) {
      if (check.step) setStep(check.step);
      return;
    }

    const productName = normalizeProductName(form.name);

    // If user is creating a new category inline, create it first
    let categoryId = form.categoryId;
    if (showNewCategory && newCategoryName.trim()) {
      try {
        const newCat = await createCategoryMutation.mutateAsync({
          name: newCategoryName.trim(),
          color: newCategoryColor.replace("#", ""),
        });
        categoryId = newCat._id;
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : "Failed to create category",
        );
        return;
      }
    }

    /**
     * Variants go over the wire as flat multipart keys, exactly as the API
     * expects them:
     *
     *   options[0][title]                  Size
     *   options[0][values][0]              small
     *   variantItems[0][optionValues][0]   small
     *   variantItems[0][optionValues][1]   cherry
     *   variantItems[0][price]             80
     *
     * Building the flat keys here rather than a nested object matters: the
     * request carries an image File, so it's FormData, and a nested object
     * appended to FormData stringifies to "[object Object]".
     */
    const variantFields: Record<string, string> = {};

    if (hasVariants) {
      options
        .filter((o) => o.title.trim() && o.values.length > 0)
        .forEach((option, i) => {
          variantFields[`options[${i}][title]`] = option.title.trim();
          option.values.forEach((value, j) => {
            variantFields[`options[${i}][values][${j}]`] = value;
          });
        });

      variantRows.forEach((row, i) => {
        row.optionValues.forEach((value, j) => {
          variantFields[`variantItems[${i}][optionValues][${j}]`] = value;
        });
        variantFields[`variantItems[${i}][isAvailable]`] = String(
          row.isAvailable,
        );
        variantFields[`variantItems[${i}][price]`] = String(row.price);
        variantFields[`variantItems[${i}][orderingPrice]`] = String(
          row.orderingPrice ?? row.price,
        );
        variantFields[`variantItems[${i}][costPrice]`] = String(row.costPrice);

        // Stock only while the product tracks it.
        if (form.usesStocks) {
          variantFields[`variantItems[${i}][inStock]`] = String(row.inStock);
          variantFields[`variantItems[${i}][lowStock]`] = String(row.lowStock);
        }
      });
    }

    // With variants, price, cost and stock live on the rows — the parent
    // reports zeros, which is what the API's own payload sends.
    const parentPrice = hasVariants ? 0 : form.price;
    const parentCostPrice = hasVariants ? 0 : form.costPrice;
    const parentInStock = hasVariants ? 0 : form.inStock;
    const parentLowStock = hasVariants ? 0 : form.lowStock;

    const selectedAddonIds = Array.isArray(form.addons)
      ? [
          ...new Set(
            form.addons.flatMap((id) =>
              id
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean),
            ),
          ),
        ]
      : [];

    try {
      if (isEditMode && product) {
        // Find addons that existed before editing but are no longer selected.
        const originalAddonIds = (product.addons ?? []).flatMap((id) =>
          String(id)
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        );

        const removedAddonIds = originalAddonIds.filter(
          (id) => !selectedAddonIds.includes(id),
        );

        const originalDiscountIds = (product.discounts ?? []).flatMap((id) =>
          String(id)
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        );

        const removedDiscountIds = originalDiscountIds.filter(
          (id) => !form.discounts.includes(id),
        );

        // First update the regular product fields and selected addons.
        await updateMutation.mutateAsync({
          productId: product.id,
          fields: {
            name: productName,
            price: parentPrice,
            costPrice: parentCostPrice,
            description: form.description,
            isTaxable: form.isTaxable,
            usesStocks: form.usesStocks,
            inStock: parentInStock,
            lowStock: parentLowStock,
            showInOrdering: form.showInOrdering,
            orderingPrice: hasVariants ? 0 : (form.orderingPrice ?? 0),
            soldBy: "each",
            categories: categoryId,
            image: imageFile,
            addons: selectedAddonIds,
            discounts: form.discounts,
            discountType: "applyEverytime",
            ...variantFields,
          },
        });

        if (removedDiscountIds.length > 0) {
          setIsRemovingAddons(true);

          try {
            await removeProductDiscounts(product.id, removedDiscountIds);
          } finally {
            setIsRemovingAddons(false);
          }
        }

        // Then remove addons that were explicitly deselected.
        if (removedAddonIds.length > 0) {
          setIsRemovingAddons(true);

          try {
            await removeProductAddons(product.id, removedAddonIds);
          } finally {
            setIsRemovingAddons(false);
          }
        }

        // Close only after both operations succeed.
        resetForm();
        onClose();
      } else {
        const payload: Record<string, unknown> = {
          name: productName,
          price: parentPrice,
          costPrice: parentCostPrice,
          description: form.description,
          isTaxable: form.isTaxable,
          usesStocks: form.usesStocks,
          showInOrdering: form.showInOrdering,
          orderingPrice: hasVariants ? 0 : (form.orderingPrice ?? 0),
          soldBy: "each",
          categories: categoryId,
          addons: selectedAddonIds,
          image: imageFile,
          discounts: form.discounts,
          discountType: "applyEverytime",
        };
        // The parent's own counters are sent as 0 alongside variants, matching
        // the API payload.
        if (form.usesStocks) {
          payload.inStock = parentInStock;
          payload.lowStock = parentLowStock;
        }
        Object.assign(payload, variantFields);

        await createMutation.mutateAsync(payload, {
          onSuccess: (result) => {
            toast.success(`Product "${result.name}" created`);
            onSuccess?.(result);
            resetForm();
            onClose();
          },
          // onError: (err) => {
          //   toast.error(`Create failed: ${err.message}`);
          // },
        });
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : isEditMode
            ? "Failed to update product"
            : "Failed to create product",
      );
    }
  };

  const isPending =
    createMutation.isPending || updateMutation.isPending || isRemovingAddons;

  const symbol = formatCurrencySymbolOnly(currency.symbol);

  // The chrome follows the page: the header says where you are, not what the
  // modal was opened for.
  const HEADINGS: Record<Step, { title: string; subtitle: string }> = {
    details: {
      title: isEditMode ? "Update product" : "Create product",
      subtitle: isEditMode
        ? "Change this product's details, pricing and stock."
        : "Add a product with its pricing, image and stock.",
    },
    options: {
      title: "Variant options",
      subtitle: "Name each option and list the values it can take.",
    },
    variants: {
      title: "Variant pricing",
      subtitle: "Set price, cost and stock for every combination.",
    },
  };
  const heading = HEADINGS[step];

  const namedOptions = usableOptions(options);
  /** Pricing has something to price only once the options generate rows. */
  const canPrice = namedOptions.length > 0 && variantRows.length > 0;
  const variantErrorCount = Object.keys(variantErrors).length;

  // Live margin — both figures are on screen, so show what they add up to.
  const margin = (form.price ?? 0) - (form.costPrice ?? 0);
  const marginPct =
    (form.costPrice ?? 0) > 0
      ? Math.round((margin / (form.costPrice ?? 0)) * 100)
      : null;

  /**
   * The Free plan is full.
   *
   * Shown in place of the form rather than as a banner above it: a form the
   * user can fill in and then not save is worse than no form at all. Every
   * hook above has already run, so this return is safe to take conditionally.
   */
  if (limitReached) {
    return (
      <ModalShell
        open={open}
        onClose={onClose}
        variant="drawer"
        title="Product limit reached"
        subtitle={`The Free plan includes ${FREE_PRODUCT_LIMIT} products.`}
        icon={Package}
        iconColor="text-blue-600 dark:text-[#7ba2e3]"
        iconBgColor="bg-blue-50 dark:bg-blue-400/10"
        maxWidth="max-w-lg"
        footer={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              // className="shrink-0 rounded-xl px-5 py-3 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:hover:bg-white/10 dark:text-[#a9b4c7]"
              className={modalGhostButton}
            >
              Close
            </button>
            <Link
              href="/subscriptions"
              onClick={onClose}
              className="w-full bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 text-[12px] sm:text-sm"
            >
              View plans
            </Link>
          </div>
        }
      >
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 dark:border-amber-400/25 dark:bg-amber-400/10">
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300"
          />
          <div className="space-y-1.5 text-[13px] leading-relaxed text-amber-900 dark:text-amber-200">
            <p>
              You have used all{" "}
              <span className="font-semibold">{FREE_PRODUCT_LIMIT}</span>{" "}
              products your Free plan allows, so a new one cannot be added.
            </p>
            <p className="text-amber-800/90 dark:text-amber-200/90">
              Upgrading lifts the limit. Nothing you already have is affected —
              your products, their variants and their stock stay exactly as they
              are, and you can keep editing them.
            </p>
          </div>
        </div>

        <p className="mt-3 text-[12px] leading-relaxed text-slate-500 dark:text-[#9aa6bd]">
          Variants do not count toward the limit — only base products do. If a
          new line is a size or a flavour of something you already sell, add it
          as a variant of that product instead.
        </p>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      variant="drawer"
      busy={isPending}
      title={heading.title}
      subtitle={heading.subtitle}
      icon={Package}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      maxWidth="max-w-5xl"
      bodyMaxHeight="max-h-[78vh]"
      bodyMinHeight="min-h-[78vh]"
      footer={
        <div className="space-y-3">
          {/* Server-side failure for the whole submit — sits by the Save
              button so the reason is where the retry is. Per-field validation
              still renders under its own control. */}
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 dark:border-rose-400/25 dark:bg-rose-400/10"
            >
              <AlertCircle
                size={14}
                className="mt-px shrink-0 text-rose-500 dark:text-[#f87171]"
              />
              <p className="text-[12px] font-medium text-rose-700 dark:text-rose-300">
                {submitError}
              </p>
            </div>
          )}

          {/* Saving belongs to the product page. The variant pages carry a
              Back / Done pair instead, so there is no way to save from a page
              whose own validation has not been seen. */}
          {step === "details" ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                disabled={isPending}
                // className={`${modalGhostButton} rounded-xl border border-gray-200 bg-white py-2.5 hover:bg-gray-50 dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10`}
                className={modalGhostButton}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isPending}
                className="w-full bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 text-[12px] sm:text-sm"
              >
                {isPending && <Loader2 size={13} className="animate-spin" />}
                {isPending
                  ? isEditMode
                    ? "Updating..."
                    : "Saving..."
                  : isEditMode
                    ? "Update product"
                    : "Save product"}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-slate-400 dark:text-[#9aa6bd]">
                {step === "options"
                  ? canPrice
                    ? `${variantRows.length} combination${
                        variantRows.length > 1 ? "s" : ""
                      } ready to price`
                    : "Name an option and add at least one value."
                  : "Nothing is saved until you save the product."}
              </p>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setStep(step === "variants" ? "options" : "details")
                  }
                  className={`${modalGhostButton} inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white py-2.5 hover:bg-gray-50 dark:border-white/15 dark:bg-white/5 dark:text-[#c3ccdc] dark:hover:bg-white/10`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStep(step === "options" ? "variants" : "details")
                  }
                  disabled={step === "options" && !canPrice}
                  className={`${modalPrimaryButton} flex-1 rounded-xl py-2.5 bg-blue-600 hover:bg-blue-700`}
                >
                  <Check className="h-3.5 w-3.5" />
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      }
    >
      {step !== "details" && (
        <div className="space-y-5">
          <div className="sticky -top-5 z-30 -mx-4 -mt-4 bg-white/95 px-4 py-3 backdrop-blur-md dark:bg-[#111827]/95">
            <StepBar step={step} onStep={setStep} canPrice={canPrice} />
          </div>

          {step === "options" ? (
            <VariantOptionsEditor
              options={options}
              rows={variantRows}
              onOptionsChange={setOptions}
              onRowsChange={setVariantRows}
            />
          ) : (
            <VariantRowsEditor
              options={options}
              rows={variantRows}
              currencySymbol={symbol}
              showStock={form.usesStocks}
              errors={variantErrors}
              onRowsChange={setVariantRows}
            />
          )}
        </div>
      )}

      <div className={`space-y-7 ${step === "details" ? "" : "hidden"}`}>
        {hasVariants && (
          <div className="sticky -top-5 z-30 -mt-4   bg-white/95 py-3 backdrop-blur-md dark:bg-[#111827]/95">
            <StepBar step={step} onStep={setStep} canPrice={canPrice} />
          </div>
        )}

        {/* ── Image ── */}
        <Section title="Image">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-white/15 dark:bg-white/5">
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreview}
                  alt="Product"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon
                  size={22}
                  className="text-slate-300 dark:text-[#6b7588]"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:hover:bg-white/5 dark:border-white/15 dark:text-[#c3ccdc]"
                >
                  <Upload size={13} />
                  {imagePreview ? "Change image" : "Upload image"}
                </button>
                {imageFile && (
                  <button
                    type="button"
                    onClick={clearImage}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-50 dark:hover:bg-red-400/15 dark:text-[#f87171]"
                  >
                    <X size={13} />
                    Remove
                  </button>
                )}
              </div>
              <p className="mt-1.5 ml-1.5 text-[11px] text-slate-400 dark:text-[#9aa6bd]">
                PNG or JPG, up to 1MB.
              </p>

              {imageFile && (
                <p className="mt-1.5 ml-1.5 flex items-baseline gap-1.5 text-[11px]">
                  <span
                    className="min-w-0 truncate font-medium text-slate-600 dark:text-[#a9b4c7]"
                    title={imageFile.name}
                  >
                    {imageFile.name}
                  </span>
                  <span className="shrink-0 text-slate-400 dark:text-[#9aa6bd]">
                    ({formatFileSize(imageFile.size)})
                  </span>
                </p>
              )}
            </div>
          </div>
        </Section>

        {/* ── Details ── */}
        <Section title="Details">
          <div className="space-y-5">
            <Field label="Product name" required error={errors.name}>
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Popcorn"
                className={errors.name ? inputErrorClass : inputClass}
              />
            </Field>

            <Field label="Category">
              {showNewCategory ? (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Category name"
                      className={`${inputClass} flex-1`}
                    />
                    <input
                      type="color"
                      value={newCategoryColor}
                      onChange={(e) => setNewCategoryColor(e.target.value)}
                      className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-slate-200 dark:border-white/15"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewCategory(false);
                        setNewCategoryName("");
                        setNewCategoryColor("#60a5fa");
                      }}
                      className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-[#e8ecf4] dark:text-[#9aa6bd]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!newCategoryName.trim()) {
                          toast.error("Category name is required");
                          return;
                        }
                        try {
                          const newCat =
                            await createCategoryMutation.mutateAsync({
                              name: newCategoryName.trim(),
                              color: newCategoryColor.replace("#", ""),
                            });
                          set("categoryId", newCat._id);
                          setShowNewCategory(false);
                          setNewCategoryName("");
                          setNewCategoryColor("#60a5fa");
                        } catch {
                          toast.error("Failed to create category");
                        }
                      }}
                      disabled={createCategoryMutation.isPending}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:hover:text-[#c3d6f4] dark:text-[#a8c4ee]"
                    >
                      {createCategoryMutation.isPending
                        ? "Creating..."
                        : "Create & select"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    {/* <SelectMenu
                      value={form.categoryId}
                      options={[
                        { value: "", label: "No category" },
                        ...categories.map((cat) => ({
                          value: cat._id,
                          label: cat.name,
                        })),
                      ]}
                      onChange={(v) => set("categoryId", v)}
                      placeholder="No category"
                      className="w-full"
                      triggerClassName="h-9 border border-slate-200 rounded-lg dark:border-white/15"
                      capitalize={false}
                    /> */}

                    <FilterSelect
                      value={form.categoryId}
                      options={categories.map((item) => ({
                        value: item._id,
                        label: item.name,
                      }))}
                      onChange={(v) => set("categoryId", v)}
                      placeholder="Select category"
                      ariaLabel="Filter by category"
                      className="w-full"
                      buttonClassName="px-3 py-2.5 text-[13px] rounded-lg"
                      menuClassName="w-full"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewCategory(true)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700 dark:hover:text-[#e8ecf4] dark:hover:bg-white/5 dark:border-white/15 dark:text-[#9aa6bd]"
                    title="Create new category"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </Field>

            <Field label="Addons">
              {showNewAddon ? (
                <div className="space-y-3 rounded-xl border border-[#e2e8f0] bg-[#f8faff] p-3 dark:border-white/10 dark:bg-[#111827]">
                  {/* Name */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Addon Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      value={newAddon.name}
                      onChange={(e) =>
                        setNewAddon((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      placeholder="e.g. Extra Cheese"
                      className="w-full rounded-lg border border-[#dce3ed] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#244074] dark:border-white/10 dark:bg-[#171e2c] dark:text-white"
                    />
                  </div>

                  {/* Price */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Price <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newAddon.price ?? ""}
                      onChange={(e) => {
                        const value = e.target.value;

                        setNewAddon((prev) => ({
                          ...prev,
                          price: value === "" ? undefined : Number(value),
                        }));
                      }}
                      onFocus={(e) => {
                        if (e.target.value === "0") {
                          setNewAddon((prev) => ({
                            ...prev,
                            price: undefined,
                          }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                        }
                      }}
                      onWheelCapture={(e) => {
                        e.currentTarget.blur();
                      }}
                      placeholder="Enter addon price"
                      className="w-full appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none rounded-lg border border-[#dce3ed] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#244074] dark:border-white/10 dark:bg-[#171e2c] dark:text-white"
                    />
                  </div>

                  {/* Max Available */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Maximum Available
                      <span className="ml-1 font-normal text-gray-400 dark:text-gray-500">
                        (Optional)
                      </span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newAddon.maxAvailable ?? ""}
                      onChange={(e) =>
                        setNewAddon((prev) => ({
                          ...prev,
                          maxAvailable:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                        }
                      }}
                      onWheelCapture={(e) => {
                        e.currentTarget.blur();
                      }}
                      placeholder="Leave empty for unlimited"
                      className="w-full appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none rounded-lg border border-[#dce3ed] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#244074] dark:border-white/10 dark:bg-[#171e2c] dark:text-white"
                    />
                    <p className="text-[11px] text-gray-400 dark:text-gray-500">
                      Set the maximum quantity customers can select for this
                      addon.
                    </p>
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Description
                      <span className="ml-1 font-normal text-gray-400 dark:text-gray-500">
                        (Optional)
                      </span>
                    </label>
                    <textarea
                      value={newAddon.description ?? ""}
                      onChange={(e) =>
                        setNewAddon((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Add a short description..."
                      rows={2}
                      className="w-full resize-none rounded-lg border border-[#dce3ed] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#244074] dark:border-white/10 dark:bg-[#171e2c] dark:text-white"
                    />
                  </div>

                  <div className="flex justify-end gap-2 border-t border-[#e2e8f0] pt-3 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewAddon(false);
                        setNewAddon({
                          name: "",
                          price: 0,
                          description: "",
                          maxAvailable: undefined,
                        });
                      }}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-gray-500 transition hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      disabled={
                        !newAddon.name.trim() ||
                        (newAddon.price ?? 0) <= 0 ||
                        createAddonMutation.isPending
                      }
                      onClick={async () => {
                        try {
                          const createdAddon =
                            await createAddonMutation.mutateAsync({
                              ...newAddon,
                              name: newAddon.name.trim(),
                              price: Number(newAddon.price) || 0,
                            });

                          set(
                            "addons",
                            Array.from(
                              new Set([...form.addons, createdAddon._id]),
                            ),
                          );
                          setShowNewAddon(false);
                          setNewAddon({
                            name: "",
                            price: 0,
                            description: "",
                            maxAvailable: undefined,
                          });
                        } catch {
                          // The mutation already displays an error toast.
                        }
                      }}
                      className="rounded-lg bg-[#244074] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1d3561] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {createAddonMutation.isPending
                        ? "Creating..."
                        : "Create & select"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <FilterSelect
                        value=""
                        options={addons
                          .filter((addon) => !form.addons.includes(addon._id))
                          .map((addon) => ({
                            value: addon._id,
                            label: `${addon.name} — ${addon.price}`,
                          }))}
                        onChange={(id) => {
                          if (!id) return;

                          const selectedIds = id
                            .split(",")
                            .map((value) => value.trim())
                            .filter(Boolean);

                          set(
                            "addons",
                            Array.from(
                              new Set([...form.addons, ...selectedIds]),
                            ),
                          );
                        }}
                        placeholder="Select an addon"
                        ariaLabel="Select addon"
                        className="w-full"
                        buttonClassName="rounded-lg px-3 py-2.5 text-[13px]"
                        menuClassName="w-full"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowNewAddon(true)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#dce3ed] text-gray-500 transition hover:border-[#244074] hover:text-[#244074] dark:border-white/10 dark:text-gray-400 dark:hover:border-[#6687c5] dark:hover:text-[#9db8eb]"
                      title="Create addon"
                      aria-label="Create addon"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {form.addons.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {form.addons.map((id) => {
                        const addon = addons.find((item) => item._id === id);

                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-2 rounded-lg border border-[#dce5f2] bg-[#f1f5fb] px-2.5 py-1.5 text-xs font-medium text-[#244074] dark:border-[#34435e] dark:bg-[#1d2a40] dark:text-[#c5d5f1]"
                          >
                            {addon?.name ?? "Unavailable addon"}

                            {addon && (
                              <span className="text-[11px] opacity-70">
                                {addon.price}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                set(
                                  "addons",
                                  form.addons.filter((item) => item !== id),
                                )
                              }
                              className="ml-0.5 rounded p-0.5 opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                              aria-label={`Remove ${addon?.name ?? "addon"}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </Field>

            <Field label="Description">
              <div className="space-y-2">
                <textarea
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Short description..."
                  rows={3}
                  className={`${inputClass} h-auto resize-none py-2`}
                />

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleGenerateDescription}
                    disabled={
                      generateDescription.isPending ||
                      !form.name.trim() ||
                      !form.categoryId
                    }
                    className="group inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                  >
                    {generateDescription.isPending ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Writing description...
                      </>
                    ) : (
                      <>
                        <Sparkles
                          size={13}
                          className="animate-heartbeat transition-transform group-hover:rotate-12 group-hover:scale-110"
                        />
                        Write Description with AI
                      </>
                    )}
                  </button>
                </div>
              </div>
            </Field>
          </div>
        </Section>

        {/* ── Pricing ── */}
        <Section
          title="Pricing"
          note={
            !hasVariants && marginPct !== null ? (
              <span
                className={`inline-flex items-center gap-1 font-medium tabular-nums ${
                  margin >= 0
                    ? "text-emerald-600 dark:text-emerald-300"
                    : "text-rose-600 dark:text-rose-300"
                }`}
              >
                {margin >= 0 ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {symbol}
                {Math.abs(margin).toLocaleString()} margin ({marginPct}%)
              </span>
            ) : undefined
          }
        >
          {hasVariants && (
            <p className="rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-cyan-700 dark:text-cyan-300 dark:bg-blue-400/10">
              Each variant carries its own price and cost, so these are set per
              row below.
            </p>
          )}

          <div
            className={`grid grid-cols-2 gap-3 ${
              hasVariants ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <Field label="Selling price" domain="price" error={errors.price}>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400 dark:text-[#9aa6bd]">
                  {symbol}
                </span>
                <input
                  type="number"
                  min={0}
                  value={form.price ?? ""}
                  onChange={(e) =>
                    set(
                      "price",
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                  }}
                  onWheelCapture={(e) => {
                    e.currentTarget.blur();
                  }}
                  className={`${errors.price ? inputErrorClass : inputClass} pl-9 tabular-nums`}
                  placeholder="0"
                />
              </div>
            </Field>

            <Field label="Cost price" domain="cost" error={errors.costPrice}>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400 dark:text-[#9aa6bd]">
                  {symbol}
                </span>
                <input
                  type="number"
                  min="0"
                  value={form.costPrice}
                  onChange={(e) =>
                    set(
                      "costPrice",
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                  }}
                  onWheelCapture={(e) => {
                    e.currentTarget.blur();
                  }}
                  className={`${errors.costPrice ? inputErrorClass : inputClass} pl-9 tabular-nums`}
                  placeholder="0"
                />
              </div>
            </Field>
          </div>
        </Section>

        {/* ── Discounts ── */}
        {/* One list, selected state on the row. The separate "Applied
              discounts" summary listed the same items a second time. */}
        <Section
          title="Discounts"
          note={
            form.discounts.length > 0
              ? `${form.discounts.length} selected`
              : undefined
          }
          button={
            <div className="flex justify-end">
              <CreateDiscountDialog />
            </div>
          }
        >
          <div className="space-y-3">
            {discounts.length === 0 ? (
              <p className="text-[13px] text-slate-400 dark:text-[#9aa6bd]">
                No discounts yet. Create one to get started.
              </p>
            ) : (
              <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto pr-1">
                {discounts.map((d) => {
                  const isSelected = form.discounts.includes(d._id);

                  return (
                    <button
                      key={d._id}
                      type="button"
                      onClick={() =>
                        set(
                          "discounts",
                          isSelected
                            ? form.discounts.filter((x) => x !== d._id)
                            : [...form.discounts, d._id],
                        )
                      }
                      className={`inline-flex w-fit max-w-full items-center gap-2 rounded-full border px-3 py-2 text-[12px] font-medium transition-all duration-150 ${
                        isSelected
                          ? "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-400/40 dark:bg-blue-400/10 dark:text-blue-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.02] dark:text-[#c2cada] dark:hover:border-white/20 dark:hover:bg-white/5"
                      }`}
                    >
                      {/* Discount rail */}
                      <span
                        className={`h-3.5 w-1 shrink-0 rounded-full ${
                          isSelected
                            ? DOMAIN.discount.rail
                            : "bg-slate-200 dark:bg-white/10"
                        }`}
                        aria-hidden="true"
                      />

                      {/* Discount name */}
                      <span className="min-w-0 truncate">{d.name}</span>

                      {/* Discount value */}
                      <span
                        className={`shrink-0 text-[11px] tabular-nums ${
                          isSelected
                            ? "text-blue-600/80 dark:text-blue-300/80"
                            : "text-slate-400 dark:text-[#9aa6bd]"
                        }`}
                      >
                        {d.type === "percentage"
                          ? `${d.rate}% off`
                          : `${symbol}${d.rate} off`}
                      </span>

                      {/* Checked indicator */}
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isSelected
                            ? "border-blue-500 bg-blue-500"
                            : "border-slate-300 dark:border-white/20"
                        }`}
                      >
                        {isSelected && (
                          <Check className="h-2.5 w-2.5 text-white" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Section>

        {/* ── Tax & stock ── */}
        <Section title="Tax & stock">
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:border-white/15 dark:divide-white/10">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-slate-800 dark:text-[#e8ecf4]">
                  Taxable
                </p>
                <p className="text-[11px] text-slate-400 dark:text-[#9aa6bd]">
                  Apply tax to this product
                </p>
              </div>
              <Toggle
                checked={form.isTaxable}
                onChange={(v) => set("isTaxable", v)}
              />
            </div>

            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-slate-800 dark:text-[#e8ecf4]">
                  Track stock
                </p>
                <p className="text-[11px] text-slate-400 dark:text-[#9aa6bd]">
                  Monitor inventory levels
                </p>
              </div>
              <Toggle
                checked={form.usesStocks}
                onChange={(v) => {
                  set("usesStocks", v);
                  if (!v) {
                    set("inStock", 0);
                    set("lowStock", 0);
                    setErrors((prev) => ({
                      ...prev,
                      inStock: undefined,
                      lowStock: undefined,
                    }));
                  }
                }}
              />
            </div>

            {/* Show in Ordering App */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-slate-800 dark:text-[#e8ecf4]">
                  Show in Ordering App
                </p>
                <p className="text-[11px] text-slate-400 dark:text-[#9aa6bd]">
                  Make this product available for online ordering
                </p>
              </div>

              <Toggle
                checked={form.showInOrdering}
                onChange={(v) => {
                  set("showInOrdering", v);

                  if (!v) {
                    setErrors((prev) => ({
                      ...prev,
                      orderingPrice: undefined,
                    }));
                  }
                }}
              />
            </div>

            {/* Ordering Price */}
            {form.showInOrdering && !hasVariants && (
              <div className="space-y-2 px-4 py-4">
                <Field label="Ordering Price" domain="price">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-slate-400 dark:text-[#9aa6bd]">
                      {symbol}
                    </span>

                    <input
                      type="number"
                      min={0}
                      value={form.orderingPrice ?? ""}
                      onChange={(e) => {
                        const value =
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value);

                        set("orderingPrice", value);
                      }}
                      placeholder="0.00"
                      className={`${inputClass} pl-8`}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                        }
                      }}
                      onWheelCapture={(e) => {
                        e.currentTarget.blur();
                      }}
                    />
                  </div>
                </Field>

                <p className="text-[11px] leading-relaxed text-slate-400 dark:text-[#9aa6bd]">
                  The price customers will see when ordering through the
                  Ordering App.
                </p>
              </div>
            )}

            {/* Stock fields live inside the same card, so turning the toggle
                  on extends it rather than opening a detached block. */}
            {form.usesStocks && hasVariants && (
              <div className="px-4 py-3">
                <p className="rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-cyan-700 dark:bg-blue-400/10 dark:text-cyan-300">
                  {form.showInOrdering
                    ? "Stock and ordering price are managed separately for each variant in the section below."
                    : "Stock is counted per variant, in the section below."}
                </p>
              </div>
            )}

            {form.usesStocks && !hasVariants && (
              <div className="space-y-3 px-4 py-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="In stock" domain="stock" error={errors.inStock}>
                    <input
                      type="number"
                      min={0}
                      value={form.inStock ?? ""}
                      onChange={(e) => {
                        const value =
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value);

                        set("inStock", value);

                        if (
                          value !== undefined &&
                          (form.lowStock ?? 0) > value
                        ) {
                          setErrors((prev) => ({
                            ...prev,
                            lowStock: "Low stock cannot exceed in stock.",
                          }));
                        } else {
                          setErrors((prev) => ({
                            ...prev,
                            lowStock: undefined,
                          }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                        }
                      }}
                      onWheelCapture={(e) => {
                        e.currentTarget.blur();
                      }}
                      className={`${errors.inStock ? inputErrorClass : inputClass} tabular-nums`}
                      placeholder="e.g. 50"
                    />
                  </Field>

                  <Field
                    label="Low stock alert"
                    domain="stock"
                    error={errors.lowStock}
                    hint={
                      !errors.lowStock &&
                      (form.lowStock ?? 0) > 0 &&
                      (form.lowStock ?? 0) <= 5 ? (
                        <span className="text-amber-600 dark:text-amber-300">
                          Alerts when stock reaches {form.lowStock}
                        </span>
                      ) : undefined
                    }
                  >
                    <input
                      type="number"
                      min={0}
                      value={form.lowStock ?? ""}
                      onChange={(e) => {
                        const val =
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value);

                        set("lowStock", val);

                        if (val !== undefined && val > (form.inStock ?? 0)) {
                          setErrors((prev) => ({
                            ...prev,
                            lowStock: "Low stock cannot exceed in stock.",
                          }));
                        } else {
                          setErrors((prev) => ({
                            ...prev,
                            lowStock: undefined,
                          }));
                        }
                      }}
                      className={`${
                        errors.lowStock ? inputErrorClass : inputClass
                      } tabular-nums ${
                        !errors.lowStock &&
                        (form.lowStock ?? 0) > 0 &&
                        (form.lowStock ?? 0) <= (form.inStock ?? 0) &&
                        (form.lowStock ?? 0) <= 5
                          ? "border-amber-300 focus:ring-amber-400 dark:border-amber-400/40"
                          : ""
                      }`}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                        }
                      }}
                      onWheelCapture={(e) => {
                        e.currentTarget.blur();
                      }}
                      placeholder="e.g. 5"
                    />
                  </Field>
                </div>

                <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:text-[#9aa6bd] dark:bg-white/5">
                  The inventory page charts stock against a 5,000-unit scale.
                  You can still hold more than that.
                </p>
              </div>
            )}
          </div>
        </Section>

        {/* ── Variants ── */}
        <Section
          title="Variants"
          note={
            hasVariants && variantRows.length > 0
              ? `${variantRows.length} combination${variantRows.length > 1 ? "s" : ""}`
              : undefined
          }
        >
          <div className="rounded-xl border border-slate-200 mb-8 dark:border-white/15">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-start gap-2.5">
                <span
                  className="mt-1 h-3.5 w-1 shrink-0 rounded-full bg-cyan-500"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[13px] font-medium text-slate-800 dark:text-[#e8ecf4]">
                    Sell in variants
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-[#9aa6bd]">
                    For different sizes, colours or other options
                  </p>
                </div>
              </div>
              <Toggle
                checked={hasVariants}
                onChange={(v) => {
                  setHasVariants(v);
                  if (v) {
                    if (options.length === 0) {
                      // Start with one empty option so there's somewhere to type.
                      setOptions([
                        { id: crypto.randomUUID(), title: "", values: [] },
                      ]);
                      setVariantRows([]);
                    }
                    // Straight through to the options page — that is where the
                    // work is, and this page stays a page.
                    setStep("options");
                  } else {
                    setVariantErrors({});
                  }
                }}
              />
            </div>

            {/* The editors live on their own pages; what stays here is a
                summary of what they produced and the way back into them. */}
            {hasVariants && (
              <div className="space-y-3 border-t border-slate-100 p-4 dark:border-white/10">
                {namedOptions.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {namedOptions.map((option) => (
                      <div
                        key={option.id}
                        className="flex items-baseline gap-1.5"
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400 dark:text-[#9aa6bd]">
                          {option.title}
                        </span>
                        <span className="text-[12px] capitalize text-slate-600 dark:text-[#a9b4c7]">
                          {option.values.join(" · ")}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] text-slate-400 dark:text-[#9aa6bd]">
                    No options yet — add one to generate variants.
                  </p>
                )}

                {variantErrorCount > 0 && (
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {variantErrorCount} variant
                    {variantErrorCount > 1 ? "s need" : " needs"} fixing on the
                    pricing page.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep("options")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white dark:bg-white/5 px-3 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:hover:bg-white/5 dark:border-white/15 dark:text-[#c3ccdc]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Edit options
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("variants")}
                    disabled={!canPrice}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-semibold text-cyan-700 transition hover:bg-blue-100 disabled:opacity-40 dark:hover:bg-blue-400/20 dark:border-blue-400/25 dark:text-cyan-300 dark:bg-blue-400/10"
                  >
                    Price {variantRows.length} variant
                    {variantRows.length === 1 ? "" : "s"}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </Section>
      </div>
    </ModalShell>
  );
}
