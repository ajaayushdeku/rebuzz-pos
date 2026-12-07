"use client";

import { LucideIcon } from "lucide-react";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { cn } from "@/lib/utils";
import { STAT_ROW_ITEM } from "../overviewDash/statRow";

interface OrderHistoryStatBoxProps {
  label: string;
  value: number;
  icon: LucideIcon;
  iconColor: string;
  bgColor: string;
  valueColor?: string;
  format?: "currency" | "number";
  subText?: string;
  isLoading?: boolean;
}

const OrderHistoryStatBox = ({
  label,
  value,
  icon: Icon,
  iconColor,
  bgColor,
  valueColor = "text-gray-900 dark:text-[#e8ecf4]",
  format = "number",
  subText,
  isLoading = false,
}: OrderHistoryStatBoxProps) => {
  const { currency } = useCurrency();

  if (isLoading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#161d2e]">
        <div className="mb-3 flex items-center justify-between">
          <div className="animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] h-3 w-28" />
          <div className="animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] h-8 w-8 rounded-lg" />
        </div>

        <div className="animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] h-7 w-32" />
        <div className="animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] mt-2 h-3 w-24" />
      </div>
    );
  }

  const displayValue =
    format === "currency"
      ? formatCurrencySymbol(value, currency.symbol, currency.locale)
      : value.toLocaleString();

  return (
    <div
      className={cn(
        "bg-white rounded-xl border border-[#e3e3e3] p-4 dark:bg-[#161d2e] dark:border-white/10",
        STAT_ROW_ITEM,
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="truncate text-[13px] font-medium text-[#5f6368] dark:text-[#a9b4c7]">
          {label}
        </span>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-current/20 ${bgColor ?? "bg-gray-50 dark:bg-white/5"} ${iconColor ?? "text-gray-500 dark:text-[#9aa6bd]"} `}
        >
          <Icon size={16} />
        </div>
      </div>
      <p
        className={`truncate text-2xl font-semibold tracking-tight tabular-nums  ${valueColor}`}
      >
        {displayValue}
      </p>
      {subText && (
        <p className="text-[11px] text-gray-500 truncate tracking-wide dark:text-[#9aa6bd]">
          {subText}
        </p>
      )}
    </div>
  );
};

export default OrderHistoryStatBox;
