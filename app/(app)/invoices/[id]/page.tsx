"use client";

import toast from "react-hot-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";

import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  Circle,
  CreditCard,
  Eye,
  EyeOff,
  Mail,
  Plus,
  Send,
  FileText,
  ReceiptText,
  FileCheck,
  MoreHorizontal,
  X,
} from "lucide-react";

import { useBusiness } from "@/hooks/useBusiness";
import {
  getTicketByInvoice,
  updateReminderSettings,
} from "@/services/apiTicket.client";
import {
  archiveCredit,
  deleteCreditPayment,
  moveInvoiceToCredit,
  sendCreditReminder,
  type CreditPayment,
} from "@/services/apiCredit.client";
import { useInvoiceCredit } from "@/components/invoice/modals/useInvoiceTicket";
import { getTransactionDetail } from "@/services/dashboardServices/apiTransactionClient";
import RefundModal from "@/components/dashboardComponents/orderHistory/RefundModal";
import type { Transaction } from "@/components/dashboardComponents/orderHistory/transaction-columns";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrency } from "@/providers/CurrencyContext";
import InvoicePreview from "@/components/invoice/InvoicePreview";
import RecordPaymentModal from "@/components/invoice/modals/RecordPaymentModal";
import SendInvoiceModal from "@/components/invoice/modals/SendInvoiceModal";
import EmailInvoiceModal from "@/components/invoice/modals/EmailInvoiceModal";
import ExportPdfModal from "@/components/invoice/modals/ExportPdfModal";
import PrintInvoiceModal from "@/components/invoice/modals/PrintInvoiceModal";
import CustomerPreviewModal from "@/components/invoice/modals/CustomerPreviewModal";
import CreditPaymentModal from "@/components/credit/CreditPaymentModal";
import SendReminderModal from "@/components/invoice/modals/SendReminderModal";
import DeleteCreditModal from "@/components/invoice/modals/DeleteCreditModal";
import RemovePaymentModal from "@/components/invoice/modals/RemovePaymentModal";
import EditPaymentModal from "@/components/invoice/modals/EditPaymentModal";
import DeleteInvoiceModal from "@/components/invoice/modals/DeleteInvoiceModal";
import MoveToCreditModal from "@/components/invoice/modals/MoveToCreditModal";
import DueDateModal, {
  reminderLabel,
} from "@/components/invoice/modals/DueDateModal";
import { formatAmount, formatCurrencySymbol } from "@/utils/helper";
import {
  daysFromNepalToday,
  formatNepalDateTime,
  nepalDateString,
} from "@/lib/nepalDate";
import InvoiceDetailSkeleton from "@/components/invoice/InvoiceDetailSkeleton";

type InvoiceTypeKey = "proforma" | "invoice" | "tax";

const INVOICE_TABS: Array<{
  key: InvoiceTypeKey;
  label: string;
  icon: typeof FileText;
}> = [
  { key: "proforma", label: "Proforma", icon: FileText },
  { key: "invoice", label: "Regular Invoice", icon: ReceiptText },
  { key: "tax", label: "Tax Invoice", icon: FileCheck },
];

const InvoiceDetailPage = () => {
  const { id } = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { currency } = useCurrency();
  const { data: business } = useBusiness();

  const [invoiceType, setInvoiceType] = useState<
    "proforma" | "invoice" | "tax"
  >("proforma");

  // Whether the business PAN shows on the previewed documents.
  const [showPan, setShowPan] = useState(true);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isSendInvoiceModalOpen, setIsSendInvoiceModalOpen] = useState(false);
  const [isExportPdfOpen, setIsExportPdfOpen] = useState(false);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [isCustomerPreviewOpen, setIsCustomerPreviewOpen] = useState(false);
  const [isMoveToCreditOpen, setIsMoveToCreditOpen] = useState(false);
  const [movingToCredit, setMovingToCredit] = useState(false);
  const [isCreditPaymentOpen, setIsCreditPaymentOpen] = useState(false);
  const [isEmailInvoiceOpen, setIsEmailInvoiceOpen] = useState(false);
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [isDueDateOpen, setIsDueDateOpen] = useState(false);
  const [savingDueDate, setSavingDueDate] = useState(false);
  const [reminderMessage, setReminderMessage] = useState("");
  const [sendingReminder, setSendingReminder] = useState(false);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [isRefunding, setIsRefunding] = useState(false);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(
    null,
  );
  const [showMobileActions, setShowMobileActions] = useState(false);
  const [paymentToRemove, setPaymentToRemove] = useState<{
    _id: string;
    paymentAmount?: number;
    paymentMethod?: string;
    paymentDate?: string;
  } | null>(null);
  const [paymentToEdit, setPaymentToEdit] = useState<CreditPayment | null>(
    null,
  );
  const [isEditPaymentOpen, setIsEditPaymentOpen] = useState(false);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["ticket", id],
    queryFn: () => getTicketByInvoice(id as string),
    enabled: !!id,
  });
  const invoice = data?.data?.Tickets;

  // Detect whether this invoice was ever a credit invoice (ongoing OR since
  // fully paid) and load its full detail — independent of paidStatus or entry
  // point. Drives the amount due / payment sections, the payment history and
  // the Record Payment modal.
  const { detail: creditDetail } = useInvoiceCredit(
    invoice,
    invoice?.invoice != null,
  );
  const creditForInvoice = creditDetail?.credit ?? null;

  const { data: customerData, isLoading: isCustomerLoading } = useQuery({
    queryKey: ["customer-lookup", invoice?.customerEmail, invoice?.phoneNumber],
    queryFn: async () => {
      const creditUser = creditForInvoice?.user as
        | { phone?: string }
        | undefined;
      const identifier =
        invoice?.customerEmail || creditUser?.phone || invoice?.phoneNumber;
      if (!identifier) return null;

      // const query = invoice.phoneNumber
      //   ? `phone=${invoice.phoneNumber}`
      //   : `email=${invoice.customerEmail}`;
      const query = `email=${invoice.customerEmail}`;
      const response = await fetch(`/api/customers/lookup?${query}`);
      const result = await response.json();
      return result?.data?.users?.[0] || null;
    },
    enabled: !!invoice,
  });

  const customerProfile = customerData;

  /**
   * A bill only exists once the invoice has been through the till, so asking
   * for one on an unpaid or still-outstanding credited invoice is a guaranteed
   * 404. Refunded invoices keep theirs — the bill is what carries the refund.
   */
  const hasBill =
    invoice?.paidStatus === "paid" || invoice?.paidStatus === "refunded";

  const { data: billDataQuery } = useQuery({
    queryKey: ["bill-detail", invoice?.invoice],
    queryFn: () => getTransactionDetail(invoice!.invoice),
    enabled: !!invoice?.invoice && hasBill,
    retry: false,
  });
  const displayBillData = billDataQuery ?? null;

  // ── Send Reminder (resend) — reused by the invoice list too ──────────────
  const handleResendInvoice = async (invoiceTypeToSend?: string) => {
    const ticketId = invoice.invoice;

    if (!ticketId) {
      toast.error("Invoice ID is missing");
      return;
    }

    const url = invoiceTypeToSend
      ? `/api/tickets/${ticketId}/send?type=${invoiceTypeToSend}`
      : `/api/tickets/${ticketId}/send`;

    const sendPromise = fetch(url, {
      method: "POST",
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok || data.status === "fail") {
        throw new Error(data.message || "Failed to send");
      }
      return data;
    });

    toast.promise(sendPromise, {
      loading: "Sending invoice reminder...",
      success: () => {
        queryClient.invalidateQueries({ queryKey: ["ticket", id] });
        return "Reminder sent successfully!";
      },
      error: (err) => `${err.message}`,
    });
  };

  // "Send reminder" — always opens the modal to compose the message, whether
  // the invoice is credited or not.
  const handleSendReminder = () => {
    const due = creditForInvoice
      ? (creditForInvoice.dueAmount ?? 0)
      : Number(invoice.grandTotal ?? 0);
    setReminderMessage(
      `Reminder: ${formatCurrencySymbol(due, currency.symbol, currency.locale)} Due Amount`,
    );
    setIsReminderOpen(true);
  };

  const handleSubmitReminder = async () => {
    if (!reminderMessage.trim()) {
      toast.error("Enter a reminder message");
      return;
    }

    // Credited invoices send a composed reminder via the credit API.
    if (creditForInvoice?._id) {
      setSendingReminder(true);
      try {
        await sendCreditReminder(creditForInvoice._id, {
          currencyType: currency.symbol,
          message: reminderMessage.trim(),
        });
        toast.success("Reminder sent successfully!");
        setIsReminderOpen(false);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to send reminder",
        );
      } finally {
        setSendingReminder(false);
      }
      return;
    }

    // Non-credited invoices fall back to the normal invoice resend.
    setSendingReminder(true);
    try {
      await handleResendInvoice();
      setIsReminderOpen(false);
    } finally {
      setSendingReminder(false);
    }
  };

  const handleSaveDueDate = async (settings: {
    dueDate: string;
    reminderSchedule: number[];
  }) => {
    const ticketId = invoice?.invoice;
    if (ticketId == null) {
      toast.error("Invoice ID is missing");
      return;
    }

    setSavingDueDate(true);
    try {
      await updateReminderSettings(ticketId, settings);
      toast.success("Due date saved");
      setIsDueDateOpen(false);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save the due date",
      );
    } finally {
      setSavingDueDate(false);
    }
  };

  const handleChargeCard = () => {
    toast("Opening payment form...");
  };

  const handleEditInvoice = () => {
    router.push(`/invoices/${id}/edit`);
  };

  const handleDeleteInvoice = async () => {
    const ticketId = invoice.invoice;

    if (!ticketId) {
      toast.error("Invoice ID is missing");
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/delete`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || data.status === "fail") {
        throw new Error(data.message || "Failed to delete invoice");
      }
      toast.success("Invoice deleted successfully!");
      setIsDeleteModalOpen(false);
      router.push(`/invoices/`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete invoice",
      );
      setIsDeleteModalOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRefundInvoice = async () => {
    const ticketId = invoice.invoice;

    if (!ticketId) {
      toast.error("Invoice ID is missing");
      return;
    }

    setIsRefunding(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/refund`, {
        method: "POST",
      });
      const result = await res.json();

      if (!res.ok || result.status !== "success") {
        throw new Error(result.message || "Refund failed");
      }

      toast.success(
        `Order ${invoice.ticketName || "Invoice"} refunded successfully`,
      );
      setIsRefundModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to refund transaction",
      );
      setIsRefundModalOpen(false);
    } finally {
      setIsRefunding(false);
    }
  };

  const handleRemovePayment = async (paymentId: string) => {
    if (!creditForInvoice?._id) {
      toast.error("Credit not found for this invoice");
      return;
    }
    setPaymentToRemove(null);
    setDeletingPaymentId(paymentId);
    try {
      await deleteCreditPayment(creditForInvoice._id, paymentId);
      toast.success("Payment removed");
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
      queryClient.invalidateQueries({ queryKey: ["credits"] });
      queryClient.invalidateQueries({ queryKey: ["credits", "completed"] });
      queryClient.invalidateQueries({
        queryKey: ["credit-detail-by-id", creditForInvoice._id],
      });
      queryClient.invalidateQueries({
        queryKey: ["credit-payment-history", creditForInvoice._id],
      });
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove payment",
      );
    } finally {
      setDeletingPaymentId(null);
    }
  };

  const handleArchiveCredit = async () => {
    if (!creditForInvoice?._id) {
      toast.error("Credit not found for this invoice");
      return;
    }

    setIsArchiving(true);
    try {
      await archiveCredit(creditForInvoice._id);
      toast.success("Credit deleted");
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
      queryClient.invalidateQueries({ queryKey: ["credits"] });
      queryClient.invalidateQueries({ queryKey: ["archived-invoices"] });
      setIsArchiveModalOpen(false);
      router.push("/records/credits");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete credit",
      );
      setIsArchiveModalOpen(false);
    } finally {
      setIsArchiving(false);
    }
  };

  const handleMoveToCredit = async () => {
    const invoiceNo = invoice?.invoice;
    if (invoiceNo == null) {
      toast.error("Invoice ID is missing");
      return;
    }
    setMovingToCredit(true);
    try {
      await moveInvoiceToCredit(invoiceNo);
      toast.success(`Invoice ORD-${invoiceNo} moved to credit`);
      setIsMoveToCreditOpen(false);
      queryClient.invalidateQueries({ queryKey: ["invoice"] });
      queryClient.invalidateQueries({ queryKey: ["archived-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["credits"] });
      router.push("/records/credits");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to move to credit",
      );
    } finally {
      setMovingToCredit(false);
    }
  };

  // if (isLoading) {
  //   return (
  //     <div className="min-h-screen bg-gray-50 flex items-center justify-center dark:bg-white/5">
  //       <div className="flex items-center gap-2 text-gray-400 text-sm dark:text-[#9aa6bd]">
  //         <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
  //         Loading invoice...
  //       </div>
  //     </div>
  //   );
  // }

  if (isLoading) {
    return <InvoiceDetailSkeleton />;
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center dark:bg-white/5">
        <p className="text-gray-500 text-sm dark:text-[#9aa6bd]">
          Invoice not found.
        </p>
      </div>
    );
  }

  // const handleSetInvoiceType = (type: "proforma" | "invoice" | "tax") => {
  //   setInvoiceType(type);
  // };

  const handleInvoiceTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const current = INVOICE_TABS.findIndex((t) => t.key === invoiceType);
    let next: number | null = null;

    if (e.key === "ArrowRight") next = (current + 1) % INVOICE_TABS.length;
    if (e.key === "ArrowLeft")
      next = (current - 1 + INVOICE_TABS.length) % INVOICE_TABS.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = INVOICE_TABS.length - 1;
    if (next === null) return;

    e.preventDefault();
    setInvoiceType(INVOICE_TABS[next].key);
    tabRefs.current[next]?.focus();
  };

  // ── Due date ──────────────────────────────────────────────────────────────
  // Stored as the instant the day begins in Nepal, so it arrives as the
  // evening before in UTC. Converted rather than sliced — see lib/nepalDate.
  const dueDateRaw: string | null = nepalDateString(invoice.dueDate);
  const reminderSchedule: number[] = Array.isArray(invoice.reminderSchedule)
    ? [...invoice.reminderSchedule].sort((a: number, b: number) => a - b)
    : [];

  // The day itself sits with the ones after, as it did before: both are the
  // invoice having come due, where anything negative is still a warning.
  const remindersBefore = reminderSchedule.filter((o) => o < 0);
  const remindersAfter = reminderSchedule.filter((o) => o >= 0);

  /**
   * When the customer last heard about this invoice.
   *
   * `lastReminderAt` is what the API records; the `sentAt` this used to read is
   * not a field on the ticket, so the line said "Never" no matter how many
   * times an invoice had gone out. Rendered in Nepal time rather than the
   * viewer's, like every other timestamp on the page.
   */
  const lastSentAt = formatNepalDateTime(invoice.lastReminderAt);

  /**
   * Built from the parts, never `new Date(iso)`, which reads a bare date as UTC
   * midnight and renders the day before in any negative offset.
   */
  const formatDueDate = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  /** Whole days from today in Nepal to the due date. Negative once past. */
  const daysUntilDue = daysFromNepalToday(dueDateRaw);

  // ── Derived status ────────────────────────────────────────────────────────
  const isRefunded = displayBillData?.status === "refunded";
  const isPaid = invoice.paidStatus === "paid";
  const isCredited = invoice.paidStatus === "credited";
  const isCreditArchived = creditForInvoice?.status === "archived";

  // const isOverdue = !isPaid && !isRefunded;

  /**
   * Payments stop being editable once the invoice is settled — a paid or
   * refunded bill is a record of what happened, and changing an amount after
   * the fact would put the document and the till out of step. Archived credits
   * are read-only for the same reason.
   */
  const canEditPayments = !isPaid && !isRefunded && !isCreditArchived;

  // Build a Transaction-like object for the shared RefundModal.
  const refundTransaction: Transaction | null = isPaid
    ? {
        id: `ORD-${invoice.invoice}`,
        date: new Date(invoice.createdAt).toLocaleDateString("en-US"),
        timestamp: new Date(invoice.createdAt).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        invoiceName: invoice.ticketName || "Invoice",
        amount: String(invoice.grandTotal ?? 0),
        paymentMethod:
          (invoice.paymentMethod as Transaction["paymentMethod"]) || "Cash",
        items: [],
        status: "completed",
        invoiceNo: invoice.invoice,
      }
    : null;

  // ── Credit figures (when the invoice is credited) ──────────────────────────
  const creditDue = Number(creditDetail?.credit?.dueAmount ?? 0);
  const creditPaid = (creditDetail?.paymentHistory ?? []).reduce(
    (sum, p) => sum + (p.paymentAmount ?? 0),
    0,
  );
  /**
   * A settled document is a record, not a draft — editing its items after the
   * fact would put it out of step with what was actually charged.
   *
   * For a credited invoice the credit decides: it stays editable only while
   * something is still owed, matching how the credit page reads its own state
   * (completed by status, or by the dues reaching zero).
   */
  const isCreditCleared =
    !!creditForInvoice &&
    (creditForInvoice.status === "completed" || creditDue <= 0);

  const canEditInvoice = creditForInvoice
    ? !isCreditArchived && !isCreditCleared
    : !isPaid && !isRefunded;

  /**
   * Nothing is owed, so there is no due date to keep.
   *
   * A paid invoice, a refunded one, or a credited one whose credit is cleared
   * (by status, or by the dues reaching zero — the same rule `canEditInvoice`
   * uses above). The due date, its reminder schedule and "Send reminder" are
   * all about chasing money that is still outstanding; on a settled document
   * they only offer to set a deadline for something already done.
   */
  const isSettled = isCredited ? isCreditCleared : isPaid || isRefunded;

  // Amount due to display in the meta/payment sections.
  const amountDueDisplay = isCredited
    ? creditDue
    : Number(invoice.grandTotal ?? 0);

  // Credit payments, newest first, for the "Payments received" list.
  const creditPayments = [...(creditDetail?.paymentHistory ?? [])].sort(
    (a, b) => b.paymentDate.localeCompare(a.paymentDate),
  );
  const formatPaymentDate = (raw: string) => {
    const d = new Date(raw.replace(" ", "T"));
    return isNaN(d.getTime())
      ? raw
      : d.toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        });
  };

  // const statusLabel = isRefunded ? "Refunded" : isPaid ? "Paid" : "Unpaid";
  // const statusColor = isRefunded
  //   ? "bg-orange-100 text-orange-700 border-orange-200 dark:border-orange-400/25 dark:text-orange-300 dark:bg-orange-400/15"
  //   : isPaid
  //     ? "bg-green-100 text-green-700 border-green-200 dark:border-emerald-400/25 dark:text-emerald-300 dark:bg-emerald-400/15"
  //     : "bg-red-100 text-red-700 border-red-200 dark:border-red-400/25 dark:text-red-300 dark:bg-red-400/15";

  return (
    <div className="min-h-screen dark:bg-[#0f1420] ">
      {/* ── Top bar ── */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-3 dark:border-white/15 dark:bg-[#161d2e] sm:px-6 sm:py-4 md:px-10 md:pt-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="h-8 w-8 hidden sm:flex items-center justify-center rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors dark:hover:bg-white/15 dark:text-[#9aa6bd] dark:bg-white/10"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-base font-bold text-gray-900 dark:text-[#e8ecf4]">
              {invoice.ticketName || "Invoice"} ·
              <span className="text-gray-400 font-semibold dark:text-[#9aa6bd]">
                {" "}
                #{invoice?.invoice}
              </span>
            </h1>
            <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5 dark:text-[#9aa6bd]">
              {isCreditArchived
                ? "Credit Archived"
                : invoice.paidStatus === "paid"
                  ? "Paid"
                  : isCredited
                    ? "Credited"
                    : "Unpaid"}{" "}
              · Created{" "}
              {new Date(invoice.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}{" "}
              GMT+5:45
              {/* Only once one is set, and only while something is still owed —
                  on a settled invoice a due date is history, not a deadline. */}
              {dueDateRaw && !isSettled && (
                <>
                  {" · "}
                  <span
                    className={
                      !isPaid && !isRefunded && (daysUntilDue ?? 0) < 0
                        ? "font-semibold text-red-500 dark:text-red-300"
                        : "font-medium text-gray-500 dark:text-[#9aa6bd]"
                    }
                  >
                    Due {formatDueDate(dueDateRaw)}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {showMobileActions && (
            <div className=" h-5.5 w-px bg-[#dadce0] dark:bg-white/15" />
          )}

          {/* Mobile expand/collapse toggle */}
          <button
            type="button"
            onClick={() => setShowMobileActions((prev) => !prev)}
            aria-label={showMobileActions ? "Hide actions" : "Show actions"}
            aria-expanded={showMobileActions}
            className={`flex  shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-gray-50 dark:hover:bg-white/10 sm:hidden ${
              showMobileActions
                ? "h-5.5 w-5.5 border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-300 dark:hover:bg-red-400/20"
                : "h-7 w-7 border-gray-200 bg-white text-gray-600   dark:bg-white/5 dark:border-white/15 dark:text-[#c3ccdc]"
            }`}
          >
            <span
              className={`transition-transform duration-300 ease-in-out ${
                showMobileActions ? "rotate-90" : "rotate-0"
              }`}
            >
              {showMobileActions ? (
                <X size={12} />
              ) : (
                <MoreHorizontal size={14} />
              )}
            </span>
          </button>

          {/* Animated action container */}
          <div
            className={`grid transition-[grid-template-columns,opacity] duration-300 ease-in-out sm:!grid-cols-[1fr] sm:!opacity-100 ${
              showMobileActions
                ? "grid-cols-[1fr] opacity-100"
                : "grid-cols-[0fr] opacity-0"
            }`}
          >
            <div
              className={`flex min-w-0 items-center gap-1.5 overflow-hidden transition-transform duration-300 ease-in-out sm:!translate-x-0 sm:!gap-2 ${
                showMobileActions ? "translate-x-0" : "translate-x-2"
              }`}
            >
              {/* Online payments pill */}
              <div className="hidden md:flex items-center gap-2 border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium text-gray-400 opacity-60 cursor-not-allowed dark:border-white/15 dark:text-[#9aa6bd]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Online Payments
                <span className="flex items-center gap-1 text-red-400">
                  <Circle size={6} className="fill-red-400" /> OFF
                </span>
              </div>

              {/* Sits left of More actions because it changes what the preview
              shows rather than doing something to the invoice. Pressed = the
              PAN is on the document, which is the default. */}
              <button
                type="button"
                onClick={() => setShowPan((on) => !on)}
                aria-pressed={showPan}
                title={
                  showPan
                    ? "Hide PAN on the document"
                    : "Show PAN on the document"
                }
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-full border p-2 sm:px-3 sm:py-1.5 text-xs font-semibold transition-colors ${
                  showPan
                    ? "border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-400/20 dark:border-blue-400/25 dark:text-blue-300 dark:bg-blue-400/10"
                    : "border-gray-200 text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5 dark:border-white/15 dark:text-[#9aa6bd]"
                }`}
              >
                {showPan ? (
                  <Eye className="h-3.5 w-3.5 sm:h-[15px] sm:w-[15px]" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 sm:h-[15px] sm:w-[15px]" />
                )}
                <span className="hidden lg:inline">PAN</span>
              </button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    title="More actions"
                    aria-label="More actions"
                    className="flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-gray-200 p-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/15 dark:text-[#c3ccdc] dark:hover:bg-white/5 sm:px-3 sm:py-1.5"
                  >
                    <ChevronDown className="h-4 w-4" />
                    <span className="hidden lg:inline">More actions</span>
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  className="w-45 rounded-xl p-1 shadow-lg border-gray-200 dark:border-white/15"
                >
                  {canEditInvoice && (
                    <DropdownMenuItem
                      onClick={handleEditInvoice}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg focus:bg-blue-50 focus:text-blue-600 text-[13px] sm:text-sm dark:focus:text-[#a8c4ee] dark:focus:bg-blue-400/15"
                    >
                      Edit invoice
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem
                    onClick={() => setIsCustomerPreviewOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg focus:bg-blue-50 focus:text-blue-600 text-[13px] sm:text-sm dark:focus:text-[#a8c4ee] dark:focus:bg-blue-400/15"
                  >
                    Preview as Customer
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1 bg-gray-100 dark:bg-white/10" />

                  <DropdownMenuItem
                    onClick={() => setIsExportPdfOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg focus:bg-blue-50 focus:text-blue-600 text-[13px] sm:text-sm dark:focus:text-[#a8c4ee] dark:focus:bg-blue-400/15"
                  >
                    Export as PDF
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={() => setIsPrintOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg focus:bg-blue-50 focus:text-blue-600 text-[13px] sm:text-sm dark:focus:text-[#a8c4ee] dark:focus:bg-blue-400/15"
                  >
                    Print options
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1 bg-gray-100 dark:bg-white/10" />

                  {!isCredited && !isCreditArchived && !isPaid && (
                    <DropdownMenuItem
                      onClick={() => setIsMoveToCreditOpen(true)}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg focus:bg-violet-50 focus:text-violet-600 text-[13px] sm:text-sm dark:hover:bg-violet-400/10 dark:focus:text-violet-300 dark:focus:bg-violet-400/10"
                    >
                      Move to credit
                    </DropdownMenuItem>
                  )}

                  {isPaid && (
                    <DropdownMenuItem
                      onClick={() => setIsRefundModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg text-orange-600 focus:bg-orange-50 focus:text-orange-600 text-[13px] sm:text-sm dark:text-orange-300"
                    >
                      Refund
                    </DropdownMenuItem>
                  )}

                  {isCredited && !isCreditArchived && (
                    <DropdownMenuItem
                      onClick={() => setIsArchiveModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg text-red-500 focus:bg-red-50 focus:text-red-600 text-[13px] sm:text-sm dark:text-red-300"
                    >
                      Delete Credited Invoice
                    </DropdownMenuItem>
                  )}

                  {!isPaid && !isCredited && !isCreditArchived && (
                    <DropdownMenuItem
                      onClick={() => setIsDeleteModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg text-red-500 focus:bg-red-50 focus:text-red-600 text-[13px] sm:text-sm dark:text-red-300 dark:hover:bg-red-400/10 dark:focus:text-red-300 dark:focus:bg-red-400/10"
                    >
                      Delete
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <button
                onClick={() => router.push("/invoices/add")}
                className="flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-blue-600 bg-blue-600 p-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 dark:border-blue-400/25 dark:bg-[#244074] dark:hover:bg-blue-500 sm:px-3 sm:py-1.5"
              >
                <span className="lg:hidden">
                  <Plus className="h-4 w-4 " />
                </span>
                <span className="hidden lg:inline">Create another invoice</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="w-full max-w-4xl">
          {/* Invoice meta row */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1.5 dark:text-[#9aa6bd]">
                  Status
                </p>

                {isCreditArchived ? (
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-md border border-gray-300 text-gray-700 relative overflow-hidden capitalize dark:border-white/20 dark:text-[#c3ccdc]"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(156, 163, 175, 0.2) 2px, rgba(156, 163, 175, 0.2) 4px)",
                      backgroundColor: "rgba(156, 163, 175, 0.3)",
                    }}
                  >
                    Credit Archived
                  </span>
                ) : displayBillData &&
                  displayBillData?.status === "refunded" ? (
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-md border border-orange-300 text-orange-800 relative overflow-hidden capitalize dark:border-orange-400/40 dark:text-orange-200"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(251, 146, 60, 0.15) 2px, rgba(251, 146, 60, 0.15) 4px)",
                      backgroundColor: "rgba(251, 146, 60, 0.25)",
                    }}
                  >
                    {displayBillData.status}
                  </span>
                ) : invoice.paidStatus === "credited" ? (
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-md border border-violet-300 text-violet-700 relative overflow-hidden capitalize dark:border-violet-400/40 dark:text-violet-300"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(167, 139, 250, 0.2) 2px, rgba(167, 139, 250, 0.2) 4px)",
                      backgroundColor: "rgba(167, 139, 250, 0.25)",
                    }}
                  >
                    Credited
                  </span>
                ) : invoice.paidStatus === "unpaid" ? (
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-md border border-red-300 text-red-700 relative overflow-hidden capitalize dark:border-red-400/40 dark:text-red-300"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(252, 165, 165, 0.2) 2px, rgba(252, 165, 165, 0.2) 4px)",
                      backgroundColor: "rgba(252, 165, 165, 0.3)",
                    }}
                  >
                    {invoice.paidStatus}
                  </span>
                ) : (
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-md border border-green-300 text-green-700 relative overflow-hidden capitalize dark:border-emerald-400/40 dark:text-emerald-300"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(134, 239, 172, 0.2) 2px, rgba(134, 239, 172, 0.2) 4px)",
                      backgroundColor: "rgba(134, 239, 172, 0.3)",
                    }}
                  >
                    {invoice.paidStatus}
                  </span>
                )}
              </div>

              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1.5 dark:text-[#9aa6bd]">
                  Customer
                </p>
                {isCustomerLoading ? (
                  <div className="h-5 w-28 bg-gray-200 animate-pulse rounded dark:bg-white/10" />
                ) : (
                  <div>
                    <div className="flex items-end justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[14px] sm:text-base font-bold text-blue-600 dark:text-blue-300">
                          {customerProfile?.name ||
                            invoice?.customerEmail ||
                            "Guest"}
                        </span>
                        {/* {customerProfile && (
                          <div className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center dark:bg-blue-400/15">
                            <span className="text-[9px] text-blue-600 font-bold dark:text-blue-300">
                              i
                            </span>
                          </div>
                        )} */}
                      </div>
                      {customerProfile?.loyaltyPoint > 0 && (
                        <p className="text-[10px] text-amber-500 font-medium whitespace-nowrap mb-0.5 font-sans dark:text-amber-300">
                          ★{" "}
                          {formatAmount(
                            customerProfile.loyaltyPoint,
                            currency.locale,
                          )}{" "}
                          <span className=" text-[8px] text-amber-400 font-medium whitespace-nowrap mb-0.5">
                            pts
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-row w-full sm:w-fit justify-end sm:justify-content gap-6">
              {/* Hidden once settled: see `isSettled`. */}
              {!isSettled && (
                <div>
                  <p className="text-[10px] text-right font-semibold text-gray-400 uppercase tracking-widest mb-1.5 dark:text-[#9aa6bd]">
                    Due date
                  </p>
                  {dueDateRaw ? (
                    <div className="text-right relative">
                      <p className="text-[14px] sm:text-xl text-600 font-semibold font-sans text-gray-800 dark:text-[#e8ecf4]">
                        {formatDueDate(dueDateRaw)}
                      </p>

                      {!isPaid && !isRefunded && daysUntilDue !== null && (
                        <p
                          className={` absolute right-0 text-[10px] sm:text-[11px] font-semibold mt-0.5 ${
                            daysUntilDue < 0
                              ? "text-red-500 dark:text-red-300"
                              : daysUntilDue === 0
                                ? "text-amber-600 dark:text-amber-300"
                                : "text-gray-400 dark:text-[#9aa6bd]"
                          }`}
                        >
                          {daysUntilDue < 0
                            ? `${Math.abs(daysUntilDue)} ${
                                Math.abs(daysUntilDue) === 1 ? "day" : "days"
                              } overdue`
                            : daysUntilDue === 0
                              ? "Due today"
                              : `in ${daysUntilDue} ${
                                  daysUntilDue === 1 ? "day" : "days"
                                }`}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsDueDateOpen(true)}
                      className="text-[14px] sm:text-base font-semibold text-blue-600 tracking-wide cursor-pointer hover:underline dark:text-blue-300"
                    >
                      Set due date
                    </button>
                  )}
                </div>
              )}

              <div>
                <p className="text-[10px] text-right font-semibold text-gray-400 uppercase tracking-widest mb-1.5 dark:text-[#9aa6bd]">
                  Amount due
                </p>
                <p className="text-[14px] sm:text-xl font-bold font-sans text-gray-800 dark:text-[#e8ecf4]">
                  {displayBillData && displayBillData.status === "refunded" ? (
                    <span className="text-orange-600 font-semibold dark:text-orange-300">
                      {currency.symbol} 0.00
                    </span>
                  ) : invoice.paidStatus === "paid" ? (
                    <span className="text-green-600 font-semibold dark:text-emerald-300">
                      {currency.symbol} 0.00
                    </span>
                  ) : (
                    <span className="text-600 font-semibold">
                      {formatCurrencySymbol(
                        amountDueDisplay,
                        currency.symbol,
                        currency.locale,
                      )}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Steps Section */}
          <div className="space-y-2">
            {/* Step 1: Created */}
            <div className="bg-white dark:bg-[#161d2e] border border-gray-200 rounded-2xl p-5 mb-0 dark:border-white/15">
              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-full border-2 border-blue-500 flex items-center justify-center text-blue-600 shrink-0 dark:text-blue-300 dark:border-blue-400">
                  <FileText size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 dark:text-[#e8ecf4]">
                    Create
                  </p>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5 dark:text-[#9aa6bd]">
                    <span className="font-medium text-gray-700 dark:text-[#c3ccdc]">
                      Created:
                    </span>{" "}
                    on{" "}
                    {new Date(invoice.createdAt).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}{" "}
                    at{" "}
                    {new Date(invoice.createdAt).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })}{" "}
                    GMT+5:45
                  </p>
                </div>
                {canEditInvoice && (
                  <button
                    onClick={handleEditInvoice}
                    className="text-[11px] sm:text-xs font-semibold border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-full px-3 sm:px-4 py-1 sm:py-1.5 transition-colors shrink-0 dark:hover:bg-blue-400/15 dark:border-blue-400/25 dark:text-blue-300"
                  >
                    Edit invoice
                  </button>
                )}
              </div>
            </div>

            {/* Connector */}
            <div className="w-[2px] h-4 bg-gray-600 mb-0 ml-[26px] dark:bg-white/20" />

            {/* Step 2: Send & Reminders */}
            <div className="bg-white dark:bg-[#161d2e] border border-gray-200 rounded-2xl p-5 mb-0 dark:border-white/15">
              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-full border-2 border-blue-500 flex items-center justify-center text-blue-600 shrink-0 dark:text-blue-300 dark:border-blue-400">
                  {lastSentAt ? <Send size={16} /> : <Mail size={16} />}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 dark:text-[#e8ecf4]">
                    Send
                  </p>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5 dark:text-[#9aa6bd]">
                    <span className="font-medium text-gray-700 dark:text-[#c3ccdc]">
                      Last sent:
                    </span>{" "}
                    {lastSentAt ?? "Never"}
                    {lastSentAt && (
                      <span className="text-gray-400 dark:text-[#9aa6bd]">
                        {" "}
                        GMT+5:45
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* <button className="text-xs font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-full px-3 py-1.5 transition-colors flex items-center gap-1.5 dark:hover:bg-white/5 dark:border-white/15 dark:text-[#a9b4c7]">
                    <Check size={12} /> Mark as sent
                  </button> */}
                  <button
                    onClick={() => setIsSendInvoiceModalOpen(true)}
                    className="text-[11px] sm:text-xs font-semibold bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500 text-white rounded-full px-3 sm:px-4 py-1 sm:py-1.5 transition-colors dark:bg-[#244074]"
                  >
                    {lastSentAt ? "Send again" : "Send Invoice"}
                  </button>
                </div>
              </div>

              {/* Reminders section — hidden once settled: see `isSettled`. */}
              {!isSettled && (
                <div className="mt-4 sm:ml-13 border border-gray-100 rounded-xl p-4 dark:border-white/10">
                  <div className="flex flex-col sm:flex-row items-start justify-between gap-2 sm:gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      <Bell
                        size={14}
                        className="text-gray-500 dark:text-[#9aa6bd]"
                      />
                      <p className="text-[11px] sm:text-sm sm:text-xs font-semibold text-gray-700 dark:text-[#c3ccdc]">
                        Schedule due date &amp; automatic reminders
                      </p>
                    </div>
                    <div className="flex w-full sm:w-fit justify-end mb-2 sm:mb-0">
                      {" "}
                      <button
                        onClick={() => setIsDueDateOpen(true)}
                        className="text-[11px] sm:text-xs font-semibold border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-full px-3 sm:px-4 py-1 sm:py-1.5 transition-colors shrink-0 dark:hover:bg-blue-400/15 dark:border-blue-400/25 dark:text-blue-300"
                      >
                        {dueDateRaw ? "Edit due date" : "Set due date"}
                      </button>
                    </div>
                  </div>

                  {!dueDateRaw ? (
                    // Reminders are all relative to the due date, so there is
                    // nothing to schedule against until one exists. Saying that
                    // beats showing a row of options that could not fire.
                    <p className="text-[10px] sm:text-xs text-gray-500 leading-relaxed dark:text-[#9aa6bd]">
                      No due date set. Add one to schedule reminders before and
                      after payment falls due.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <p className="text-xs text-gray-500 dark:text-[#9aa6bd]">
                          <span className="font-medium text-gray-700 dark:text-[#c3ccdc]">
                            Due:
                          </span>{" "}
                          <span className="font-semibold text-gray-800 dark:text-[#e8ecf4]">
                            {formatDueDate(dueDateRaw)}
                          </span>
                        </p>
                        {!isPaid && !isRefunded && daysUntilDue !== null && (
                          <span
                            className={`text-[11px] font-semibold ${
                              daysUntilDue < 0
                                ? "text-red-500 dark:text-red-300"
                                : daysUntilDue === 0
                                  ? "text-amber-600 dark:text-amber-300"
                                  : "text-gray-400 dark:text-[#9aa6bd]"
                            }`}
                          >
                            {daysUntilDue < 0
                              ? `${Math.abs(daysUntilDue)} ${
                                  Math.abs(daysUntilDue) === 1 ? "day" : "days"
                                } overdue`
                              : daysUntilDue === 0
                                ? "Due today"
                                : `in ${daysUntilDue} ${
                                    daysUntilDue === 1 ? "day" : "days"
                                  }`}
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2 dark:text-[#9aa6bd]">
                          Scheduled reminders before due date
                        </p>
                        {remindersBefore.length === 0 ? (
                          <p className="text-[10px] sm:text-xs text-gray-400 dark:text-[#9aa6bd]">
                            None scheduled before the due date.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {remindersBefore.map((offset) => (
                              <span
                                key={offset}
                                className="rounded-lg border border-gray-200 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium text-gray-600 dark:border-white/15 dark:text-[#a9b4c7]"
                              >
                                {reminderLabel(offset)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2 dark:text-[#9aa6bd]">
                          Scheduled reminders after due date
                        </p>
                        {remindersAfter.length === 0 ? (
                          <p className="text-[10px] sm:text-xs text-gray-400 dark:text-[#9aa6bd]">
                            None scheduled once it falls due.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {remindersAfter.map((offset) => (
                              <span
                                key={offset}
                                className={`rounded-lg border px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium ${
                                  offset === 0
                                    ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:text-amber-300 dark:bg-amber-400/10"
                                    : "border-red-200 bg-red-50 text-red-600 dark:border-red-400/25 dark:text-red-300 dark:bg-red-400/10"
                                }`}
                              >
                                {reminderLabel(offset)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Send reminder quick action */}
                  <div className="mt-3 pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-end sm:items-center gap-2 justify-between dark:border-white/10">
                    <p className="text-[10px] sm:text-xs text-gray-500 dark:text-[#9aa6bd]">
                      Send an invoice reminder to the customer now
                    </p>
                    <button
                      onClick={handleSendReminder}
                      className="text-[11px] sm:text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed dark:hover:bg-blue-400/20 dark:text-blue-300 dark:bg-blue-400/10"
                    >
                      Send reminder
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Connector */}
            <div className="w-[2px] h-4 bg-gray-600 mb-0 ml-[26px] dark:bg-white/20" />

            {/* Step 3: Manage payments */}
            <div
              className={`bg-white dark:bg-[#161d2e] border rounded-2xl p-5  ${
                invoice.paidStatus === "paid"
                  ? "border-green-200 bg-green-50/30 dark:border-emerald-400/20"
                  : "border-gray-200 dark:border-white/15"
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    displayBillData && isRefunded
                      ? "border-orange-400 text-orange-500 bg-orange-50 dark:text-orange-300 dark:bg-orange-400/10"
                      : invoice.paidStatus === "paid"
                        ? "border-green-500 text-green-600 bg-green-50 dark:text-emerald-300 dark:bg-emerald-400/10"
                        : "border-blue-500 text-blue-600 dark:text-blue-300 dark:border-blue-400"
                  }`}
                >
                  {displayBillData && isRefunded ? (
                    <AlertTriangle size={16} />
                  ) : isPaid ? (
                    <Check size={16} />
                  ) : (
                    <CreditCard size={16} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-[#e8ecf4]">
                    {isCreditArchived
                      ? "Credit archived"
                      : displayBillData && isRefunded
                        ? "Payment refunded"
                        : isPaid
                          ? "Payment completed"
                          : "Manage payments"}
                  </p>

                  <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5 dark:text-[#9aa6bd]">
                    {isCreditArchived ? (
                      <span className="text-gray-500 dark:text-[#9aa6bd]">
                        Archived on{" "}
                        {creditForInvoice?.updatedAt &&
                          new Date(
                            creditForInvoice.updatedAt,
                          ).toLocaleDateString()}
                      </span>
                    ) : displayBillData && isRefunded ? (
                      <span className="text-orange-600 dark:text-orange-300">
                        Refunded on{" "}
                        {displayBillData?.updatedAt &&
                          new Date(
                            displayBillData.updatedAt,
                          ).toLocaleDateString()}
                      </span>
                    ) : isPaid ? (
                      <span className="text-green-600 dark:text-emerald-300">
                        Paid via {invoice.paymentMethod || "cash"} on{" "}
                        {new Date(invoice.updatedAt).toLocaleDateString()}
                      </span>
                    ) : isCredited ? (
                      <span className="flex flex-row gap-1 ">
                        <p className="text-green-600 font-semibold dark:text-emerald-300">
                          {" "}
                          {creditPaid > 0
                            ? `${formatCurrencySymbol(
                                creditPaid,
                                currency.symbol,
                                currency.locale,
                              )}  `
                            : ""}
                        </p>
                        <p> {creditPaid > 0 ? "paid so far ·" : ""}</p>
                        <p className="text-violet-600 font-semibold dark:text-violet-300">
                          {formatCurrencySymbol(
                            creditDue,
                            currency.symbol,
                            currency.locale,
                          )}
                        </p>{" "}
                        remaining on credit
                      </span>
                    ) : (
                      <>Manage your payments</>
                    )}
                  </p>
                </div>
                {!isPaid && !isRefunded && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleChargeCard}
                      disabled
                      className="hidden md:flex text-[10px]  sm:text-xs font-semibold border border-gray-300 text-gray-500 rounded-full px-3 sm:px-4 py-1 sm:py-1.5 opacity-50 cursor-not-allowed  items-center gap-1.5 dark:border-white/20 dark:text-[#9aa6bd]"
                    >
                      {" "}
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect
                          width="18"
                          height="11"
                          x="3"
                          y="11"
                          rx="2"
                          ry="2"
                        />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      <span>Charge a credit card</span>
                    </button>

                    {!isCreditArchived && (
                      <button
                        onClick={() =>
                          isCredited
                            ? setIsCreditPaymentOpen(true)
                            : setIsPaymentModalOpen(true)
                        }
                        className="text-[10px] sm:text-xs font-semibold bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500 text-white rounded-full  px-3 sm:px-4 py-1 sm:py-1.5 transition-colors dark:bg-[#244074]"
                      >
                        Record a payment
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="text-[11px] sm:text-xs sm:ml-13 mt-2 flex flex-col sm:flex-row gap-2 items-start sm:items-center  sm:justify-between">
                <p className="text-gray-600 dark:text-[#a9b4c7]">
                  <span className="font-medium text-gray-700 dark:text-[#c3ccdc]">
                    Amount due:
                  </span>{" "}
                  {displayBillData && isRefunded ? (
                    <span className="text-orange-600 font-bold dark:text-orange-300">
                      {currency.symbol} 0.00
                    </span>
                  ) : isPaid ? (
                    <span className="text-green-600 font-bold dark:text-emerald-300">
                      {currency.symbol} 0.00
                    </span>
                  ) : (
                    <span className="font-semibold">
                      {" "}
                      {formatCurrencySymbol(
                        amountDueDisplay,
                        currency.symbol,
                        currency.locale,
                      )}
                    </span>
                  )}
                  {!isPaid && !isRefunded && !isCreditArchived && (
                    <>
                      {" — "}
                      <button
                        onClick={() =>
                          isCredited
                            ? setIsCreditPaymentOpen(true)
                            : setIsPaymentModalOpen(true)
                        }
                        className="text-blue-600 font-bold hover:underline font-medium dark:text-blue-300"
                      >
                        Record a payment
                      </button>{" "}
                      manually.
                    </>
                  )}
                </p>

                <p className="text-gray-600 dark:text-[#a9b4c7]">
                  <span className="font-medium">Status:</span>{" "}
                  {displayBillData && displayBillData.status === "refunded" ? (
                    <span className="text-orange-600 font-bold dark:text-orange-300">
                      Refunded
                    </span>
                  ) : invoice.paidStatus === "paid" ? (
                    <span className="text-green-700 font-semibold dark:text-emerald-300">
                      This invoice has been fully paid
                    </span>
                  ) : isCreditArchived ? (
                    <span className="text-gray-700 font-semibold dark:text-[#c3ccdc]">
                      This invoice&rsquo;s credit has been archived
                    </span>
                  ) : isCredited ? (
                    <span className="text-violet-700 font-semibold dark:text-violet-300">
                      This invoice is on credit
                    </span>
                  ) : (
                    "Your invoice is awaiting payment"
                  )}
                </p>
              </div>

              {/* Payments received — from the credit's payment history */}
              {creditPayments.length > 0 && (
                <div className="sm:ml-13 mt-5 border-t border-gray-100 pt-4 dark:border-white/10">
                  <p className="text-[11px] sm:text-sm font-semibold text-gray-800 mb-3 dark:text-[#e8ecf4]">
                    Payments received:
                  </p>
                  <div className="space-y-3">
                    {creditPayments.map((p) => (
                      <div key={p._id} className="text-[11px] sm:text-xs">
                        <p className="text-gray-700 dark:text-[#c3ccdc]">
                          {formatPaymentDate(p.paymentDate)} - A payment for{" "}
                          <span className="font-bold">
                            {formatCurrencySymbol(
                              p.paymentAmount ?? 0,
                              currency.symbol,
                              currency.locale,
                            )}
                          </span>{" "}
                          was made using a {p.paymentMethod || "cash"}.
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 text-blue-600 font-semibold dark:text-blue-300">
                          <button
                            onClick={() => setIsEmailInvoiceOpen(true)}
                            className="hover:underline"
                          >
                            Send a receipt
                          </button>

                          {canEditPayments && (
                            <>
                              <span className="text-gray-300 dark:text-[#6b7588]">
                                ·
                              </span>
                              <button
                                onClick={() => {
                                  setPaymentToEdit(p);
                                  setIsEditPaymentOpen(true);
                                }}
                                className="hover:underline"
                              >
                                Edit payment
                              </button>

                              <span className="text-gray-300 dark:text-[#6b7588]">
                                ·
                              </span>

                              <button
                                onClick={() =>
                                  setPaymentToRemove({
                                    _id: p._id,
                                    paymentAmount: p.paymentAmount,
                                    paymentMethod: p.paymentMethod,
                                    paymentDate: p.paymentDate,
                                  })
                                }
                                disabled={deletingPaymentId === p._id}
                                className="hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {deletingPaymentId === p._id
                                  ? "Removing..."
                                  : "Remove payment"}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Invoice Type Tabs ── */}
          <div className="relative flex justify-center mt-6 mb-6">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 h-px bg-gray-200 dark:bg-white/10"
            />
            <div
              role="tablist"
              aria-label="Invoice document type"
              onKeyDown={handleInvoiceTabKeyDown}
              className="relative flex items-center gap-1 rounded-full bg-[#e4f2fe] p-1 dark:bg-[#1C1F30]"
            >
              {INVOICE_TABS.map((tab, i) => {
                const selected = invoiceType === tab.key;
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`invoice-type-tab-${tab.key}`}
                    aria-selected={selected}
                    aria-controls={`invoice-type-panel-${tab.key}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setInvoiceType(tab.key)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[12px] transition-all duration-300 ease-in-out sm:px-5 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#e4f2fe] dark:focus-visible:ring-offset-[#242a38] ${
                      selected
                        ? "bg-white font-bold text-blue-950 shadow-sm"
                        : "font-semibold text-blue-800 hover:text-blue-950 dark:text-blue-200"
                    }`}
                  >
                    <Icon size={16} className="shrink-0" />

                    <span
                      className={`grid transition-all duration-300 ease-in-out sm:grid ${
                        selected
                          ? "grid-cols-[1fr] opacity-100"
                          : "grid-cols-[0fr] opacity-0 sm:grid-cols-[1fr] sm:opacity-100"
                      }`}
                    >
                      <span className="overflow-hidden whitespace-nowrap">
                        {tab.label}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Active invoice preview ──
              `fluid` lets each document track the column it sits in. The
              default is a fixed 794px sheet, which overflows the page once the
              viewport is narrower than that — the credit documents have always
              been fluid, which is why they fit. */}
          <div
            className={
              invoiceType === "proforma"
                ? "block"
                : "absolute -left-[99999px] top-0"
            }
          >
            <InvoicePreview
              fluid
              type="proforma"
              invoice={invoice}
              customerProfile={customerProfile}
              businessProfile={business}
              billData={displayBillData}
              showPan={showPan}
              payments={creditDetail?.paymentHistory}
              credit={
                creditForInvoice
                  ? {
                      total: creditForInvoice.total,
                      grandTotal: creditForInvoice.grandTotal,
                      taxamt: creditForInvoice.taxamt,
                      user: {
                        _id: creditForInvoice.user?._id ?? "",
                        name: creditForInvoice.user?.name ?? "",
                        phone: creditForInvoice.user?.phone ?? "",
                        email: creditForInvoice.user?.email ?? "",
                      },
                    }
                  : null
              }
              // withControls={true}
            />
          </div>

          <div
            className={
              invoiceType === "invoice"
                ? "block"
                : "absolute -left-[99999px] top-0"
            }
          >
            <InvoicePreview
              fluid
              type="invoice"
              invoice={invoice}
              customerProfile={customerProfile}
              businessProfile={business}
              billData={displayBillData}
              showPan={showPan}
              payments={creditDetail?.paymentHistory}
              credit={
                creditForInvoice
                  ? {
                      total: creditForInvoice.total,
                      grandTotal: creditForInvoice.grandTotal,
                      taxamt: creditForInvoice.taxamt,
                      user: {
                        _id: creditForInvoice.user?._id ?? "",
                        name: creditForInvoice.user?.name ?? "",
                        phone: creditForInvoice.user?.phone ?? "",
                        email: creditForInvoice.user?.email ?? "",
                      },
                    }
                  : null
              }
              // withControls={true}
            />
          </div>

          <div
            className={
              invoiceType === "tax" ? "block" : "absolute -left-[99999px] top-0"
            }
          >
            <InvoicePreview
              fluid
              type="tax"
              invoice={invoice}
              customerProfile={customerProfile}
              businessProfile={business}
              billData={displayBillData}
              showPan={showPan}
              payments={creditDetail?.paymentHistory}
              credit={
                creditForInvoice
                  ? {
                      total: creditForInvoice.total,
                      grandTotal: creditForInvoice.grandTotal,
                      taxamt: creditForInvoice.taxamt,
                      user: {
                        _id: creditForInvoice.user?._id ?? "",
                        name: creditForInvoice.user?.name ?? "",
                        phone: creditForInvoice.user?.phone ?? "",
                        email: creditForInvoice.user?.email ?? "",
                      },
                    }
                  : null
              }
              // withControls={true}
            />
          </div>
        </div>
      </div>

      {/* ── Modals (shared with the invoice list) ── */}
      <SendInvoiceModal
        open={isSendInvoiceModalOpen}
        onClose={() => setIsSendInvoiceModalOpen(false)}
        invoiceNo={id as string}
        showPan={showPan}
      />

      {/* Email receipt — opened from a payment's "Send a receipt" */}
      <EmailInvoiceModal
        open={isEmailInvoiceOpen}
        onClose={() => setIsEmailInvoiceOpen(false)}
        invoiceNo={id as string}
        showPan={showPan}
      />

      {/* Refund confirmation modal */}
      <RefundModal
        open={isRefundModalOpen}
        transaction={refundTransaction}
        onClose={() => setIsRefundModalOpen(false)}
        onConfirm={handleRefundInvoice}
        isRefunding={isRefunding}
      />

      {/* Credit reminder — compose the message before sending */}
      <SendReminderModal
        open={isReminderOpen}
        onClose={() => setIsReminderOpen(false)}
        credit={creditForInvoice}
        currency={currency}
        reminderMessage={reminderMessage}
        onMessageChange={setReminderMessage}
        sendingReminder={sendingReminder}
        onSubmit={handleSubmitReminder}
      />

      <RecordPaymentModal
        open={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        invoiceNo={id as string}
      />

      {/* Credit payment — used when the invoice is credited */}
      <CreditPaymentModal
        open={isCreditPaymentOpen}
        onClose={() => setIsCreditPaymentOpen(false)}
        credit={creditForInvoice}
        onSuccess={(fullyPaid) => {
          // A completed credit changes the ticket/bill server-side — reload so
          // the preview reflects the fully-paid document.
          if (fullyPaid) {
            window.location.reload();
            return;
          }
          queryClient.invalidateQueries({ queryKey: ["ticket", id] });
          queryClient.invalidateQueries({ queryKey: ["credits"] });
          queryClient.invalidateQueries({ queryKey: ["credits", "completed"] });
          queryClient.invalidateQueries({
            queryKey: ["credit-detail-by-id", creditForInvoice?._id],
          });
          router.refresh();
        }}
      />

      {/* Delete Credit (archive) confirmation */}
      <DeleteCreditModal
        open={isArchiveModalOpen}
        onClose={() => setIsArchiveModalOpen(false)}
        credit={creditForInvoice}
        isArchiving={isArchiving}
        onConfirm={handleArchiveCredit}
      />

      {/* Remove Payment Confirmation Modal */}
      <RemovePaymentModal
        payment={paymentToRemove}
        onClose={() => setPaymentToRemove(null)}
        currency={currency}
        deletingPaymentId={deletingPaymentId}
        onConfirm={handleRemovePayment}
      />

      {/* Edit Payment Modal */}
      <EditPaymentModal
        open={isEditPaymentOpen}
        onClose={() => setIsEditPaymentOpen(false)}
        creditId={creditForInvoice?._id ?? null}
        payment={paymentToEdit}
        maxAmount={(creditDue ?? 0) + (paymentToEdit?.paymentAmount ?? 0)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["ticket", id] });
          queryClient.invalidateQueries({ queryKey: ["credits"] });
          queryClient.invalidateQueries({ queryKey: ["credits", "completed"] });
          queryClient.invalidateQueries({
            queryKey: ["credit-detail-by-id", creditForInvoice?._id],
          });
          queryClient.invalidateQueries({
            queryKey: ["credit-payment-history", creditForInvoice?._id],
          });
          router.refresh();
        }}
      />

      <ExportPdfModal
        open={isExportPdfOpen}
        onClose={() => setIsExportPdfOpen(false)}
        invoiceNo={id as string}
        showPan={showPan}
      />

      <PrintInvoiceModal
        open={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        invoiceNo={id as string}
        showPan={showPan}
      />

      <CustomerPreviewModal
        open={isCustomerPreviewOpen}
        onClose={() => setIsCustomerPreviewOpen(false)}
        invoiceNo={id as string}
      />

      {/* Delete Invoice Confirmation Modal */}
      <DeleteInvoiceModal
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        invoiceNo={invoice?.invoice}
        isDeleting={isDeleting}
        onConfirm={handleDeleteInvoice}
      />

      {/* Due date & reminder schedule. Mounted on demand so the form always
          opens on what is currently saved — see the note in the modal. */}
      <DueDateModal
        open={isDueDateOpen}
        onClose={() => setIsDueDateOpen(false)}
        invoiceNo={invoice?.invoice}
        dueDate={dueDateRaw}
        reminderSchedule={reminderSchedule}
        isSaving={savingDueDate}
        onSubmit={handleSaveDueDate}
      />

      {/* Move to Credit Confirmation Modal */}
      <MoveToCreditModal
        open={isMoveToCreditOpen}
        onClose={() => setIsMoveToCreditOpen(false)}
        invoiceNo={invoice?.invoice}
        movingToCredit={movingToCredit}
        onConfirm={handleMoveToCredit}
      />
    </div>
  );
};

export default InvoiceDetailPage;
