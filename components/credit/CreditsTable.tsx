"use client";

import { useState, useMemo, Fragment } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  CreditCard,
  History,
} from "lucide-react";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { parseNepalDateTime } from "@/components/dashboardComponents/staffDash/staffDetail/staffDetailHelpers";
import DueDateCell from "@/components/ui/DueDateCell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CreditPaymentModal from "@/components/credit/CreditPaymentModal";
import CreditPaymentHistory from "@/components/credit/CreditPaymentHistory";
import DeleteCreditModal from "@/components/invoice/modals/DeleteCreditModal";
import CreditDocumentModals, {
  type CreditDocumentAction,
} from "@/components/credit/detail/CreditDocumentModals";
import {
  archiveCredit,
  updateCreditReminderSettings,
  type Credit,
} from "@/services/apiCredit.client";
import DueDateModal from "@/components/invoice/modals/DueDateModal";
import { nepalDateString } from "@/lib/nepalDate";
import {
  DUE_DATE_FILTER_OPTIONS,
  matchesDueDateFilter,
  type DueDateFilter,
} from "@/lib/dueDateFilter";
import { FilterSelect } from "@/components/ui/FilterSelect";
import ColumnPicker, {
  readStoredColumns,
  storeColumns,
  type TableColumn,
} from "@/components/ui/ColumnPicker";

type SortConfig = { key: string; direction: "asc" | "desc" } | null;

const MIN_COLUMNS = 3;

/** Each column's width, keyed as in `creditColumns`. */
const COLUMN_WIDTHS: Record<string, string> = {
  status: "w-32",
  dueDate: "w-36",
  invoice: "w-28",
  unpaidBy: "w-40",
  grandTotal: "w-32",
  dueAmount: "w-32",
  creationDate: "w-44",
  actions: "w-20",
};

/** Relative "time ago" label: moments / min / hours / days ago. */
function timeAgo(date: Date): string {
  const sec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (sec < 60) return "moments ago";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

export default function CreditsTable({
  credits,
  actionsMode = "full",
  creditStatus,
  showStatusFilter = true,
  isLoading = false,
  error = null,
}: {
  credits: Credit[];
  /** full = every action, delete-only = only Delete, none = no Actions column */
  actionsMode?: "full" | "delete-only" | "none";
  creditStatus?: "completed" | "archived";
  showStatusFilter?: boolean;
  /** Loading/error for the query feeding `credits` â€” surfaced inside the table. */
  isLoading?: boolean;
  error?: unknown;
}) {
  /**
   * A due date only means something while payment is still expected. On a
   * settled or archived list every row would read the same shade of grey,
   * which is a column's width spent saying nothing.
   */
  const showDueDate =
    creditStatus !== "completed" && creditStatus !== "archived";

  /**
   * Which columns this variant has at all, in the order they are drawn.
   *
   * Keys match the sort keys, so hiding a column and sorting by it name the
   * same thing. Actions is locked: it is the row menu, and taking it away
   * removes what a row can do rather than what it shows.
   */
  // Declared widths, so the columns hold their place when the variant
  // changes which of them exist. Customer is left out: it takes the slack.
  const creditColumns: TableColumn[] = [
    { key: "status", label: "Status" },
    ...(showDueDate ? [{ key: "dueDate", label: "Due date" }] : []),
    { key: "invoice", label: "Invoice #" },
    { key: "customer", label: "Customer" },
    ...(showDueDate ? [{ key: "unpaidBy", label: "Unpaid by Customer" }] : []),
    { key: "grandTotal", label: "Total Credit" },
    { key: "dueAmount", label: "Amount due" },
    { key: "creationDate", label: "Date" },
    ...(actionsMode !== "none"
      ? [{ key: "actions", label: "Actions", locked: true }]
      : []),
  ];

  // Keyed per tab: the three lists do not carry the same columns, so one
  // shared preference would keep collapsing back to every column as you
  // switch between them.
  const columnsStorageKey = `rebuzz-credit-table-columns-${creditStatus ?? "ongoing"}`;
  const { currency } = useCurrency();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [dueDateFilter, setDueDateFilter] = useState<DueDateFilter>("all");
  const [sortConfig, setSortConfig] = useState<SortConfig>(null);

  // Initialiser, not an effect: reading storage in an effect renders one frame
  // with the wrong columns, and this repo's lint rules forbid it besides.
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() =>
    readStoredColumns(columnsStorageKey, creditColumns, MIN_COLUMNS),
  );

  const shownColumns = new Set(visibleColumns);
  const showColumn = (key: string) =>
    shownColumns.has(key) ||
    creditColumns.some((c) => c.key === key && c.locked);

  // The empty, loading and payment-history rows span the whole table, so this
  // has to move with whichever headers are actually rendered. It used to be a
  // hand-kept arithmetic that counted "Unpaid by Customer" as unconditional,
  // so every completed and archived list spanned one column too many.
  const colCount = creditColumns.filter((c) => showColumn(c.key)).length;

  const handleColumnsChange = (next: string[]) => {
    setVisibleColumns(next);
    storeColumns(columnsStorageKey, next);
    // Sorting by a column you can no longer see leaves the rows in an order
    // with nothing on screen to explain it.
    setSortConfig((prev) => (prev && !next.includes(prev.key) ? null : prev));
  };
  const [page, setPage] = useState(0);
  const [paymentTarget, setPaymentTarget] = useState<Credit | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false); /**
   * Which rows have their payment history open.
   *
   * One set rather than a global flag plus a single open row: those were two
   * sources of truth combined with `||`, so a row could never be closed while
   * the global switch was on â€” the row's own control had nothing it could
   * change. The switch now fills and empties this set like any other control.
   */
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [archiveTarget, setArchiveTarget] = useState<Credit | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [dueDateTarget, setDueDateTarget] = useState<Credit | null>(null);
  const [isDueDateModalOpen, setIsDueDateModalOpen] = useState(false);
  const [dueDateModalSession, setDueDateModalSession] = useState(0);
  const [savingDueDate, setSavingDueDate] = useState(false);
  // Document actions are keyed by the credit itself â€” every one of them builds
  // the credit's own document, so no invoice number is needed to open them.
  const [docTarget, setDocTarget] = useState<{
    creditId: string;
    action: CreditDocumentAction;
  } | null>(null);

  const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
  const pageSize = 10;

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await archiveCredit(archiveTarget._id);
      toast.success("Credit deleted");
      queryClient.invalidateQueries({ queryKey: ["credits"] });
      setArchiveTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete credit",
      );
    } finally {
      setArchiving(false);
    }
  };

  const handleSaveDueDate = async (settings: {
    dueDate: string;
    reminderSchedule: number[];
  }) => {
    if (!dueDateTarget?._id) return;

    setSavingDueDate(true);
    try {
      await updateCreditReminderSettings(dueDateTarget._id, settings);
      toast.success("Due date saved");
      setDueDateTarget(null);
      setIsDueDateModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["credits"] });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save the due date",
      );
    } finally {
      setSavingDueDate(false);
    }
  };

  const fmt = (v: number) =>
    formatCurrencySymbol(v, currency.symbol, currency.locale);

  // "X of Y" per customer â€” ordinal of this credit among the customer's
  // UNPAID credits (due remaining). Settled credits are excluded.
  const unpaidByCustomer = useMemo(() => {
    const byUser = new Map<string, Credit[]>();
    for (const c of credits) {
      if ((c.dueAmount ?? 0) <= 0) continue; // only unpaid credits count
      const uid = c.user?._id ?? "unknown";
      if (!byUser.has(uid)) byUser.set(uid, []);
      byUser.get(uid)!.push(c);
    }
    const map = new Map<string, { ordinal: number; total: number }>();
    for (const list of byUser.values()) {
      const ordered = [...list].sort((a, b) =>
        a.creationDate.localeCompare(b.creationDate),
      );
      ordered.forEach((c, i) =>
        map.set(c._id, { ordinal: i + 1, total: ordered.length }),
      );
    }
    return map;
  }, [credits]);

  const filtered = useMemo(() => {
    return credits.filter((c) => {
      // Applied only where the control is shown, so a filter left set on the
      // ongoing list cannot silently hide rows on a tab without the control.
      if (showDueDate && !matchesDueDateFilter(c.dueDate, dueDateFilter)) {
        return false;
      }

      const q = search.toLowerCase();
      if (!search) return true;
      const nameMatch = (c.user?.name ?? "").toLowerCase().includes(q);
      const invoiceMatch =
        c.invoiceNo != null &&
        (String(c.invoiceNo).includes(q) || `ord-${c.invoiceNo}`.includes(q));
      return nameMatch || invoiceMatch;
    });
  }, [credits, search, dueDateFilter, showDueDate]);

  const sorted = useMemo(() => {
    if (!sortConfig) return filtered;
    return [...filtered].sort((a, b) => {
      const read = (row: (typeof filtered)[number]) =>
        (row as unknown as Record<string, unknown>)[sortConfig.key];

      const aRaw = read(a);
      const bRaw = read(b);

      // Rows missing the value sink to the bottom whichever way the column is
      // sorted. Coerced to "" they would lead an ascending sort, which is
      // where the eye goes first and exactly where a credit with no due date
      // does not belong.
      const aEmpty = aRaw === null || aRaw === undefined || aRaw === "";
      const bEmpty = bRaw === null || bRaw === undefined || bRaw === "";
      if (aEmpty && bEmpty) return 0;
      if (aEmpty) return 1;
      if (bEmpty) return -1;

      const cmp = String(aRaw).localeCompare(String(bRaw), undefined, {
        numeric: true,
      });
      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = sorted.slice(page * pageSize, (page + 1) * pageSize);

  /**
   * The switch reads the rows rather than holding its own flag, so hiding one
   * row's history flips it off â€” which is the truth, and stops the switch
   * claiming everything is open while something is not.
   */
  const allExpanded =
    paged.length > 0 && paged.every((c) => expandedIds.has(c._id));

  const toggleAllHistory = () => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const c of paged) {
        if (allExpanded) next.delete(c._id);
        else next.add(c._id);
      }
      return next;
    });
  };

  const toggleHistory = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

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

  return (
    <>
      {/* Controls */}
      <div className="mb-4 mt-0 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#9aa6bd]"
          />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search by customer or invoice #..."
            className="w-full pl-9 pr-4 py-2.5 text-[13px] border border-gray-200 rounded-xl bg-white dark:bg-white/5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition dark:border-white/15"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {" "}
          <div className="flex flex-row w-full sm:w-fit items-center justify-between gap-3">
            {/* Ongoing list only, alongside the column itself — on a settled or
            archived list every row is grey and filtering by deadline sorts
            nothing worth sorting. */}
            {showDueDate && (
              <FilterSelect
                value={dueDateFilter}
                options={DUE_DATE_FILTER_OPTIONS}
                onChange={(v) => {
                  setDueDateFilter(v as DueDateFilter);
                  // Otherwise a narrower result set leaves you on a page that no
                  // longer exists, looking at an empty table.
                  setPage(0);
                }}
                className="w-full sm:w-[150px] md:w-[170px]"
              />
            )}{" "}
            <ColumnPicker
              columns={creditColumns}
              visible={visibleColumns}
              onChange={handleColumnsChange}
              minVisible={MIN_COLUMNS}
              className="w-full sm:w-[150px] md:w-[170px]"
            />
          </div>
          {showStatusFilter && (
            <button
              type="button"
              role="switch"
              aria-checked={allExpanded}
              onClick={toggleAllHistory}
              className="inline-flex  w-full sm:w-fit items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border border-gray-200 bg-white dark:bg-white/5 transition-colors hover:bg-gray-50 cursor-pointer dark:hover:bg-white/5 dark:border-white/15"
            >
              <span
                className={`text-[13px] flex flex-row  items-center gap-2.5 font-medium transition-colors ${
                  allExpanded
                    ? "text-blue-700 dark:text-blue-300"
                    : "text-gray-600 dark:text-[#a9b4c7]"
                }`}
              >
                <History
                  size={14}
                  className={`transition-colors ${
                    allExpanded
                      ? "text-blue-600 dark:text-blue-300"
                      : "text-gray-400 dark:text-[#9aa6bd]"
                  }`}
                />
                <span>
                  {" "}
                  {allExpanded
                    ? "Hide payment history"
                    : "View payment history"}
                </span>
              </span>

              {/* Toggle switch */}
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  allExpanded ? "bg-blue-600" : "bg-gray-300 dark:bg-white/20"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                    allExpanded ? "translate-x-[19px]" : "translate-x-[3px]"
                  }`}
                />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] dark:bg-transparent">
        <table
          className="w-full table-fixed text-sm"
          // Scales with what is actually shown. A fixed floor sized for every
          // column left a horizontal scrollbar over empty space once a few
          // were hidden.
          style={{ minWidth: `${Math.max(640, colCount * 150)}px` }}
        >
          {/* Built from the visible columns, in the same order the header
              draws them, so hiding one drops its track with it. Customer
              carries no width: it takes the slack. */}
          <colgroup>
            {creditColumns
              .filter((column) => showColumn(column.key))
              .map((column) => (
                <col key={column.key} className={COLUMN_WIDTHS[column.key]} />
              ))}
          </colgroup>
          <thead>
            <tr className="border-b text-[11px] tracking-wider border-[#e8eaed] dark:border-white/10 text-[#5f6368] dark:text-[#a9b4c7]">
              {showColumn("status") && (
                <th className="text-left pb-3 pt-3 px-4 font-normal">Status</th>
              )}
              {/* Second, right after status: on an ongoing list what is owed
                  and when reads as one thought, and the created date matters
                  less than the deadline. */}
              {showDueDate && showColumn("dueDate") && (
                <th
                  className="text-left pb-3 pt-3 px-4 font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]"
                  onClick={() => toggleSort("dueDate")}
                >
                  <span className="flex items-center gap-1">
                    Due date {SortIcon({ colKey: "dueDate" })}
                  </span>
                </th>
              )}

              {showColumn("invoice") && (
                <th className="text-left pb-3 pt-3 px-4 font-normal">
                  Invoice #
                </th>
              )}
              {showColumn("customer") && (
                <th className="text-left pb-3 pt-3 px-4 font-normal">
                  Customer
                </th>
              )}
              {showDueDate && showColumn("unpaidBy") && (
                <th className="text-center pb-3 pt-3 px-4 font-normal">
                  Unpaid by Customer
                </th>
              )}
              {showColumn("grandTotal") && (
                <th
                  className="text-right pb-3 pt-3 px-4 font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]"
                  onClick={() => toggleSort("grandTotal")}
                >
                  <span className="flex items-center justify-end gap-1">
                    Total Credit {SortIcon({ colKey: "grandTotal" })}
                  </span>
                </th>
              )}
              {showColumn("dueAmount") && (
                <th
                  className="text-right pb-3 pt-3 px-4 font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]"
                  onClick={() => toggleSort("dueAmount")}
                >
                  <span className="flex items-center justify-end gap-1">
                    Amount due {SortIcon({ colKey: "dueAmount" })}
                  </span>
                </th>
              )}
              {showColumn("creationDate") && (
                <th
                  className="text-right pb-3 pt-3 px-4 font-normal cursor-pointer select-none hover:text-gray-600 dark:hover:text-[#e8ecf4]"
                  onClick={() => toggleSort("creationDate")}
                >
                  <span className="flex items-center justify-end gap-1">
                    Date / Time {SortIcon({ colKey: "creationDate" })}
                  </span>
                </th>
              )}
              {actionsMode !== "none" && (
                <th className="text-right pb-3 pt-3 px-4 font-normal">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={colCount} className="text-center py-12">
                  <span className="inline-flex items-center gap-2 text-sm text-gray-400 dark:text-[#9aa6bd]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading credits...
                  </span>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="text-center py-12 text-sm text-red-500 dark:text-red-300"
                >
                  {error instanceof Error
                    ? error.message
                    : "Failed to load credits"}
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="text-center py-2 text-sm text-gray-400 dark:text-[#9aa6bd]"
                >
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3 dark:bg-white/10">
                      <CreditCard
                        size={24}
                        className="text-gray-500 dark:text-[#9aa6bd]"
                      />
                    </div>
                    <p className="text-sm font-medium text-gray-500 dark:text-[#9aa6bd]">
                      No credits found
                    </p>
                    <p className="text-xs text-gray-400 mt-1 dark:text-[#9aa6bd]">
                      Customer credit records will appear here.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paged.map((c) => {
                const cleared = (c.dueAmount ?? 0) <= 0;
                const ubc = unpaidByCustomer.get(c._id);
                const isExpanded = expandedIds.has(c._id);
                return (
                  <Fragment key={c._id}>
                    <tr
                      onClick={() =>
                        c.status !== "archived" &&
                        router.push(`/records/credits/${c._id}`)
                      }
                      className={`${isExpanded ? "" : "border-b border-gray-50 dark:border-white/5 "}last:border-0 hover:bg-gray-50 transition-colors ${c.status !== "archived" ? "cursor-pointer" : ""} dark:hover:bg-white/5`}
                    >
                      {/* Status */}
                      {showColumn("status") && (
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-semibold border tracking-wide capitalize relative overflow-hidden ${
                              c.status === "archived"
                                ? "text-gray-600 border-gray-300 dark:border-white/20 dark:text-[#a9b4c7]"
                                : cleared
                                  ? "text-green-700 border-green-200 dark:border-emerald-400/25 dark:text-emerald-300"
                                  : "text-red-700 border-red-200 dark:border-red-400/25 dark:text-red-300"
                            }`}
                            style={
                              c.status === "archived"
                                ? {
                                    backgroundImage:
                                      "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(156, 163, 175, 0.2) 2px, rgba(156, 163, 175, 0.2) 4px)",
                                    backgroundColor: "rgba(156, 163, 175, 0.3)",
                                  }
                                : cleared
                                  ? {
                                      backgroundImage:
                                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(134, 239, 172, 0.2) 2px, rgba(134, 239, 172, 0.2) 4px)",
                                      backgroundColor:
                                        "rgba(134, 239, 172, 0.3)",
                                    }
                                  : {
                                      backgroundImage:
                                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(252, 165, 165, 0.2) 2px, rgba(252, 165, 165, 0.2) 4px)",
                                      backgroundColor:
                                        "rgba(252, 165, 165, 0.3)",
                                    }
                            }
                          >
                            {cleared && c.status === "completed"
                              ? "Paid"
                              : c.status === "archived"
                                ? "Archived"
                                : c.status === "ongoing" && "Ongoing"}
                          </span>
                        </td>
                      )}

                      {/* Due date */}
                      {showDueDate && showColumn("dueDate") && (
                        <td className="py-3.5 px-4">
                          <DueDateCell
                            dueDate={c.dueDate}
                            // A cleared credit owes nothing, so a passed date
                            // on it is history rather than a warning.
                            settled={cleared}
                          />
                        </td>
                      )}

                      {/* Invoice Number */}
                      {showColumn("invoice") && (
                        <td className="py-3.5 px-4">
                          <span className="text-xs block font-medium text-[#3c4043] dark:text-[#e8ecf4]">
                            {c.invoiceNo ? `ORD-${c.invoiceNo}` : "—"}
                          </span>
                          {(() => {
                            const d = parseNepalDateTime(c.creationDate);
                            return d ? (
                              <span className="text-[11px]  text-[#9aa0a6] dark:text-[#9aa6bd]">
                                {timeAgo(d)}
                              </span>
                            ) : null;
                          })()}
                        </td>
                      )}

                      {/* Customer */}
                      {showColumn("customer") && (
                        <td className="py-3.5 px-4 text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                          {c.user?.name ?? "—"}
                        </td>
                      )}

                      {/* Unpaid by customer (hidden for completed/archived) */}
                      {showDueDate && showColumn("unpaidBy") && (
                        <td className="py-3.5 px-4 text-xs text-center  text-[#9aa0a6] dark:text-[#9aa6bd]">
                          {!cleared &&
                          !(c.status === "archived") &&
                          ubc &&
                          ubc.total > 1
                            ? `${ubc.ordinal} of ${ubc.total}`
                            : ""}
                        </td>
                      )}
                      {/* Total Credit */}
                      {showColumn("grandTotal") && (
                        <td className="py-3.5 px-5 text-[13px] text-right tracking-wide font-medium  text-[#3c4043] dark:text-[#e8ecf4]">
                          {fmt(c.grandTotal ?? 0)}
                        </td>
                      )}

                      {/* Amount due */}
                      {showColumn("dueAmount") && (
                        <td className="py-3.5 px-5  text-[13px] text-right tracking-wide font-medium text-red-900 dark:text-red-200">
                          {fmt(c.dueAmount ?? 0)}
                        </td>
                      )}

                      {/* Date */}
                      {showColumn("creationDate") && (
                        <td className="py-3.5 px-4 text-right">
                          {(() => {
                            const d = parseNepalDateTime(c.creationDate);
                            // console.log("invoiceDate", d, c.creationDate);
                            return d ? (
                              <div>
                                <span className=" tracking-wide text-xs block text-[#3c4043] dark:text-[#e8ecf4]">
                                  {d.toLocaleTimeString("en-US", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    hour12: false,
                                  })}
                                  <span className="text-[10px] font-normal  text-[#9aa0a6] dark:text-[#9aa6bd]">
                                    {"  "}[{" "}
                                    {d.toLocaleTimeString("en-US", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      hour12: true,
                                    })}{" "}
                                    ]
                                  </span>
                                </span>
                                <span className="text-[11px]  text-[#9aa0a6] dark:text-[#9aa6bd]">
                                  {d.toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })}
                                </span>
                              </div>
                            ) : (
                              <span className="text-gray-400 dark:text-[#9aa6bd]">
                                —
                              </span>
                            );
                          })()}
                        </td>
                      )}

                      {/* Actions */}
                      {actionsMode !== "none" && (
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  onClick={(e) => e.stopPropagation()}
                                  title="Actions"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-blue-500 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors dark:hover:bg-blue-400/15 dark:text-blue-300"
                                >
                                  <ChevronDown className="h-4 w-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-44 rounded-xl p-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {actionsMode === "full" && (
                                  <>
                                    {/* View */}
                                    <DropdownMenuItem
                                      className="rounded-lg cursor-pointer"
                                      onSelect={() =>
                                        router.push(`/records/credits/${c._id}`)
                                      }
                                    >
                                      View
                                    </DropdownMenuItem>

                                    {/* View payment history */}
                                    <DropdownMenuItem
                                      className="rounded-lg cursor-pointer"
                                      onSelect={() => toggleHistory(c._id)}
                                    >
                                      {isExpanded
                                        ? "Hide payment history"
                                        : "View payment history"}
                                    </DropdownMenuItem>

                                    {/* Edit Credited Invoice â€” the credit's own
                                        edit route, so no invoice-number lookup
                                        is needed to get there. Hidden on the
                                        archived and completed tables for the
                                        same reason the detail page hides it:
                                        a settled credit is a record, not a
                                        draft. */}
                                    {!cleared &&
                                      creditStatus !== "completed" &&
                                      creditStatus !== "archived" && (
                                        <DropdownMenuItem
                                          className="rounded-lg cursor-pointer"
                                          onSelect={() =>
                                            router.push(
                                              `/records/credits/${c._id}/edit`,
                                            )
                                          }
                                        >
                                          Edit
                                        </DropdownMenuItem>
                                      )}

                                    {/* Set due date — ongoing credits only.
                                        A settled or archived credit is owed
                                        nothing, so a deadline on it would
                                        schedule reminders for a debt that no
                                        longer exists. `showDueDate` is the
                                        same test the column uses, so the
                                        action and the column appear together
                                        or not at all. */}
                                    {showDueDate && !cleared && (
                                      <DropdownMenuItem
                                        className="rounded-lg cursor-pointer"
                                        onSelect={() => {
                                          setDueDateTarget(c);
                                          setDueDateModalSession(
                                            (prev) => prev + 1,
                                          );
                                          setIsDueDateModalOpen(true);
                                        }}
                                      >
                                        {c.dueDate
                                          ? "Edit due date"
                                          : "Set due date"}
                                      </DropdownMenuItem>
                                    )}

                                    {!cleared && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          className="rounded-lg cursor-pointer"
                                          onSelect={() => {
                                            setPaymentTarget(c);
                                            setIsPaymentModalOpen(true);
                                          }}
                                        >
                                          Record payment
                                        </DropdownMenuItem>
                                      </>
                                    )}

                                    {/* Send / email the credit invoice */}
                                    <DropdownMenuItem
                                      className="rounded-lg cursor-pointer"
                                      onSelect={() => {
                                        setDocTarget({
                                          creditId: c._id,
                                          action: "send",
                                        });
                                        setIsDocumentModalOpen(true);
                                      }}
                                    >
                                      Send credit invoice
                                    </DropdownMenuItem>

                                    <DropdownMenuSeparator />

                                    {/* Export as PDF */}
                                    <DropdownMenuItem
                                      className="rounded-lg cursor-pointer"
                                      onSelect={() => {
                                        setDocTarget({
                                          creditId: c._id,
                                          action: "export",
                                        });
                                        setIsDocumentModalOpen(true);
                                      }}
                                    >
                                      Export as PDF
                                    </DropdownMenuItem>

                                    {/* Print */}
                                    <DropdownMenuItem
                                      className="rounded-lg cursor-pointer"
                                      onSelect={() => {
                                        setDocTarget({
                                          creditId: c._id,
                                          action: "print",
                                        });
                                        setIsDocumentModalOpen(true);
                                      }}
                                    >
                                      Print
                                    </DropdownMenuItem>

                                    <DropdownMenuSeparator />
                                  </>
                                )}

                                {/* Delete */}
                                <DropdownMenuItem
                                  className="flex items-center gap-2 px-2 py-2 cursor-pointer rounded-lg text-red-500 focus:bg-red-50 focus:text-red-600 text-sm dark:text-red-300 dark:hover:bg-red-400/10 dark:focus:text-red-300 dark:focus:bg-red-400/10"
                                  onSelect={() => setArchiveTarget(c)}
                                >
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      )}
                    </tr>

                    {isExpanded && (
                      <tr className=" border-b border-gray-300 dark:border-white/20">
                        <td colSpan={colCount} className="px-4 pb-3">
                          <CreditPaymentHistory creditId={c._id} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100 dark:border-white/10">
        <button
          onClick={() => setPage(Math.max(0, page - 1))}
          disabled={page === 0}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-medium transition-colors ${
            page === 0
              ? "text-gray-300 cursor-not-allowed dark:text-[#6b7588]"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:text-[#a9b4c7]"
          }`}
        >
          <ChevronLeft size={14} />
          Previous
        </button>

        <span className="text-[10px] sm:text-xs text-gray-400 font-medium dark:text-[#9aa6bd]">
          Page {page + 1} of {totalPages} · {sorted.length} credits
        </span>

        <button
          onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
          disabled={page >= totalPages - 1}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-medium transition-colors ${
            page >= totalPages - 1
              ? "text-gray-300 cursor-not-allowed dark:text-[#6b7588]"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:text-[#a9b4c7]"
          }`}
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Record Payment Modal */}
      <CreditPaymentModal
        open={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        credit={paymentTarget}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["credits"] });

          if (paymentTarget?._id) {
            queryClient.invalidateQueries({
              queryKey: ["credit-payment-history", paymentTarget._id],
            });

            queryClient.invalidateQueries({
              queryKey: ["credit-detail-by-id", paymentTarget._id],
            });
          }
        }}
      />

      {/* Send / export / print â€” the credit's own documents, the same ones the
          credit detail page produces. */}
      <CreditDocumentModals
        creditId={docTarget?.creditId ?? null}
        action={docTarget?.action ?? null}
        open={isDocumentModalOpen}
        onClose={() => setDocTarget(null)}
      />

      {/* Delete (archive) confirmation */}
      <DeleteCreditModal
        open={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        credit={archiveTarget}
        isArchiving={archiving}
        onConfirm={handleArchive}
      />

      {/* Mounted on demand so the form always opens on the row's own saved
          values — see the note in the modal. */}
      {/* {dueDateTarget && ( */}
      <DueDateModal
        key={dueDateModalSession}
        open={isDueDateModalOpen}
        onClose={() => setIsDueDateModalOpen(false)}
        invoiceNo={dueDateTarget?.invoiceNo}
        dueDate={dueDateTarget ? nepalDateString(dueDateTarget.dueDate) : null}
        reminderSchedule={dueDateTarget?.reminderSchedule ?? []}
        isSaving={savingDueDate}
        onSubmit={handleSaveDueDate}
      />
      {/* )} */}
    </>
  );
}
