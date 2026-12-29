"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  Check,
  Copy,
  Download,
  Link2,
  QrCode,
  Ticket,
  Wand2,
} from "lucide-react";
import QRCode from "react-qr-code";

import { useOfferForm } from "@/providers/OfferFormContext";
import OfferStepCard from "./OfferStepCard";
import { offerLink } from "./offerDealConfig";
import { offerOccasion } from "./festivals";

/**
 * Compact copy control used inside the right edge of an input.
 */
function InlineCopyButton({
  onClick,
  copied,
  disabled = false,
  label,
}: {
  onClick: () => void;
  copied: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={copied ? "Copied" : label}
      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#8b96a8] transition-all duration-200 hover:bg-emerald-50 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#9ba8bb] dark:hover:bg-emerald-400/10 dark:hover:text-emerald-300"
    >
      {copied ? (
        <Check
          size={15}
          className="animate-in zoom-in duration-200 text-emerald-600 dark:text-emerald-400"
        />
      ) : (
        <Copy size={15} />
      )}
    </button>
  );
}

/**
 * Step 4 — Promo code and QR sharing.
 */
export default function OfferPromoCode() {
  const { form, updateField } = useOfferForm();

  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const offerUrl = offerLink(form.code);
  const festival = offerOccasion(form.festival, form.customFestival);

  const generate = () => {
    const stem = festival?.code ?? "OFFER";
    const suffix =
      form.discountKind === "percentage" && form.value > 0
        ? String(form.value)
        : "";

    updateField("code", `${stem}${suffix}`);
  };

  const copy = async () => {
    if (!form.code) return;

    try {
      await navigator.clipboard.writeText(form.code);
      setCopied(true);
      toast.success("Promo code copied");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy the code");
    }
  };

  const copyLink = async () => {
    if (!offerUrl) return;

    try {
      await navigator.clipboard.writeText(offerUrl);
      setLinkCopied(true);
      toast.success("Offer link copied");
      window.setTimeout(() => setLinkCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const downloadQr = () => {
    const svg = document.getElementById("offer-qr");
    if (!svg) return;

    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([source], {
      type: "image/svg+xml;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `offer-${form.code.toLowerCase() || "code"}.svg`;
    a.click();

    URL.revokeObjectURL(url);
  };

  return (
    <OfferStepCard
      step={4}
      title="Promo Code"
      subtitle="Create a memorable code customers can redeem at checkout."
      icon={Ticket}
      accent="amber"
    >
      <div className="space-y-5">
        {/* Promo code spotlight */}
        <div className="relative">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {/* Promo code input */}
            <div className="relative min-w-0 flex-1">
              <input
                id="offer-code"
                type="text"
                value={form.code}
                onChange={(e) =>
                  updateField("code", e.target.value.toUpperCase())
                }
                placeholder="Enter promo code..."
                aria-label="Promo code"
                className="h-12 w-full rounded-xl border border-[#e1e6ee] bg-white px-4 pr-12 font-mono text-sm font-bold tracking-[0.12em] text-[#244074] outline-none transition-all duration-200 placeholder:font-medium placeholder:tracking-normal placeholder:text-[#aab5c5] focus:border-[#7895c4] focus:ring-2 focus:ring-[#244074]/10 dark:border-white/10 dark:bg-white/[0.03] dark:text-blue-300 dark:placeholder:text-[#68758a]"
              />

              <InlineCopyButton
                onClick={copy}
                copied={copied}
                disabled={!form.code}
                label="Copy promo code"
              />
            </div>

            {/* Compact Generate button */}
            <button
              type="button"
              onClick={generate}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 self-end rounded-xl bg-[#244074] px-4 text-[12px] font-semibold text-white transition-all duration-200 hover:bg-[#1b3159] active:scale-[0.98] sm:h-12 sm:self-auto dark:bg-blue-400 dark:text-[#101827] dark:hover:bg-blue-300"
            >
              <Wand2 size={14} />
              Generate
            </button>
          </div>
        </div>

        {/* QR and sharing area */}
        <div className="overflow-hidden rounded-2xl border border-[#e5e9f0] bg-white dark:border-white/10 dark:bg-[#171e2b]">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf0f4] px-4 py-3.5 dark:border-white/10 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#edf3ff] text-[#244074] dark:bg-blue-400/10 dark:text-blue-300">
                <QrCode size={16} />
              </span>

              <div>
                <p className="text-sm font-bold text-[#202124] dark:text-[#e8ecf4]">
                  Share your offer
                </p>
                <p className="mt-0.5 text-[11px] text-[#8b96a8] dark:text-[#9ba8bb]">
                  Let customers access it with a scan or link
                </p>
              </div>
            </div>
          </div>

          {!form.code ? (
            <div className="flex flex-col items-center px-5 py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#dce5f3] bg-[#f8faff] text-[#a0aec0] dark:border-white/10 dark:bg-white/5">
                <QrCode size={28} strokeWidth={1.5} />
              </div>

              <p className="mt-3 text-[13px] font-semibold text-[#5f6368] dark:text-[#c3ccdc]">
                Your QR code will appear here
              </p>

              <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#9aa0a6] dark:text-[#9ba8bb]">
                Generate or enter a promo code above to create its shareable
                link and QR code.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)]">
              {/* QR spotlight */}
              <div className="flex flex-col items-center justify-center border-b border-[#edf0f4] bg-gradient-to-br from-[#f8faff] to-[#eef4ff] px-5 py-6 dark:border-white/10 dark:from-[#192438] dark:to-[#172235] sm:border-b-0 sm:border-r sm:px-6">
                <div className="rounded-2xl border border-white bg-white p-3.5 shadow-[0_4px_18px_rgba(36,64,116,0.08)] dark:border-white/10">
                  <QRCode
                    id="offer-qr"
                    value={offerUrl}
                    size={256}
                    level="M"
                    style={{ height: 160, width: 160 }}
                    viewBox="0 0 256 256"
                  />
                </div>

                <div className="mt-3 flex items-center gap-1.5 rounded-full border border-[#dce5f3] bg-white/80 px-3 py-1.5 dark:border-white/10 dark:bg-white/5">
                  <QrCode
                    size={11}
                    className="text-[#244074] dark:text-blue-300"
                  />
                  <span className="text-[10px] font-semibold text-[#5f6368] dark:text-[#c3ccdc]">
                    Scan to open
                  </span>
                </div>

                {/* Secondary QR download action */}
                <button
                  type="button"
                  onClick={downloadQr}
                  className="mt-3 inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#dce5f3] bg-white px-4 text-[11px] font-semibold text-[#244074] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#b9cce8] hover:bg-[#f8faff] dark:border-white/10 dark:bg-white/5 dark:text-blue-300 dark:hover:bg-white/10"
                >
                  <Download size={13} />
                  Download QR
                </button>

                <p className="mt-1.5 text-[10px] text-[#9aa0a6] dark:text-[#9ba8bb]">
                  SVG · Scalable for print
                </p>
              </div>

              {/* Share link panel */}
              <div className="flex min-w-0 flex-col justify-center p-4 sm:p-5">
                <div className="mb-3">
                  <p className="flex items-center gap-2 text-[12px] font-semibold text-[#3c4043] dark:text-[#e8ecf4]">
                    <Link2
                      size={14}
                      className="text-[#244074] dark:text-blue-300"
                    />
                    Shareable offer link
                  </p>

                  <p className="mt-1 text-[11px] leading-relaxed text-[#8b96a8] dark:text-[#9ba8bb]">
                    Copy this link to share your offer with customers.
                  </p>
                </div>

                <div className="relative">
                  <input
                    readOnly
                    value={offerUrl}
                    aria-label="Offer link"
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-11 w-full min-w-0 rounded-xl border border-[#e1e6ee] bg-[#f8f9fa] pl-3.5 pr-12 text-[12px] text-[#5f6368] outline-none transition focus:border-[#9bb3dc] focus:ring-2 focus:ring-[#244074]/5 dark:border-white/10 dark:bg-white/5 dark:text-[#c3ccdc]"
                  />

                  <InlineCopyButton
                    onClick={copyLink}
                    copied={linkCopied}
                    label="Copy offer link"
                  />
                </div>

                {/* Placeholder notice */}
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3 py-2.5 dark:border-amber-400/15 dark:bg-amber-400/5">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />

                  <p className="text-[10px] leading-relaxed text-amber-800 dark:text-amber-200">
                    Placeholder link — the short-link service isn&apos;t built
                    yet, so this address won&apos;t open. The QR encodes it
                    as-is.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </OfferStepCard>
  );
}
