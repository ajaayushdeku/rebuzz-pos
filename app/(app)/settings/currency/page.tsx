"use client";

import { useState, useMemo } from "react";
import { Search, Check } from "lucide-react";
import { useCurrency } from "@/providers/CurrencyContext";
import toast from "react-hot-toast";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import CountryFlag from "@/components/ui/CountryFlag";
import { CURRENCY_OPTIONS, type CurrencyOption } from "@/lib/config/currencies";
import PageHeader from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";

/**
 * Shown above the full list, in this order.
 */
const POPULAR_CODES = ["NPR", "USD", "INR"];

const POPULAR = POPULAR_CODES.map((code) =>
  CURRENCY_OPTIONS.find((c) => c.code === code),
).filter((c): c is CurrencyOption => Boolean(c));

/**
 * One selectable currency — flag, code and name, with the symbol on a rail
 * down the right.
 *
 * The currently active currency receives a subtle highlight and an
 * "Active" indicator.
 */
function CurrencyRow({
  option,
  onSelect,
  isActive,
}: {
  option: CurrencyOption;
  onSelect: (code: string) => void;
  isActive: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(option.code)}
      aria-pressed={isActive}
      className={cn(
        "flex w-full items-stretch gap-3 overflow-hidden rounded-lg border text-left transition-all duration-200",
        isActive
          ? "border-[#244074]/30 bg-[#244074]/[0.06] ring-1 ring-[#244074]/10 dark:border-blue-400/30 dark:bg-blue-400/[0.08] dark:ring-blue-400/10"
          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50 dark:border-white/10 dark:hover:border-white/20 dark:hover:bg-white/5",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3">
        {/* Currency flag */}
        <CountryFlag countryCode={option.countryCode} label="" />

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p
              className={cn(
                "text-sm font-semibold",
                isActive
                  ? "text-[#244074] dark:text-blue-300"
                  : "text-gray-800 dark:text-[#e8ecf4]",
              )}
            >
              {option.code}
            </p>

            {isActive && (
              <span className="rounded-full bg-[#244074]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#244074] dark:bg-blue-400/15 dark:text-blue-300">
                Active
              </span>
            )}
          </div>

          <p className="truncate text-xs text-gray-600 dark:text-[#9aa6bd]">
            {option.name} — {option.country}
          </p>
        </div>
      </div>

      {/* Symbol rail */}
      <span
        className={cn(
          "flex w-14 shrink-0 items-center justify-center self-stretch border-l text-[13px] font-semibold transition-colors",
          isActive
            ? "border-[#244074]/10 bg-[#244074]/[0.06] text-[#244074] dark:border-blue-400/10 dark:bg-blue-400/[0.06] dark:text-blue-300"
            : "border-gray-100 bg-gray-50/70 text-gray-600 dark:border-white/10 dark:bg-white/5 dark:text-[#9aa6bd]",
        )}
      >
        {option.symbol}
      </span>
    </button>
  );
}

export default function CurrencyPage() {
  const { currency, setCurrency } = useCurrency();

  const [search, setSearch] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<CurrencyOption | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () =>
      CURRENCY_OPTIONS.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.code.toLowerCase().includes(search.toLowerCase()) ||
          c.country.toLowerCase().includes(search.toLowerCase()),
      ),
    [search],
  );

  const handleSelect = (code: string) => {
    const found = CURRENCY_OPTIONS.find((c) => c.code === code);

    if (found) setConfirmTarget(found);
  };

  const handleConfirm = async () => {
    if (!confirmTarget) return;

    setSaving(true);

    try {
      // Save to the business first.
      await setCurrency(confirmTarget.code);

      toast.success(`Currency changed to ${confirmTarget.code}`);

      // Reload so all amounts render using the new currency.
      window.location.reload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to change currency",
      );

      setSaving(false);
      setConfirmTarget(null);
    }
  };

  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        <PageHeader
          title="Change Currency"
          subtitle="Select your preferred currency"
        />

        {/* Search */}
        <div className="relative mb-4">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#7b869b]"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by currency, code or country..."
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-[13px] transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:placeholder:text-[#7b869b]"
          />
        </div>

        {/* Popular currencies */}
        {!search && (
          <div className="mb-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-[#7b869b]">
              Popular
            </p>

            <div className="space-y-1.5">
              {POPULAR.map((c) => (
                <CurrencyRow
                  key={c.code}
                  option={c}
                  onSelect={handleSelect}
                  isActive={currency.code === c.code}
                />
              ))}
            </div>
          </div>
        )}

        {/* Results heading */}
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-[#7b869b]">
            {search ? "Results" : "All currencies"}
          </p>

          <p className="text-[11px] text-gray-400 dark:text-[#7b869b]">
            {filtered.length} of {CURRENCY_OPTIONS.length}
          </p>
        </div>

        {/* All currencies */}
        <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1 scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filtered.map((c) => (
            <CurrencyRow
              key={c.code}
              option={c}
              onSelect={handleSelect}
              isActive={currency.code === c.code}
            />
          ))}

          {filtered.length === 0 && (
            <p className="py-8 text-center text-xs text-gray-400 dark:text-[#7b869b]">
              No currency matches “{search}”.
            </p>
          )}
        </div>
      </div>

      {/* Confirmation modal */}
      <ConfirmDialog
        open={!!confirmTarget}
        onClose={() => !saving && setConfirmTarget(null)}
        tone="primary"
        variant="drawer"
        badge={
          confirmTarget ? (
            <CountryFlag
              countryCode={confirmTarget.countryCode}
              label={confirmTarget.code}
              className="mb-3 h-fit w-35"
            />
          ) : undefined
        }
        title="Change Currency?"
        description={
          <>
            Switch your active currency to{" "}
            <span className="font-semibold text-gray-800 dark:text-[#e8ecf4]">
              {confirmTarget?.code} ({confirmTarget?.symbol})
            </span>
            ?
          </>
        }
        detail={
          confirmTarget
            ? `${confirmTarget.country} — ${confirmTarget.name}`
            : undefined
        }
        confirmLabel="Confirm"
        pendingLabel="Changing..."
        confirmIcon={Check}
        onConfirm={handleConfirm}
        isPending={saving}
      />
    </div>
  );
}
