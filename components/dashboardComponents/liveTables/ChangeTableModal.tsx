"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  ArrowRightLeft,
  Check,
  Armchair,
  Search,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

import type { LiveTable } from "@/lib/mockData/mock-live-tables";
import ModalShell, {
  SectionLabel,
  modalGhostButton,
} from "@/components/ui/ModalShell";

interface ChangeTableModalProps {
  open: boolean;
  /** The occupied table whose ticket is being moved. */
  currentTable: LiveTable | null;
  /** All tables (used to derive the free/available list). */
  allTables: LiveTable[];
  onClose: () => void;
  onChanged: () => void;
}

const tableLabel = (table: LiveTable) => table.name || `Table ${table.id}`;

export default function ChangeTableModal({
  open,
  currentTable: incomingTable,
  allTables,
  onClose,
  onChanged,
}: ChangeTableModalProps) {
  // Retain the previous table while the modal closes so ModalShell
  // can handle its closing animation.
  const retainedTable = useRef<LiveTable | null>(incomingTable);

  if (incomingTable) {
    retainedTable.current = incomingTable;
  }

  const currentTable = incomingTable ?? retainedTable.current;
  const isOpen = open && Boolean(incomingTable);

  const submittingRef = useRef(false);

  const [selectedTable, setSelectedTable] = useState<LiveTable | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Reset modal state whenever it opens or the source table changes.
  useEffect(() => {
    if (!isOpen) return;

    setSelectedTable(null);
    setSubmitting(false);
    setError(null);
    setSearch("");
    submittingRef.current = false;
  }, [isOpen, incomingTable?._id]);

  /**
   * Shared dismissal handler.
   * Ensures state does not persist between modal openings.
   */
  const resetAndClose = () => {
    setSelectedTable(null);
    setSubmitting(false);
    setError(null);
    setSearch("");
    onClose();
  };

  // Only FREE tables are eligible for a change.
  const freeTables = useMemo(
    () =>
      allTables.filter(
        (table) => table.status === "free" && table._id !== currentTable?._id,
      ),
    [allTables, currentTable?._id],
  );

  const visibleTables = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return freeTables;

    return freeTables.filter((table) =>
      tableLabel(table).toLowerCase().includes(query),
    );
  }, [freeTables, search]);

  if (!currentTable) return null;

  const ticketNumber = currentTable.currentTicket?.invoice;

  const handleConfirm = async () => {
    if (submittingRef.current) return;

    if (!selectedTable) {
      setError("Please select a table to move the ticket to.");
      return;
    }

    if (ticketNumber == null) {
      setError("This table has no active ticket to move.");
      return;
    }

    // Check that the selected table is still available.
    const latestSelectedTable = freeTables.find(
      (table) => table._id === selectedTable._id,
    );

    if (!latestSelectedTable) {
      setSelectedTable(null);
      setError(
        "This table is no longer available. Please select another table.",
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    let changed = false;

    try {
      const res = await fetch(`/api/tickets/${ticketNumber}/change-table`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          table: latestSelectedTable.name,
        }),
      });

      // Handle empty or non-JSON responses safely.
      let data: { message?: string } | null = null;

      try {
        data = await res.json();
      } catch {
        // The response may not contain valid JSON.
      }

      if (!res.ok) {
        setError(data?.message || "Failed to change table. Please try again.");
        return;
      }

      changed = true;
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }

    if (changed) {
      resetAndClose();
      onChanged();
    }
  };

  return (
    <ModalShell
      open={isOpen}
      onClose={resetAndClose}
      variant="drawer"
      busy={submitting}
      title="Change Table"
      subtitle="Move this ticket to another free table"
      icon={ArrowRightLeft}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      maxWidth="max-w-xl"
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={resetAndClose}
            disabled={submitting}
            className={modalGhostButton}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting || !selectedTable}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[13px] font-bold text-white shadow-md transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Changing…
              </>
            ) : (
              <>
                <ArrowRightLeft size={16} />
                Confirm Change
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="flex min-h-full flex-col gap-5">
        {/* From → To */}
        <div className="flex items-stretch gap-2">
          {/* Source table */}
          <div className="min-w-0 flex-1 rounded-xl border border-[#e3e3e3] bg-white px-3.5 py-3 dark:border-white/10 dark:bg-[#161d2e]">
            <p className="text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
              From
            </p>

            <p className="mt-1 truncate text-[13px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
              {tableLabel(currentTable)}
            </p>

            {ticketNumber != null && (
              <span className="mt-1.5 inline-block rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] tabular-nums text-blue-700 dark:border-blue-400/25 dark:bg-blue-400/10 dark:text-[#a8c4ee]">
                Ticket #{ticketNumber}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center">
            <ArrowRight
              size={16}
              className="text-gray-300 dark:text-[#6b7588]"
            />
          </div>

          {/* Destination table */}
          <div
            className={`min-w-0 flex-1 rounded-xl border px-3.5 py-3 transition-colors ${
              selectedTable
                ? "border-blue-200 bg-blue-50 dark:border-blue-400/25 dark:bg-blue-400/10"
                : "border-dashed border-[#dadce0] bg-white dark:border-white/15 dark:bg-white/5"
            }`}
          >
            <p className="text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">To</p>

            <p
              className={`mt-1 truncate text-[13px] font-medium ${
                selectedTable
                  ? "text-[#3c4043] dark:text-[#e8ecf4]"
                  : "text-[#9aa0a6] dark:text-[#9aa6bd]"
              }`}
            >
              {selectedTable ? tableLabel(selectedTable) : "Not selected"}
            </p>

            {selectedTable && (
              <span className="mt-1.5 inline-block text-[11px] tabular-nums text-blue-600 dark:text-[#7ba2e3]">
                {selectedTable.capacity}{" "}
                {selectedTable.capacity === 1 ? "seat" : "seats"}
              </span>
            )}
          </div>
        </div>

        {/* Available tables */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-2 flex items-center justify-between gap-2">
            <SectionLabel>Select a free table</SectionLabel>

            <span className="text-[11px] font-medium tabular-nums text-gray-400 dark:text-[#7b869b]">
              {freeTables.length} available
            </span>
          </div>

          {/* Search appears only when there are enough tables. */}
          {freeTables.length > 6 && (
            <div className="relative mb-2">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#7b869b]"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tables..."
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-[13px] transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-[#e8ecf4] dark:placeholder:text-[#7b869b]"
              />
            </div>
          )}

          {freeTables.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#dadce0] px-4 py-10 text-center dark:border-white/15">
              <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
                <Armchair
                  size={20}
                  className="text-gray-400 dark:text-[#7b869b]"
                />
              </div>

              <p className="text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                No free tables right now
              </p>

              <p className="mt-1 text-xs text-gray-400 dark:text-[#7b869b]">
                Every other table is occupied or reserved.
              </p>
            </div>
          ) : visibleTables.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#dadce0] px-4 py-8 text-center dark:border-white/15">
              <p className="text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                No table matches “{search.trim()}”
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain pr-1 scrollbar-hide">
              {visibleTables.map((table) => {
                const isSelected = selectedTable?._id === table._id;

                return (
                  <button
                    key={table._id}
                    type="button"
                    onClick={() => {
                      setSelectedTable(table);
                      setError(null);
                    }}
                    aria-pressed={isSelected}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isSelected
                        ? "border-blue-500 bg-blue-50 text-blue-700 ring-1 ring-blue-500 dark:bg-blue-400/10 dark:text-[#a8c4ee]"
                        : "border-[#e3e3e3] text-[#3c4043] hover:border-[#dadce0] hover:bg-[#f8f9fa] dark:border-white/10 dark:text-[#e8ecf4] dark:hover:bg-white/10"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Armchair
                        size={15}
                        className={`shrink-0 ${
                          isSelected
                            ? "text-blue-500"
                            : "text-gray-400 dark:text-[#7b869b]"
                        }`}
                      />

                      <span className="truncate text-[13px]">
                        {tableLabel(table)}
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs tabular-nums text-[#9aa0a6] dark:text-[#9aa6bd]">
                        {table.capacity}{" "}
                        {table.capacity === 1 ? "seat" : "seats"}
                      </span>

                      {isSelected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600">
                          <Check size={12} className="text-white" />
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 dark:border-red-400/25 dark:bg-red-400/10"
          >
            <AlertCircle
              size={15}
              className="mt-0.5 shrink-0 text-red-500 dark:text-red-400"
            />

            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
