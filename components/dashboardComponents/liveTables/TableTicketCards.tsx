"use client";

import { useEffect, useRef, useState } from "react";
import { Armchair, Loader2, Receipt } from "lucide-react";

import type { LiveTable } from "@/lib/mockData/mock-live-tables";
import { fmtMinutes } from "@/lib/mockData/mock-live-tables";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { useTableTicket } from "@/hooks/useTableTicket";

type TicketLine = {
  name: string;
  qty: number;
  unitPrice: number;
};

/**
 * One table's open ticket, read-only.
 *
 * Its own component rather than a render function because each card runs
 * `useTableTicket` — a hook can't be called from inside a `.map()` in the
 * parent.
 */
function TableTicketCard({
  table,
  isSelected,
}: {
  table: LiveTable;
  isSelected: boolean;
}) {
  const { currency } = useCurrency();
  const cardRef = useRef<HTMLDivElement>(null);

  // Selecting a table on the floor plan or in the grid can highlight a card
  // that is scrolled out of view, so bring it back into the strip.
  useEffect(() => {
    if (!isSelected) return;
    cardRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [isSelected]);

  const { data: ticket, isLoading } = useTableTicket(
    table.currentTicket?.invoice ?? null,
  );

  // Captured once at mount via a lazy initializer so render stays pure.
  const [nowMs] = useState(() => Date.now());

  const money = (n: number) =>
    formatCurrencySymbol(n, currency.symbol, currency.locale);

  // The API nests each line under a group; flatten to a plain list of lines.
  const lines: TicketLine[] = (ticket?.items ?? []).flatMap((group) =>
    (group.item ?? []).map((i) => ({
      name: i.productName,
      qty: i.quantity,
      unitPrice: i.unitPrice,
    })),
  );

  // Sum of quantities, not of distinct products — "4 items" means four things
  // on the table, not four rows.
  const itemCount = lines.reduce((sum, l) => sum + l.qty, 0);

  const total = ticket?.grandTotal ?? table.bill ?? 0;

  const seatedMinutes = ticket?.createdAt
    ? Math.max(
        0,
        Math.round((nowMs - new Date(ticket.createdAt).getTime()) / 60000),
      )
    : table.seatedMinutes;

  const tableName = table.name || `Table ${table.id}`;

  return (
    <div
      ref={cardRef}
      aria-current={isSelected ? "true" : undefined}
      className={`flex flex-col rounded-2xl border bg-white px-4 py-4 transition-colors sm:px-5 dark:bg-[#161d2e] ${
        isSelected
          ? "border-blue-400 ring-2 ring-blue-400 ring-offset-1 dark:ring-offset-[#0f1420]"
          : "border-[#e3e3e3] hover:border-[#dadce0] dark:border-white/10"
      }`}
    >
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className="flex h-8 w-8 shrink-0 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-current/20 bg-emerald-50 text-[13px] font-medium text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
            {tableName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-[#3c4043] dark:text-[#e8ecf4]">
              {tableName}
            </p>
            <p className="mt-0.5 text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
              {seatedMinutes != null && <>{fmtMinutes(seatedMinutes)} ago · </>}
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
            Total
          </p>
          <p className="text-[17px] font-semibold tracking-tight tabular-nums text-[#1e8e3e] dark:text-[#10b981]">
            {money(total)}
          </p>
        </div>
      </div>

      {/* ── Table badge ── */}
      <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-300">
        <Armchair size={12} />
        {tableName}
      </span>

      {/* ── Ticket lines ── */}
      <div className="mt-4 flex-1">
        {isLoading && lines.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            <Loader2 size={14} className="animate-spin" />
            Loading ticket
          </div>
        ) : lines.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            No items on this ticket yet.
          </p>
        ) : (
          <div className="space-y-3">
            {lines.map((line, i) => (
              <div
                key={`${line.name}-${i}`}
                className="flex items-start justify-between gap-3"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums bg-[#f1f3f4] dark:bg-white/10 text-[#5f6368] dark:text-[#a9b4c7]">
                    x{line.qty}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                      {line.name}
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-[#9aa0a6] dark:text-[#9aa6bd]">
                      {money(line.unitPrice)} each
                    </p>
                  </div>
                </div>

                <span className="shrink-0 text-[13px] font-medium tabular-nums text-[#3c4043] dark:text-[#e8ecf4]">
                  {money(line.unitPrice * line.qty)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface TableTicketCardsProps {
  tables: LiveTable[];
  /** Table selected in the grid / floor plan, so its card can be highlighted. */
  selectedTableId?: string | null;
  /**
   * Height of the scrollable strip. Cards vary in height with their line count,
   * so this caps the strip rather than counting rows — anything past it
   * scrolls.
   */
  maxHeightClass?: string;
}

/**
 * Read-only ticket breakdown for every table that currently has one assigned.
 *
 * Deliberately has no "Update items" / "Proceed to pay" actions — this is a
 * summary strip, and those flows live on the ticket itself.
 */
export default function TableTicketCards({
  tables,
  selectedTableId = null,
  maxHeightClass = "max-h-[34rem]",
}: TableTicketCardsProps) {
  // "Has a ticket assigned" is the `currentTicket` ref, not the coarse
  // `status` field — GridView's card treats it the same way.
  const ticketed = tables.filter((t) => !!t.currentTicket);

  if (ticketed.length === 0) return null;

  return (
    <div>
      <h3 className="flex flex-row items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 dark:text-[#7b869b]">
        <Receipt size={14} className="text-[#9aa0a6] dark:text-[#9aa6bd]" />
        Assigned tickets · {ticketed.length}{" "}
        {ticketed.length === 1 ? "table" : "tables"}
      </h3>

      {/* p-1 gives the selected card's ring-offset room to draw instead of
          being clipped by the scroll container; items-start stops the grid
          stretching short cards to the tallest row. */}
      <div
        className={`${maxHeightClass} overflow-y-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
        {/* `md:grid-cols-2` appeared twice; the second was dead. */}
        <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {ticketed.map((t) => (
            <TableTicketCard
              key={t._id}
              table={t}
              isSelected={selectedTableId === t._id}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
