import {
  CashFlowTrendSkeleton,
  ExpensesByCategorySkeleton,
  MonthlyExpenseTrendSkeleton,
  BudgetVsActualSkeleton,
  ExpenseBudgetGaugesSkeleton,
  ExpenseCardSkeleton,
} from "@/components/expenses/ExpenseAnalyticsSkeletons";

export default function ExpenseAnalyticsLoading() {
  return (
    <div className="flex min-h-screen flex-col gap-6">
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
  );
}
