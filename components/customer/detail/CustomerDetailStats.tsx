"use client";

import { Star, DollarSign, ShoppingBag, CreditCard } from "lucide-react";
import type { Customer } from "@/lib/types/customer";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatAmount, formatCurrencySymbol } from "@/utils/helper";
import StatCard, { type StatSpec } from "@/components/ui/StatCard";
import { STAT_ROW } from "@/components/dashboardComponents/overviewDash/statRow";
import { cn } from "@/lib/utils";
import { CustomerStatSkeleton } from "@/components/dashboardComponents/customersDash/CustomerSkeletons";

/**
 * The four headline figures, built from a spec list and rendered through the
 * shared StatCard — the same construction as the employee detail grid.
 *
 * No RANGE tags: this page has no date filter, so every figure is all-time
 * and a tag on each would say nothing.
 */
export default function CustomerDetailStats({
  customer,
  totalSpent,
  totalOrders,
  loading = false,
}: {
  customer: Customer;
  totalSpent: number;
  totalOrders: number;
  loading?: boolean;
}) {
  const { currency } = useCurrency();
  const money = (amount: number) =>
    formatCurrencySymbol(amount, currency.symbol, currency.locale);

  if (loading) {
    return (
      <div className={`mb-6 ${STAT_ROW}`}>
        {Array.from({ length: 4 }).map((_, i) => (
          <CustomerStatSkeleton key={i} />
        ))}
      </div>
    );
  }

  const owesMoney = (customer.totalDueAmount ?? 0) > 0;

  const stats: StatSpec[] = [
    {
      key: "loyalty",
      label: "Loyalty Points",
      value: (
        <>
          {formatAmount(customer.loyaltyPoint ?? 0, currency.locale)}
          <span className="ml-1 text-[11px] text-gray-400 dark:text-[#7b869b]">
            pts
          </span>
        </>
      ),
      icon: Star,
      iconColor: "text-orange-500",
      bgColor: "bg-orange-50 dark:bg-orange-400/10",
    },
    {
      key: "spent",
      label: "Total Spent",
      value: money(totalSpent),
      icon: DollarSign,
      iconColor: "text-green-500",
      bgColor: "bg-green-50 dark:bg-emerald-400/10",
    },
    {
      key: "orders",
      label: "Total Orders",
      value: totalOrders.toLocaleString(),
      icon: ShoppingBag,
      iconColor: "text-blue-500",
      bgColor: "bg-blue-50 dark:bg-blue-400/10",
    },
    {
      key: "due",
      label: "Due Amount",
      value:
        customer.totalDueAmount !== undefined
          ? money(customer.totalDueAmount)
          : "—",
      icon: CreditCard,
      // Red only while something is actually owed — a customer who owes
      // nothing was reading as a warning.
      ...(owesMoney
        ? {
            iconColor: "text-red-500 dark:text-red-400",
            bgColor: "bg-red-50 dark:bg-red-400/10",
          }
        : {
            iconColor: "text-emerald-500",
            bgColor: "bg-emerald-50 dark:bg-emerald-400/10",
          }),
    },
  ];

  return (
    <div className={cn("mb-6", STAT_ROW)}>
      {stats.map(({ key, ...spec }) => (
        <StatCard key={key} {...spec} />
      ))}
    </div>
  );
}
