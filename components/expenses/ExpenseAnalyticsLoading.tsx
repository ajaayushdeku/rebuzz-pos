import {
  CashFlowTrendSkeleton,
  ExpensesByCategorySkeleton,
  MonthlyExpenseTrendSkeleton,
  BudgetVsActualSkeleton,
  ExpenseBudgetGaugesSkeleton,
  ExpenseCardSkeleton,
} from "@/components/expenses/ExpenseAnalyticsSkeletons";
import { PageHeaderSkeleton } from "../ui/PageHeader";

export default function ExpenseAnalyticsLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <PageHeaderSkeleton />

      <div className="space-y-6">
        {/* Cash Flow Trend */}
        <CashFlowTrendSkeleton />

        {/* Expenses by Category */}
        <ExpensesByCategorySkeleton />

        {/* Monthly Expense Trend */}
        <MonthlyExpenseTrendSkeleton />

        {/* Budget vs Actual */}
        <BudgetVsActualSkeleton />

        {/* Expense Budget Gauges */}
        <ExpenseBudgetGaugesSkeleton />

        {/* Cost Health */}
        <ExpenseCardSkeleton />

        {/* Where Money Goes */}
        <ExpenseCardSkeleton />

        {/* Hidden Cost Leaks */}
        <ExpenseCardSkeleton />
      </div>
    </div>
  );
}
