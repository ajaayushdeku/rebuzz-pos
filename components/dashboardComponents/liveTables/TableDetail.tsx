"use client";

import { useRef, useState } from "react";
import {
  DollarSign,
  Clock,
  Users,
  Ticket,
  Loader2,
  Armchair,
  ClipboardList,
} from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import type { LiveTable } from "@/lib/mockData/mock-live-tables";
import { fmtMinutes } from "@/lib/mockData/mock-live-tables";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { useTableTicket } from "@/hooks/useTableTicket";

type OrderRow = {
  name: string;
  qty: number;
  price: number;
  status: "served" | "pending" | "preparing";
};

const STATUS_BADGE: Record<string, string> = {
  occupied:
    "border border-blue-200 bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:border-blue-400/25 dark:text-[#a8c4ee]",
  free: "border border-green-200 bg-green-50 text-green-700 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-300",
};

const ITEM_STATUS_BADGE: Record<string, string> = {
  served:
    "border border-green-200 bg-green-50 text-green-700 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-300",
  pending:
    "border border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:border-amber-400/25 dark:text-amber-300",
  preparing:
    "border border-blue-200 bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:border-blue-400/25 dark:text-[#a8c4ee]",
};

interface TableDetailProps {
  /** Null closes the modal — the page holds the "which table" state. */
  table: LiveTable | null;
  open: boolean;
  onClose: () => void;
}

export default function TableDetail({
  table: incomingTable,
  open,
  onClose,
}: TableDetailProps) {
  const { currency } = useCurrency();

  const retainedTable = useRef<LiveTable | null>(incomingTable);
  if (incomingTable) retainedTable.current = incomingTable;
  const table = incomingTable ?? retainedTable.current;

  // Occupied tables carry an open ticket — fetch its live details.
  const invoiceNo = open ? (table?.currentTicket?.invoice ?? null) : null;
  const { data: ticket, isLoading: ticketLoading } = useTableTicket(invoiceNo);

  // Capture "now" once at mount via a lazy initializer so render stays pure.
  const [nowMs] = useState(() => Date.now());

  // Hooks must run before this — the early return has to come after them.
  if (!table) return null;

  const statusLabel =
    table.status.charAt(0).toUpperCase() + table.status.slice(1);
  // Treat any table with an open ticket as active so its live stats (bill, time
  // seated, order) render — matching what the floor-plan nodes already show.
  const isActive = table.status === "occupied" || !!table.currentTicket;

  // Prefer live ticket data; fall back to the table's own (derived) values.
  const ticketOrders: OrderRow[] = (ticket?.items ?? []).flatMap((group) =>
    (group.item ?? []).map((i) => ({
      name: i.productName,
      qty: i.quantity,
      price: i.unitPrice,
      status: "pending" as const,
    })),
  );
  const orders: OrderRow[] = ticket ? ticketOrders : (table.orders ?? []);

  const currentBill = ticket?.grandTotal ?? table.bill ?? 0;
  const ticketNumber = ticket?.invoice ?? table.currentTicket?.invoice;
  const lineTotal = orders.reduce((s, o) => s + o.price * o.qty, 0);
  const total = ticket ? currentBill : lineTotal;
  // Total number of products across the order (sum of quantities, not types).
  const totalItems = orders.reduce((s, o) => s + o.qty, 0);

  // Tax: each item's `taxAmount` is per single unit, so multiply by quantity
  // and sum across every taxable item in the ticket.
  const taxAmount = (ticket?.items ?? []).reduce(
    (groupSum, group) =>
      groupSum +
      (group.item ?? []).reduce(
        (sum, i) => sum + (i.taxApplied ? i.taxAmount * i.quantity : 0),
        0,
      ),
    0,
  );

  const seatedMinutes = ticket?.createdAt
    ? Math.max(
        0,
        Math.round((nowMs - new Date(ticket.createdAt).getTime()) / 60000),
      )
    : table.seatedMinutes;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      variant="drawer"
      title={table.name || `Table ${table.id}`}
      subtitle={`${table.zone.charAt(0).toUpperCase()}${table.zone.slice(1)} · ${table.capacity} seats`}
      icon={Armchair}
      iconColor="text-blue-600 dark:text-[#7ba2e3]"
      iconBgColor="bg-blue-50 dark:bg-blue-400/10"
      maxWidth="max-w-2xl"
    >
      {/* ── 4 stat cards ── */}
      {isActive && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
          {[
            {
              icon: DollarSign,
              iconClass:
                "bg-green-50 text-green-600 dark:bg-emerald-400/10 dark:text-emerald-400",
              accentClass: "bg-emerald-500",
              surfaceClass:
                "from-emerald-50/60 via-white to-white dark:from-emerald-400/[0.08] dark:via-[#161d2e] dark:to-[#161d2e]",
              label: "Current bill",
              value: formatCurrencySymbol(
                currentBill,
                currency.symbol,
                currency.locale,
              ),
            },
            {
              icon: Clock,
              iconClass:
                "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-[#7ba2e3]",
              accentClass: "bg-blue-500",
              surfaceClass:
                "from-blue-50/60 via-white to-white dark:from-blue-400/[0.08] dark:via-[#161d2e] dark:to-[#161d2e]",
              label: "Time seated",
              value: fmtMinutes(seatedMinutes ?? 0),
            },
            {
              icon: Users,
              iconClass:
                "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-400",
              accentClass: "bg-violet-500",
              surfaceClass:
                "from-violet-50/60 via-white to-white dark:from-violet-400/[0.08] dark:via-[#161d2e] dark:to-[#161d2e]",
              label: "Seats",
              value: `${table.capacity}`,
            },
            {
              icon: Ticket,
              iconClass:
                "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-400",
              accentClass: "bg-amber-500",
              surfaceClass:
                "from-amber-50/60 via-white to-white dark:from-amber-400/[0.08] dark:via-[#161d2e] dark:to-[#161d2e]",
              label: "Ticket",
              value: ticketNumber ? `ORD-${ticketNumber}` : "—",
            },
          ].map(
            ({ icon: Icon, iconClass, accentClass, surfaceClass, label, value }) => (
              <div
                key={label}
                className={`relative min-w-0 overflow-hidden rounded-xl border border-[#e3e8ef] bg-gradient-to-br ${surfaceClass} px-3.5 py-3.5 shadow-sm shadow-slate-900/[0.025] dark:border-white/10`}
              >
                <span
                  className={`absolute inset-y-3 left-0 w-[3px] rounded-r-full ${accentClass}`}
                  aria-hidden="true"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8791a1] dark:text-[#9aa6bd]">
                    {label}
                  </p>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-current/15 ${iconClass}`}
                  >
                    <Icon size={15} strokeWidth={2} />
                  </span>
                </div>
                <p className="mt-2 truncate text-[15px] font-semibold tracking-tight tabular-nums text-[#303b4c] dark:text-[#e8ecf4] sm:text-base">
                  {value}
                </p>
              </div>
            ),
          )}
        </div>
      )}

      {/* ── Order details ── */}
      {isActive && ticketLoading && orders.length === 0 && (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-[#9aa0a6] dark:text-[#9aa6bd]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading order…
        </div>
      )}

      {orders.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-blue-600 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-[#7ba2e3]">
                <ClipboardList size={16} />
              </span>
              <p className="text-[13px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
                Order details
              </p>
            </div>
            <p className="text-xs tabular-nums text-[#9aa0a6] dark:text-[#9aa6bd]">
              {totalItems} items
            </p>
          </div>

          <div className="space-y-2">
            {orders.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 border-b py-2.5 last:border-0 border-[#e8eaed] dark:border-white/10"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs tabular-nums text-[#9aa0a6] dark:text-[#9aa6bd]">
                    {item.qty}×
                  </span>
                  <span className="text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                    {item.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] capitalize ${ITEM_STATUS_BADGE[item.status]}`}
                  >
                    {item.status}
                  </span>
                </div>
                <span className="text-[13px] font-medium tabular-nums text-[#3c4043] dark:text-[#e8ecf4]">
                  {formatCurrencySymbol(
                    item.price * item.qty,
                    currency.symbol,
                    currency.locale,
                  )}
                </span>
              </div>
            ))}
          </div>

          {/* Tax + Total */}
          <div className="mt-1 space-y-1.5 border-t pt-3 border-[#e8eaed] dark:border-white/10">
            {ticket && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#5f6368] dark:text-[#a9b4c7]">Tax</span>
                <span className="tabular-nums text-[#3c4043] dark:text-[#e8ecf4]">
                  {formatCurrencySymbol(
                    taxAmount,
                    currency.symbol,
                    currency.locale,
                  )}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-[#5f6368] dark:text-[#a9b4c7]">
                Total
              </span>
              <span className="text-base font-semibold tabular-nums text-[#1e8e3e] dark:text-[#10b981]">
                {formatCurrencySymbol(total, currency.symbol, currency.locale)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Empty state for non-active tables */}
      {!isActive && (
        <div className="flex flex-col items-center justify-center py-6">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <Armchair
              size={24}
              className="text-[#9aa0a6] dark:text-[#9aa6bd]"
            />
          </div>
          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            Free table
          </p>

          <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            {table.status === "free" && "This table is available for seating."}
          </p>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between border-t pt-4 border-[#e8eaed] dark:border-white/10">
        <span className="text-[13px] text-[#5f6368] dark:text-[#a9b4c7]">
          Table status
        </span>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] ${STATUS_BADGE[table.status]}`}
        >
          {statusLabel}
        </span>
      </div>
    </ModalShell>
  );
}
