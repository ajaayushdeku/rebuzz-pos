"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Copy,
  HeartHandshake,
  MessageCircle,
  Star,
  ChevronUp,
  ChevronDown,
  Check,
  ThumbsDown,
  History,
  Pencil,
  Sparkles,
  X,
} from "lucide-react";

import {
  useCustomerRetentionFeedback,
  useSaveCustomerRetentionFeedback,
} from "@/hooks/useCustomerRetentionFeedback";

import type { AiSectionState } from "@/hooks/useAiSection";
import { useWindowPhrase } from "@/components/aiInsights/periodLabel";
import {
  RETENTION_LOOKBACK_DAYS,
  type RetentionInsight,
  type RetentionStatus,
} from "@/lib/ai-insights/sections/retention";
import {
  AiSectionBody,
  BodyLabel,
  CardAction,
  CardGrid,
  // InsightCard,
  // LabelNote,
  // LeadTile,
  // Recommendation,
  SectionHeader,
  SectionRefreshButton,
  useMoney,
  type AccentName,
} from "../parts";
import type { PeriodKind } from "@/services/apiPeriodInsights.client";
import CustomerRetentionFeedbackHistoryModal from "../CustomerRetentionFeedbackHistoryModal";

const STATUS: Record<RetentionStatus, { accent: AccentName }> = {
  "At risk": { accent: "red" },
  "Cooling off": { accent: "amber" },
};

function copyMessage(message: string) {
  navigator.clipboard
    .writeText(message)
    .then(() => toast.success("Message copied"))
    .catch(() => toast.error("Couldn't copy the message"));
}

const everyText = (days: number) =>
  days <= 1 ? "every day" : `every ${days} days`;

const RETENTION_GRADIENT: Record<string, string> = {
  "At risk": [
    "bg-gradient-to-b from-red-500/[0.10] via-red-500/[0.035] to-transparent",
    "dark:from-red-400/[0.13] dark:via-red-400/[0.045] dark:to-transparent",
  ].join(" "),

  "Cooling off": [
    "bg-gradient-to-b from-amber-500/[0.10] via-amber-500/[0.035] to-transparent",
    "dark:from-amber-400/[0.13] dark:via-amber-400/[0.045] to-transparent",
  ].join(" "),
};

export default function CustomerRetentionSection({
  items,
  state,
  onDismiss,
  kind,
  periodId,
  isAdmin,
  explanation,
  recommendations = [],
  resultType,
}: {
  items: RetentionInsight[];
  state: AiSectionState<RetentionInsight>;
  onDismiss: (id: string) => void;
  kind: PeriodKind;
  periodId: string;
  isAdmin: boolean;
  explanation?: string | null;
  recommendations?: string[];
  resultType?: "insight" | "empty_state_guidance";
}) {
  const windowText = useWindowPhrase(
    `the last ${RETENTION_LOOKBACK_DAYS} days`,
  );

  const money = useMoney();

  const [isBodyExpanded, setIsBodyExpanded] = useState(true);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHistoryMounted, setIsHistoryMounted] = useState(false);
  const historyCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (historyCloseTimer.current) clearTimeout(historyCloseTimer.current);
    },
    [],
  );

  const openHistory = () => {
    if (historyCloseTimer.current) clearTimeout(historyCloseTimer.current);
    setIsHistoryMounted(true);
    setIsHistoryOpen(true);
  };

  const closeHistory = () => {
    setIsHistoryOpen(false);
    if (historyCloseTimer.current) clearTimeout(historyCloseTimer.current);
    historyCloseTimer.current = setTimeout(() => {
      setIsHistoryMounted(false);
      historyCloseTimer.current = null;
    }, 350);
  };

  return (
    <section>
      <SectionHeader
        icon={HeartHandshake}
        iconClassName="border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300"
        title="Customer Retention Radar"
        subtitle="Personalized messages to reconnect with regular customers"
        info={{
          heading: "About these recommendations",
          body: "Each customer receives six communication styles with two personalized message suggestions per style. Messages use their visit habits, usual orders and loyalty information where available. Choose a style and message option to view, copy or send it.",
        }}
        actions={
          <>
            {isBodyExpanded && (
              <SectionRefreshButton
                state={state}
                textClassName="text-blue-700 hover:bg-blue-100 border-blue-300 hover:border-blue-400 dark:hover:border-blue-400/60 dark:hover:bg-blue-400/20 dark:border-blue-400/40 dark:text-blue-300"
              />
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={openHistory}
                className="
                  inline-flex shrink-0 items-center gap-2
                  rounded-lg border border-[#e2e6ed]
                  bg-white px-3 py-2
                  text-xs font-semibold text-[#596579]
                  transition-all duration-200
                  hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700
                  dark:border-[#293750]
                  dark:bg-[#182338]
                  dark:text-[#aab4c4]
                  dark:hover:border-blue-400/40
                  dark:hover:bg-blue-400/10
                  dark:hover:text-blue-300
                "
              >
                <History size={14} />
                <span className="hidden md:block">Feedback history</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsBodyExpanded((prev) => !prev)}
              aria-expanded={isBodyExpanded}
              aria-label={
                isBodyExpanded ? "Collapse section" : "Expand section"
              }
              title={isBodyExpanded ? "Collapse section" : "Expand section"}
              className="
                inline-flex shrink-0 items-center justify-center
                rounded-lg border border-[#e2e6ed]
                bg-white p-2 text-[#737b89]
                transition-all duration-200
                hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600
                dark:border-[#293750] dark:bg-[#182338]
                dark:text-[#aab4c4]
                dark:hover:border-blue-400/40
                dark:hover:bg-blue-400/10 dark:hover:text-blue-300
              "
            >
              {isBodyExpanded ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>
          </>
        }
      />

      {isHistoryMounted && (
        <CustomerRetentionFeedbackHistoryModal
          open={isHistoryOpen}
          onClose={closeHistory}
        />
      )}

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          isBodyExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {resultType === "empty_state_guidance" && explanation ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-blue-200/80 bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-4 pt-4 pb-3 dark:border-blue-400/20 dark:from-blue-400/[0.09] dark:via-[#171b27] dark:to-indigo-400/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300">
                  <Sparkles size={16} />
                </div>

                <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                  Let&rsquo;s build stronger customer relationships
                </p>
              </div>

              <p className="mt-3 text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                {explanation}
              </p>

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-blue-200/70 pt-3 dark:border-blue-400/15">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
                    Ways to improve future analysis
                  </p>

                  <div className="space-y-3">
                    {recommendations.map((point, index) => (
                      <div key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700 dark:bg-blue-400/15 dark:text-blue-300">
                          {index + 1}
                        </span>

                        <p className="text-[13px] leading-[1.75] text-[#526477] dark:text-[#b2bdce]">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-blue-200/70 pt-3 dark:border-blue-400/15">
                <p className="text-[11px] text-blue-700/80 dark:text-blue-300/70">
                  Stronger customer relationships start with better data
                </p>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                  <HeartHandshake size={11} />
                  ReBuzz IQ · AI Guidance
                </span>
              </div>
            </div>
          ) : (
            <AiSectionBody
              state={state}
              visibleCount={items.length}
              layout="cards"
              noSalesMessage={`No eligible customer sales were found in ${windowText}. Link customers to bills to build their visit history.`}
              nothingFlaggedMessage="Your regular customers are coming in at their usual pace. There are no customers who need a follow-up right now."
              emptyMessage="No customer retention recommendations are available right now."
            >
              <CardGrid>
                {items.map((item) => {
                  // const tone = STATUS[item.status] ?? STATUS["Cooling off"];

                  return (
                    <article
                      key={item.id}
                      className={`flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#1b2432] ${RETENTION_GRADIENT[item.status] ?? RETENTION_GRADIENT["Cooling off"]} `}
                    >
                      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                        {/* Header */}
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-lg font-bold ${
                              item.status === "At risk"
                                ? "border-red-200 bg-red-200/80 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300"
                                : "border-amber-200 bg-amber-100/90 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300"
                            }`}
                          >
                            {item.name.charAt(0).toUpperCase()}
                          </div>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${item.status === "At risk" ? "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300" : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300"}`}
                              >
                                {item.status}
                              </span>
                            </div>

                            <div className="flex flex-row items-center justify-start gap-2">
                              {" "}
                              <h3 className="text-[16px] font-bold leading-snug tracking-[-0.35px] text-[#202938] dark:text-[#edf2fa]">
                                {item.name}
                              </h3>
                              <p className="mt-1 text-[11px] text-[#8993a3] dark:text-[#9ca9bc]">
                                {item.profile}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDismiss(item.id)}
                            aria-label={`Dismiss ${item.name}`}
                            title="Dismiss recommendation"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9aa3b1] transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-400/10 dark:hover:text-red-300"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        {/* Customer performance */}
                        <div className="grid grid-cols-3 divide-x divide-[#e9edf2] rounded-xl border border-[#e9edf2] bg-[#ffffff]/35 px-3 py-3.5 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-white/[0.025]">
                          <div className="min-w-0 px-2">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-[#929baa] dark:text-[#8997ac]">
                              Last visit
                            </p>

                            <p
                              className={`mt-1.5 truncate text-[15px] font-extrabold tracking-[-0.4px] tabular-nums ${
                                item.status === "At risk"
                                  ? "text-red-600 dark:text-red-300"
                                  : "text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {item.daysSinceVisit} days
                            </p>

                            <p className="mt-1 truncate text-[9px] text-[#929baa] dark:text-[#8997ac]">
                              Usually {everyText(item.usualGapDays)}
                            </p>
                          </div>

                          <div className="min-w-0 px-3">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-[#929baa] dark:text-[#8997ac]">
                              Per visit
                            </p>

                            <p className="mt-1.5 truncate text-[15px] font-extrabold tracking-[-0.4px] text-[#303a49] dark:text-[#e8edf6]">
                              {money(item.spendPerVisit)}
                            </p>

                            <p className="mt-1 truncate text-[9px] text-[#929baa] dark:text-[#8997ac]">
                              Average spend
                            </p>
                          </div>

                          <div className="min-w-0 px-3">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-[#929baa] dark:text-[#8997ac]">
                              Monthly value
                            </p>

                            <p className="mt-1.5 truncate text-[15px] font-extrabold tracking-[-0.4px] text-[#303a49] dark:text-[#e8edf6]">
                              {money(item.monthlyValue)}
                            </p>

                            <p className="mt-1 truncate text-[9px] text-[#929baa] dark:text-[#8997ac]">
                              At usual pace
                            </p>
                          </div>
                        </div>

                        {/* Customer context */}
                        {(item.usualOrder.length > 0 ||
                          item.loyaltyPoints > 0) && (
                          <div className="rounded-xl border border-[#e9edf2] bg-white/35 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
                            <div className="mb-1 flex items-center gap-2">
                              <HeartHandshake
                                size={14}
                                className="text-[#8994a3] dark:text-[#9ba9bc]"
                              />
                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#7d899b] dark:text-[#9ba9bc]">
                                Customer preferences
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              {item.usualOrder.length > 0 && (
                                <div className="min-w-0 flex-1">
                                  <p className="mb-1.5 text-[10px] font-medium text-[#929baa] dark:text-[#8997ac]">
                                    Frequently orders
                                  </p>

                                  <div className="flex flex-wrap gap-1.5">
                                    {item.usualOrder.map((order) => (
                                      <span
                                        key={order}
                                        className="inline-flex max-w-full items-center rounded-lg border border-[#e5e9ef] bg-white/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#485466] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#d0d9e6]"
                                      >
                                        <span className="truncate">
                                          {order}
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {item.loyaltyPoints > 0 && (
                                <div className="flex shrink-0 flex-col justify-center px-3 py-2">
                                  <span className="text-[9px] font-semibold uppercase tracking-wide text-amber-700/75 dark:text-amber-300/70">
                                    Loyalty points
                                  </span>

                                  <span className="mt-1 flex items-center gap-1.5 text-[14px] font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                                    <Star
                                      size={14}
                                      className="fill-amber-500 text-amber-500"
                                    />
                                    {item.loyaltyPoints.toLocaleString("en-US")}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Personalized message */}
                        <div className="min-h-0 flex-1 border-t border-[#edf0f4] pt-3 dark:border-white/[0.07]">
                          <MessageSelector
                            styles={item.styles}
                            tip={item.tip}
                            itemId={item.id}
                            kind={kind}
                            periodId={periodId}
                            isAdmin={isAdmin}
                          />
                        </div>

                        {/* WhatsApp action */}
                        {item.phone && item.styles[0]?.messages[0] && (
                          <div className="border-t border-[#edf0f4]  pt-3 dark:border-white/[0.07] ">
                            <CardAction
                              href={`https://wa.me/${item.phone}?text=${encodeURIComponent(item.styles[0].messages[0].text)}`}
                              external
                              icon={MessageCircle}
                            >
                              Send on WhatsApp
                            </CardAction>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </CardGrid>
            </AiSectionBody>
          )}
        </div>
      </div>
    </section>
  );
}

function MessageSelector({
  styles,
  tip,
  itemId,
  kind,
  periodId,
  isAdmin,
}: {
  styles: RetentionInsight["styles"];
  tip: string;
  itemId: string;
  kind: PeriodKind;
  periodId: string;
  isAdmin: boolean;
}) {
  const [selectedStyle, setSelectedStyle] = useState(0);
  const [selectedOption, setSelectedOption] = useState(0);

  const [showRejectionForm, setShowRejectionForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  // Locally saved edited message.
  const [editedMessage, setEditedMessage] = useState("");

  // Temporary textarea draft while editing.
  const [editingDraft, setEditingDraft] = useState("");
  const [isEditingMessage, setIsEditingMessage] = useState(false);

  const { data: feedback = [], isLoading: isFeedbackLoading } =
    useCustomerRetentionFeedback(kind, periodId);

  const saveFeedback = useSaveCustomerRetentionFeedback();

  const activeStyle = styles[selectedStyle];
  const activeMessage = activeStyle?.messages[selectedOption];

  const savedFeedback = feedback.find(
    (entry) => entry.messageId === activeMessage?.id,
  );

  const displayMessage =
    savedFeedback?.decision === "approved" && savedFeedback.editedMessage
      ? savedFeedback.editedMessage
      : (activeMessage?.text ?? "");

  const originalMessage = activeMessage?.text ?? "";

  const hasEditedMessage = editedMessage.trim() !== originalMessage.trim();

  useEffect(() => {
    setEditedMessage(displayMessage);
    setEditingDraft(displayMessage);
    setIsEditingMessage(false);
  }, [activeMessage?.id, displayMessage]);

  if (!activeStyle || !activeMessage) return null;

  const isSaving = saveFeedback.isPending || isFeedbackLoading;

  // Reset temporary UI state when changing messages or actions.
  function resetMessageActions() {
    setShowRejectionForm(false);
    setRejectionReason("");
    setIsEditingMessage(false);
    setEditingDraft(editedMessage);
  }

  function startEditing() {
    setEditingDraft(editedMessage);
    setShowRejectionForm(false);
    setRejectionReason("");
    setIsEditingMessage(true);
  }

  function cancelEditing() {
    setEditingDraft(editedMessage);
    setIsEditingMessage(false);
  }

  function saveEditedMessage() {
    const normalized = editingDraft.trim();

    if (!normalized) {
      toast.error("Message cannot be empty");
      return;
    }

    setEditedMessage(normalized);
    setIsEditingMessage(false);

    toast.success("Edit saved. Approve the message to record your changes.");
  }

  async function handleFeedback(
    decision: "approved" | "disapproved",
    reason: string | null = null,
  ) {
    if (!isAdmin || !periodId || isSaving) return;

    const normalizedEditedMessage = editedMessage.trim();

    const finalEditedMessage =
      decision === "approved" &&
      normalizedEditedMessage !== originalMessage.trim()
        ? normalizedEditedMessage
        : null;

    if (decision === "approved" && !normalizedEditedMessage) {
      toast.error("Message cannot be empty");
      return;
    }

    try {
      await saveFeedback.mutateAsync({
        kind,
        periodId,
        messageId: activeMessage.id,
        retentionItemId: itemId,
        styleId: activeStyle.id,
        styleTitle: activeStyle.title,
        optionIndex: selectedOption,

        // Always preserve the original AI suggestion.
        message: activeMessage.text,

        // Only persist the edited version when it differs.
        editedMessage: finalEditedMessage,

        decision,
        rejectionReason: decision === "disapproved" ? reason : null,
        style: null,
      });

      setShowRejectionForm(false);
      setRejectionReason("");
      setIsEditingMessage(false);

      toast.success(
        decision === "approved"
          ? finalEditedMessage
            ? "Edited message approved"
            : "Message approved"
          : "Message marked as not suitable",
      );
    } catch (error) {
      console.error("[Retention Feedback] Save failed:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't save your feedback. Please try again.",
      );
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Section heading */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-bold text-[#343d4c] dark:text-[#e8ecf4]">
            Personalized message
          </p>
          <p className="mt-0.5 text-[10px] text-[#929baa] dark:text-[#8997ac]">
            Choose a style and review the suggestion
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#e8ebf0] bg-white/40 px-2 py-1 text-[9px] font-semibold text-[#7b8798] dark:border-white/[0.08] dark:bg-white/[0.025] dark:text-[#aab6c8]">
          <Sparkles size={10} />
          AI generated
        </span>
      </div>

      {/* Message style selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <BodyLabel>Message style</BodyLabel>
          <span className="text-[9px] tabular-nums text-[#929baa] dark:text-[#8997ac]">
            {selectedStyle + 1}/{styles.length}
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {styles.map((style, index) => {
            const active = selectedStyle === index;

            return (
              <button
                key={style.id}
                type="button"
                onClick={() => {
                  setSelectedStyle(index);
                  setSelectedOption(0);
                  resetMessageActions();
                }}
                aria-pressed={active}
                className={`
                shrink-0 rounded-lg border px-3 py-1.5
                text-[10px] font-semibold transition-colors
                ${
                  active
                    ? "border-[#244074]/30 bg-[#244074]/[0.07] text-[#244074] dark:border-blue-400/25 dark:bg-blue-400/[0.09] dark:text-blue-300"
                    : "border-[#e8ebf0] bg-white/30 text-[#737d8d] hover:border-[#244074]/25 hover:text-[#244074] dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-[#aab4c4] dark:hover:text-white"
                }
              `}
              >
                {style.title}
              </button>
            );
          })}
        </div>

        <p className="text-[10px] leading-relaxed text-[#929baa] dark:text-[#8997ac]">
          {activeStyle.description}
        </p>
      </div>

      {/* Message preview */}
      <div className="overflow-hidden rounded-xl border border-[#e9edf2] bg-white/25 dark:border-white/[0.08] dark:bg-white/[0.02]">
        {/* Preview header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#e9edf2] px-3 py-2.5 dark:border-white/[0.07]">
          <div className="flex items-center gap-2">
            <MessageCircle
              size={13}
              className="text-[#8994a3] dark:text-[#9ca9bc]"
            />
            <span className="text-[10px] font-bold text-[#566174] dark:text-[#c4cede]">
              Message preview
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#e8ebf0] bg-white/50 p-0.5 dark:border-white/[0.07] dark:bg-white/[0.025]">
            {activeStyle.messages.map((_, index) => {
              const active = selectedOption === index;

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => {
                    setSelectedOption(index);
                    resetMessageActions();
                  }}
                  aria-pressed={active}
                  className={`
                  rounded-md px-2.5 py-1 text-[9px] font-semibold
                  transition-colors
                  ${
                    active
                      ? "bg-[#244074] text-white shadow-sm"
                      : "text-[#8993a3] hover:text-[#4b5565] dark:text-[#8997ac] dark:hover:text-white"
                  }
                `}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 p-3">
          {/* Message toolbar */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#929baa] dark:text-[#8997ac]">
              {isEditingMessage ? "Editing message" : "Suggested message"}
            </span>

            <div className="flex items-center gap-1">
              {!isEditingMessage && isAdmin && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={startEditing}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold text-[#526b94] transition-colors hover:bg-[#244074]/[0.06] disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-400/10"
                >
                  <Pencil size={11} />
                  Edit
                </button>
              )}

              <span
                aria-hidden
                className=" h-3.5 w-px shrink-0 bg-gray-200 dark:bg-white/35"
              />

              {!isEditingMessage && (
                <button
                  type="button"
                  onClick={() =>
                    copyMessage(
                      hasEditedMessage ? editedMessage : originalMessage,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold text-[#526b94] transition-colors hover:bg-[#244074]/[0.06] dark:text-blue-300 dark:hover:bg-blue-400/10"
                >
                  <Copy size={11} />
                  Copy
                </button>
              )}
            </div>
          </div>

          {/* Editing mode */}
          {isEditingMessage ? (
            <div className="space-y-2">
              <textarea
                value={editingDraft}
                onChange={(event) => setEditingDraft(event.target.value)}
                maxLength={2000}
                rows={5}
                disabled={isSaving}
                placeholder="Edit the suggested message..."
                className="
                w-full resize-y rounded-lg border
                border-[#dce3ed] bg-white/70 px-3 py-2.5
                text-[12px] leading-relaxed text-[#4b5565]
                outline-none transition-all
                focus:border-[#244074]/50 focus:ring-2 focus:ring-[#244074]/10
                disabled:cursor-not-allowed disabled:opacity-50
                dark:border-white/10 dark:bg-[#1b2432]
                dark:text-[#e8ecf4]
              "
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9px] text-[#929baa] dark:text-[#8997ac]">
                  {editingDraft.length}/2000 characters
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={cancelEditing}
                    className="rounded-lg px-3 py-1.5 text-[10px] font-semibold text-[#737d8d] hover:bg-black/5 disabled:opacity-50 dark:text-[#aab4c4] dark:hover:bg-white/5"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={isSaving || !editingDraft.trim()}
                    onClick={saveEditedMessage}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#244074] px-3 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-[#1b3158] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check size={11} />
                    Save edit
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Original message */}
              <div className="rounded-lg border border-[#e9edf2] bg-white/40 px-3.5 py-3 dark:border-white/[0.07] dark:bg-white/[0.025]">
                <p className="whitespace-pre-wrap text-[12px] italic leading-[1.75] text-[#566174] dark:text-[#c4cede]">
                  “{originalMessage}”
                </p>
              </div>

              {/* Edited message */}
              {hasEditedMessage && (
                <div className="rounded-lg border border-[#244074]/15 bg-[#244074]/[0.035] px-3.5 py-3 dark:border-blue-400/15 dark:bg-blue-400/[0.035]">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#526b94] dark:text-blue-300">
                      Your edited version
                    </span>

                    <span
                      className={`text-[9px] font-semibold ${
                        savedFeedback?.decision === "approved"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-[#526b94] dark:text-blue-300"
                      }`}
                    >
                      {savedFeedback?.decision === "approved"
                        ? "Approved"
                        : "Pending approval"}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap text-[12px] italic leading-[1.75] text-[#405477] dark:text-[#c3d2eb]">
                    “{editedMessage}”
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Feedback controls */}
          {isAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e9edf2] pt-3 dark:border-white/[0.07]">
              <span className="text-[10px] font-medium text-[#929baa] dark:text-[#8997ac]">
                Message feedback
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isSaving || isEditingMessage}
                  onClick={() => handleFeedback("approved")}
                  aria-pressed={savedFeedback?.decision === "approved"}
                  className={`
                  inline-flex items-center gap-1.5 rounded-lg border
                  px-2.5 py-1.5 text-[10px] font-semibold
                  transition-colors disabled:cursor-not-allowed disabled:opacity-50
                  ${
                    savedFeedback?.decision === "approved"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300"
                      : "border-[#e5e9ef] bg-white/40 text-[#667085] hover:border-emerald-300 hover:text-emerald-700 dark:border-white/10 dark:bg-white/[0.025] dark:text-[#aab4c4] dark:hover:border-emerald-400/30"
                  }
                `}
                >
                  <Check size={12} />
                  {savedFeedback?.decision === "approved"
                    ? "Approved"
                    : "Approve"}
                </button>

                <button
                  type="button"
                  disabled={isSaving || isEditingMessage}
                  onClick={() => {
                    if (showRejectionForm) {
                      setShowRejectionForm(false);
                      return;
                    }

                    setRejectionReason(
                      savedFeedback?.decision === "disapproved"
                        ? (savedFeedback.rejectionReason ?? "")
                        : "",
                    );

                    setShowRejectionForm(true);
                  }}
                  aria-pressed={savedFeedback?.decision === "disapproved"}
                  className={`
                  inline-flex items-center gap-1.5 rounded-lg border
                  px-2.5 py-1.5 text-[10px] font-semibold
                  transition-colors disabled:cursor-not-allowed disabled:opacity-50
                  ${
                    savedFeedback?.decision === "disapproved"
                      ? "border-red-300 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300"
                      : "border-[#e5e9ef] bg-white/40 text-[#667085] hover:border-red-300 hover:text-red-700 dark:border-white/10 dark:bg-white/[0.025] dark:text-[#aab4c4] dark:hover:border-red-400/30"
                  }
                `}
                >
                  <ThumbsDown size={12} />
                  {savedFeedback?.decision === "disapproved"
                    ? "Disapproved"
                    : "Disapprove"}
                </button>
              </div>
            </div>
          )}

          {/* Rejection reason */}
          {showRejectionForm && (
            <div className="space-y-2.5 rounded-lg border border-red-200/70 bg-red-50/40 p-3 dark:border-red-400/15 dark:bg-red-400/[0.035]">
              <div>
                <p className="text-[11px] font-bold text-red-800 dark:text-red-200">
                  Why isn&rsquo;t this suitable?
                </p>
                <p className="mt-0.5 text-[10px] text-red-700/70 dark:text-red-300/70">
                  Help improve future suggestions.
                </p>
              </div>

              <textarea
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                placeholder="What should be improved?"
                maxLength={500}
                rows={3}
                disabled={isSaving}
                className="
                w-full resize-none rounded-lg border
                border-red-200 bg-white/70 px-3 py-2
                text-[11px] leading-relaxed text-[#424955]
                outline-none transition-all
                placeholder:text-[#aaa0a7]
                focus:border-red-400 focus:ring-2 focus:ring-red-100
                disabled:opacity-50
                dark:border-red-400/20 dark:bg-[#1b2432]
                dark:text-[#e8ecf4] dark:placeholder:text-[#887c8b]
              "
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9px] text-[#93838c] dark:text-[#a99aa9]">
                  {rejectionReason.length}/500 · Optional
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      setShowRejectionForm(false);
                      setRejectionReason("");
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-[#756773] hover:bg-red-100/70 disabled:opacity-50 dark:text-[#c0b2c1] dark:hover:bg-white/[0.06]"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      handleFeedback(
                        "disapproved",
                        rejectionReason.trim() || null,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ThumbsDown size={11} />
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Saved feedback */}
          {savedFeedback && (
            <div className="space-y-1">
              <p className="text-[9px] text-[#929baa] dark:text-[#8997ac]">
                {savedFeedback.decision === "approved"
                  ? savedFeedback.editedMessage
                    ? "Approved with your edits."
                    : "This message has been approved."
                  : "This message has been marked as not suitable."}
              </p>

              {savedFeedback.decision === "disapproved" &&
                savedFeedback.rejectionReason && (
                  <p className="rounded-lg border border-red-200/60 bg-red-50/30 px-2.5 py-2 text-[10px] leading-relaxed text-red-700 dark:border-red-400/15 dark:bg-red-400/[0.025] dark:text-red-300">
                    <span className="font-bold">Feedback: </span>
                    {savedFeedback.rejectionReason}
                  </p>
                )}
            </div>
          )}
        </div>
      </div>

      {/* Personalization tip */}
      {tip && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#e9edf2] bg-white/25 px-3 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.02]">
          <Sparkles
            size={13}
            className="mt-0.5 shrink-0 text-[#8795aa] dark:text-blue-300"
          />

          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-wide text-[#7d899b] dark:text-blue-300">
              Personalization tip
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#526477] dark:text-[#b2bdce]">
              {tip}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
