"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Loader2,
  Gift,
  Coins,
  ArrowDownUp,
  Trophy,
  Plus,
  Info,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  fetchLoyaltyPointSettings,
  updateLoyaltyPointSettings,
  createLoyaltyPointSettings,
  LoyaltyPointSettings,
  LoyaltyPointPayload,
} from "@/services/apiLoyaltyPoint";
import { useBusiness } from "@/hooks/useBusiness";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import LoyaltyStatusTable from "@/components/settingsComponents/loyaltyPoints/LoyaltyStatusTable";
import LoyaltyStatusModal, {
  type LoyaltyStatusDraft,
} from "@/components/settingsComponents/loyaltyPoints/LoyaltyStatusModal";
import {
  type LoyaltyStatus,
  sortByThreshold,
} from "@/components/settingsComponents/loyaltyPoints/loyaltyStatusConfig";
import {
  useLoyaltyTiers,
  useLoyaltyTierMutations,
} from "@/hooks/useLoyaltyTiers";
import PageHeader from "@/components/ui/PageHeader";
import { formatNumber } from "@/utils/helper";
import { useCurrency } from "@/providers/CurrencyContext";
import { modalInput } from "@/components/ui/ModalShell";

function FieldCard({
  icon: Icon,
  title,
  description,
  example,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  /** The "Example: …" line. Optional, though every field has earned one. */
  example?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#161d2e]">
      <div className=" w-full flex flex-col gap-4  sm:items-start sm:justify-between ">
        <div className="flex min-w-0 items-start sm:items-center gap-3">
          <div className="flex h-8.5 sm:h-9 w-8.5 sm:w-9 shrink-0 items-center justify-center rounded-lg sm:rounded-xl border border-current/20 bg-blue-50 text-blue-600 dark:bg-blue-400/15 dark:text-[#7ba2e3]">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-normal text-[#3c4043] sm:text-[15px] dark:text-[#e8ecf4]">
              {title}
            </h3>
            {/* Unclamped. It was `line-clamp-2` for a phone, from when the copy
                shared its row with the input; with the row to itself a single
                sentence fits, and clamping the only explanation of a setting
                to save two lines is a poor trade. */}
            <p className="mt-0.5 text-[11px] leading-snug tracking-wide text-[#9aa0a6] sm:text-xs dark:text-[#9aa6bd]">
              {description}
            </p>
          </div>
        </div>

        {/* Full width on a phone; a fixed column from `sm` so the three cards'
            inputs line up down the page instead of each finding its own edge. */}
        <div className="w-full ml-0 sm:ml-12 sm:shrink-0 ">{children}</div>
      </div>

      {example && (
        <p className="mt-3 ml-0 sm:ml-12 border-t border-[#f1f3f4] pt-3 text-[11px] leading-relaxed tracking-wide text-[#9aa0a6] sm:text-xs dark:border-white/10 dark:text-[#7b869b]">
          {example}
        </p>
      )}
    </div>
  );
}

export default function LoyaltyPointPage() {
  const { currency } = useCurrency();
  const [settings, setSettings] = useState<LoyaltyPointSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<LoyaltyPointPayload>({
    loyaltyPoint: 0,
    redeemLimit: 0,
    basePoint: 0,
  });

  const [errors, setErrors] = useState<
    Partial<Record<keyof LoyaltyPointPayload, boolean>>
  >({});

  // ── Loyalty Status State ─────────────────────────────────────────────────
  //
  // The ladder lives on the server now. Every write re-reads it rather than
  // patching locally: a tier's place in the ladder depends on every other
  // tier's threshold, and the ids come back from the API.
  const {
    data: statuses = [],
    isLoading: tiersLoading,
    error: tiersError,
  } = useLoyaltyTiers();
  const {
    create: createTier,
    update: updateTier,
    remove: removeTier,
    isSaving: savingTier,
    isDeleting: deletingTier,
  } = useLoyaltyTierMutations();
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  // One modal covers both add and edit; `editingStatus` decides which.
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<LoyaltyStatus | null>(
    null,
  );

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const response = await fetchLoyaltyPointSettings();
        const data = response && "data" in response ? response.data : response;

        if (
          data &&
          typeof data === "object" &&
          "loyaltyPointPercentage" in data &&
          "redeemLimit" in data &&
          "basePoint" in data
        ) {
          const settingsData = data as LoyaltyPointSettings;
          setSettings(settingsData);
          setForm({
            loyaltyPoint: settingsData.loyaltyPointPercentage ?? 0,
            redeemLimit: settingsData.redeemLimit,
            basePoint: settingsData.basePoint,
          });
        }
      } catch {
        toast.error("Failed to load loyalty point settings");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const set = (key: keyof LoyaltyPointPayload, value: number | undefined) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: false }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof LoyaltyPointPayload, boolean>> = {};
    if ((form.loyaltyPoint ?? 0) <= 0 || (form.loyaltyPoint ?? 0) > 100)
      e.loyaltyPoint = true;
    if ((form.redeemLimit ?? 0) <= 0) e.redeemLimit = true;
    if ((form.basePoint ?? 0) <= 0) e.basePoint = true;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const { data: business } = useBusiness();

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (settings) {
        const updated = await updateLoyaltyPointSettings(form);
        setSettings(updated);
      } else {
        const created = await createLoyaltyPointSettings({
          ...form,
          businessName: business?.businessName ?? "Default",
        });
        setSettings(created);
      }
      toast.success("Loyalty point settings saved");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = settings
    ? form.loyaltyPoint !== settings.loyaltyPointPercentage ||
      form.redeemLimit !== settings.redeemLimit ||
      form.basePoint !== settings.basePoint
    : (form.loyaltyPoint ?? 0) > 0 ||
      (form.redeemLimit ?? 0) > 0 ||
      (form.basePoint ?? 0) > 0;

  // ── Loyalty Status Handlers ──────────────────────────────────────────────
  const openAddStatus = () => {
    setEditingStatus(null);
    setStatusModalOpen(true);
  };

  const openEditStatus = (status: LoyaltyStatus) => {
    setEditingStatus(status);
    setStatusModalOpen(true);
  };

  const closeStatusModal = () => {
    setStatusModalOpen(false);
    setEditingStatus(null);
  };

  /**
   * Handles both paths — the modal reports a validated draft either way.
   *
   * `minPoint` goes out as a string because that is what the endpoint takes;
   * it comes back as a number, which `mapTiers` normalises.
   */
  const handleSubmitStatus = async ({
    name,
    minPoints,
  }: LoyaltyStatusDraft) => {
    const payload = { name, minPoint: String(minPoints) };

    try {
      if (editingStatus) {
        await updateTier.mutateAsync({ id: editingStatus.id, payload });
        toast.success(`Status "${name}" updated`);
      } else {
        await createTier.mutateAsync(payload);
        toast.success(`Status "${name}" added`);
      }
      closeStatusModal();
    } catch (err) {
      // The modal stays open with what was typed, so a rejected name or a
      // clashing threshold can be corrected rather than re-entered.
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save the loyalty status",
      );
    }
  };

  /**
   * Deleting a tier re-bands every customer sitting in it, so it goes
   * through the app's shared confirmation rather than firing on one click.
   */
  const confirmDeleteStatus = async () => {
    if (!deleteTarget) return;
    const { id, name } = deleteTarget;

    try {
      await removeTier.mutateAsync(id);
      if (editingStatus?.id === id) closeStatusModal();
      setDeleteTarget(null);
      toast.success(`Status "${name}" removed`);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete the loyalty status",
      );
    }
  };

  const sortedStatuses = sortByThreshold(statuses);

  /**
   * The lowest rung, when the ladder does not start at 0.
   *
   * A ladder with no rung at zero leaves every customer below its first
   * threshold unbanded — they show as "No tier" rather than being quietly
   * rounded down into the bottom one. That is a legitimate choice, so this
   * says what it means rather than blocking it.
   */
  const missingZeroFloor =
    sortedStatuses.length > 0 && sortedStatuses[0].minPoints > 0
      ? sortedStatuses[0].minPoints
      : null;

  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420] ">
      <div className="w-full mx-auto ">
        {/* ── Header ─────────────────────────────────────── */}
        <PageHeader
          title="Loyalty Points"
          subtitle="Configure how customers earn and redeem loyalty points on invoices."
          actions={
            <Button
              onClick={handleSave}
              disabled={saving || isLoading || !hasChanges}
              className="inline-flex h-8.5 md:h-9 shrink-0 cursor-pointer select-none items-center justify-center gap-2 tracking-wide whitespace-nowrap rounded-lg border border-blue-300 bg-white text-blue-600  px-2.5 sm:px-3.5 text-[13px] font-semibold transition-colors outline-none over:border-blue-400 hover:bg-blue-50 active:bg-blue-100 focus-visible:border-blue-500 focus-visible:ring-[3px] focus-visible:ring-blue-500/30 active:bg-blue-800 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 dark:border-[#7ba2e3]/40 dark:bg-white/5 dark:text-[#7ba2e3] dark:hover:border-[#7ba2e3]/60 dark:hover:bg-white/10 dark:active:bg-white/15"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="hidden sm:block"> Saving...</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span className="hidden sm:block">Save Changes</span>
                </>
              )}
            </Button>
          }
        />

        <div className="w-full  flex flex-row items-center justify-center">
          {saving ? (
            <div
              className={`flex flex-row items-center gap-2 text-[13px] mb-5`}
            >
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
              <span className="flex flex-row items-end gap-0">
                {" "}
                Saving Changes
                <span className="animate-saving-dots">...</span>
              </span>
            </div>
          ) : (
            <div className="hidden" />
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500 dark:text-[#7ba2e3]" />
          </div>
        ) : (
          <div className="space-y-4">
            {settings && (
              <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50/60 px-5 py-4 dark:border-blue-400/20 dark:bg-blue-400/10">
                <div className="mb-4 flex w-full items-center justify-center gap-2.5">
                  <p className="w-fit text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-[#a8c4ee]">
                    Current saved settings
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-blue-800 dark:text-[#c3d6f4]">
                      {settings.loyaltyPointPercentage}%
                    </p>
                    <p className="text-[11px] sm:text-xs text-blue-600 dark:text-[#a8c4ee]">
                      Earn rate
                    </p>
                  </div>

                  <div>
                    <p className="text-lg font-semibold tabular-nums text-blue-800 dark:text-[#c3d6f4]">
                      {settings.redeemLimit}%
                    </p>
                    <p className="text-[11px] sm:text-xs text-blue-600 dark:text-[#a8c4ee]">
                      Redeem limit
                    </p>
                  </div>

                  <div>
                    <p className="text-lg font-semibold tabular-nums text-blue-800 dark:text-[#c3d6f4]">
                      {formatNumber(settings.basePoint, currency.locale)}
                    </p>
                    <p className="text-[11px] sm:text-xs text-blue-600 dark:text-[#a8c4ee]">
                      Base point
                    </p>
                  </div>
                </div>
              </div>
            )}

            <FieldCard
              icon={Gift}
              title="Loyalty Point Percentage"
              description="Percentage of the invoice total awarded as loyalty points to the customer."
              example="Example: 30% on a Rs 100 invoice → customer earns 30 points."
            >
              <Label className="mb-1.5 block text-xs text-[#5f6368] dark:text-[#a9b4c7]">
                Percentage (%)
              </Label>
              <div className="relative w-full sm:w-[50%] md:w-[25%]">
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={form.loyaltyPoint}
                  onChange={(e) =>
                    set(
                      "loyaltyPoint",
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                    )
                  }
                  className={`${modalInput} pr-8 ${errors.redeemLimit ? "border-red-300 focus:ring-red-400 dark:border-red-400/50" : ""}`}
                  placeholder="e.g. 30"
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                  }}
                  onWheelCapture={(e) => {
                    e.currentTarget.blur();
                  }}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#9aa0a6] dark:text-[#7b869b]">
                  %
                </span>
              </div>

              {errors.loyaltyPoint && (
                <p className="mt-1 text-xs text-red-500 dark:text-[#f87171]">
                  Enter a value between 1 and 100.
                </p>
              )}
            </FieldCard>

            <FieldCard
              icon={ArrowDownUp}
              title="Redeem Limit"
              description="Maximum number of loyalty points a customer can redeem on a single invoice."
              example="Example: 50% means a customer can redeem up to 50% points of the total price before tax (if applied) per invoice."
            >
              <Label className="mb-1.5 block text-xs text-[#5f6368] dark:text-[#a9b4c7]">
                Max points per invoice in percentage (%)
              </Label>
              <div className="relative w-full sm:w-[50%] md:w-[25%]">
                {/* `pr-8` like the field above it: without it the typed number
                    runs under the % sign pinned to the right edge. */}
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={form.redeemLimit ?? ""}
                  onChange={(e) =>
                    set(
                      "redeemLimit",
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                    )
                  }
                  className={`${modalInput} pr-8 ${errors.redeemLimit ? "border-red-300 focus:ring-red-400 dark:border-red-400/50" : ""}`}
                  placeholder="e.g. 50"
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                      e.preventDefault();
                    }
                  }}
                  onWheelCapture={(e) => {
                    e.currentTarget.blur();
                  }}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#9aa0a6] dark:text-[#7b869b]">
                  %
                </span>
              </div>
              {errors.redeemLimit && (
                <p className="mt-1 text-xs text-red-500 dark:text-[#f87171]">
                  Redeem limit must be greater than 0.
                </p>
              )}
            </FieldCard>

            <FieldCard
              icon={Coins}
              title="Base Point"
              description="Number of points awarded per base unit of spend (e.g. per Rs 10 spent)."
              example="Example: 10 base points means 1 point per Rs 10 spent."
            >
              <Label className="mb-1.5 block text-xs text-[#5f6368] dark:text-[#a9b4c7]">
                Points per unit
              </Label>
              <Input
                type="number"
                min={1}
                value={form.basePoint}
                onChange={(e) =>
                  set(
                    "basePoint",
                    e.target.value === "" ? undefined : Number(e.target.value),
                  )
                }
                className={`${modalInput} w-full sm:w-[50%] md:w-[25%] ${errors.basePoint ? "border-red-300 focus:ring-red-400 dark:border-red-400/50" : ""}`}
                placeholder="e.g. 10"
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                  }
                }}
                onWheelCapture={(e) => {
                  e.currentTarget.blur();
                }}
              />
              {errors.basePoint && (
                <p className="mt-1 text-xs text-red-500 dark:text-[#f87171]">
                  Base point must be greater than 0.
                </p>
              )}
            </FieldCard>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* ── CUSTOMER LOYALTY STATUS SECTION ── */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <div className="border-t border-[#e8eaed] pt-8 dark:border-white/10 mt-10">
          <div className="mb-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className=" w-full  flex min-w-0 flex-1 items-start  sm:items-center gap-3 sm:justify-between ">
              <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-current/20 bg-blue-50 text-blue-600 dark:bg-blue-400/15 dark:text-[#7ba2e3]">
                <Trophy className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] font-normal text-[#3c4043] dark:text-[#e8ecf4]">
                  Customer Loyalty Status
                </h2>
                <p className="mt-0.5 truncate text-xs tracking-wide text-[#9aa0a6] dark:text-[#7b869b]">
                  Define loyalty tiers and the point thresholds a customer
                  crosses to reach them.
                </p>
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-2">
                {" "}
                <Button
                  onClick={openAddStatus}
                  disabled={tiersLoading || !!tiersError}
                  className="flex shrink-0 items-center justify-center gap-1.5 rounded-full border p-2 sm:px-3 sm:py-1.5  font-semibold transition-colors cursor-pointer select-none whitespace-nowrap  dark:bg-white/5 border-[#dadce0] bg-white  text-[12px] text-[#3c4043] outline-none hover:bg-[#f8f9fa] focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/15 dark:text-[#e8ecf4] dark:hover:bg-white/10"
                >
                  <Plus className=" h-3 w-3" />
                  <span className="hidden sm:block">Add Tier</span>
                </Button>
              </div>
            </div>
          </div>

          {missingZeroFloor !== null && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm dark:border-amber-400/25 dark:bg-amber-400/10">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <p className="text-[12px] leading-relaxed text-amber-800 dark:text-amber-200">
                No tier starts at 0 points. Customers with fewer than{" "}
                <span className="font-semibold">
                  {missingZeroFloor.toLocaleString()}
                </span>{" "}
                points will show as{" "}
                <span className="font-semibold">No tier</span> — add a tier with
                a minimum of 0 to cover everyone.
              </p>
            </div>
          )}

          {/* The ladder is remote now, so it has the three states any fetched
              list needs — and an empty one says what to do rather than
              rendering a table with no rows. */}
          {tiersLoading ? (
            <div className=" mt-4 flex items-center justify-center gap-2 rounded-xl border border-[#e3e3e3] py-12 text-sm text-[#9aa0a6] dark:border-white/10 dark:text-[#7b869b]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading loyalty tiers
            </div>
          ) : (
            // ) : // ) : tiersError ? (
            //   <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-center dark:border-red-400/25 dark:bg-red-400/10">
            //     <p className="text-sm text-red-600 dark:text-[#f87171]">
            //       {tiersError instanceof Error
            //         ? tiersError.message
            //         : "Failed to load loyalty tiers."}
            //     </p>
            //   </div>
            // sortedStatuses.length === 0 ? (
            //   <div className="mt-4 rounded-xl border border-dashed border-[#dadce0] px-4 py-12 text-center dark:border-white/15">
            //     <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            //       No loyalty tiers yet
            //     </p>
            //     <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#7b869b]">
            //       Add one to start banding customers by the points they have
            //       earned.
            //     </p>
            //   </div>
            <LoyaltyStatusTable
              statuses={sortedStatuses}
              editingId={editingStatus?.id ?? null}
              onEdit={openEditStatus}
              onDelete={(status) =>
                setDeleteTarget({ id: status.id, name: status.name })
              }
            />
          )}
        </div>
      </div>

      <LoyaltyStatusModal
        open={statusModalOpen}
        editing={editingStatus}
        onClose={closeStatusModal}
        onSubmit={handleSubmitStatus}
        isSaving={savingTier}
        missingZeroFloor={missingZeroFloor}
        tiers={statuses}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        icon={Trophy}
        title="Delete loyalty tier?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” will be removed from the tier ladder.`
            : "This tier will be removed from the tier ladder."
        }
        warning={
          deleteTarget && deleteTarget.id === sortedStatuses[0]?.id
            ? "Customers in this tier will have no tier until another one starts at their point total."
            : "Customers in this tier will fall back to the next lowest one."
        }
        onConfirm={confirmDeleteStatus}
        isPending={deletingTier}
      />
    </div>
  );
}
