"use client";

import { Trophy } from "lucide-react";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { ChartCard } from "@/components/dashboardComponents/chartCard";

type Rank = 1 | 2 | 3;

export type TopProduct = {
  rank: Rank;
  productName: string;
  noOfSale: number;
  totalRevenue: number;
  netProfit: number;
  itemDiscount: number;
  score: number;
};

type TopProductProps = {
  topProducts: TopProduct[];
};

type SingleProductProps = {
  product: TopProduct;
};

/** The medal colours, as a tinted disc framed in its own hue. */
const rankStyles: Record<Rank, string> = {
  1: "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300",
  2: "border-gray-200 bg-gray-50 text-gray-600 dark:border-white/15 dark:bg-white/10 dark:text-[#c3ccdc]",
  3: "border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-400/25 dark:bg-orange-400/10 dark:text-orange-300",
};

const TopProductItem = ({ product }: SingleProductProps) => {
  const styles = rankStyles[product.rank];
  const { currency } = useCurrency();

  const hasDiscount = product.itemDiscount > 0;
  const originalRevenue = product.totalRevenue + product.itemDiscount;

  const formatAmount = (amount: number) =>
    formatCurrencySymbol(amount, currency.symbol, currency.locale);

  return (
    <div className="-mx-2 flex items-center justify-between gap-3 rounded-md border-b border-[#e8eaed] px-2 py-3 transition-colors last:border-0 hover:bg-[#f8f9fa] dark:border-white/10 dark:hover:bg-white/5">
      {/* Product information */}
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${styles}`}
        >
          {product.rank}
        </span>

        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#3c4043] dark:text-[#e8ecf4]">
            {product.productName}
          </p>

          <div className=" flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#9aa0a6] dark:text-[#9aa6bd]">
              {product.noOfSale} {product.noOfSale === 1 ? "sale" : "sales"}
            </span>

            <span className="text-[#c5c9ce] dark:text-white/20">·</span>

            {/* <span className="inline-flex items-center rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
              {product.score.toFixed(1)} pts
            </span> */}

            {hasDiscount && (
              <div className=" flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[#9aa0a6] line-through dark:text-[#7f8ba3]">
                  {formatAmount(originalRevenue)}
                </span>

                <span className="inline-flex items-center rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-400">
                  {formatAmount(product.itemDiscount)} off
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Revenue and profit */}
      <div className="shrink-0 text-right flex flex-col items-right justify-end  ">
        <div className="flex flex-row items-center justify-end gap-2">
          {" "}
          {hasDiscount && (
            <p className="mt-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              After discount:
            </p>
          )}{" "}
          <p className="text-[12px] tracking-wide font-semibold tabular-nums text-[#1e8e3e] dark:text-[#10b981]">
            {formatAmount(product.totalRevenue)}
          </p>
        </div>
        <p className="mt-1 text-[11px] font-medium tabular-nums text-[#64748b] dark:text-[#a5b4c8]">
          Profit: {formatAmount(product.netProfit)}
        </p>
      </div>
    </div>
  );
};

const TopItems = ({ topProducts }: TopProductProps) => {
  const hasData = topProducts && topProducts.length > 0;

  // console.log("TopProducts", topProducts);

  return (
    <ChartCard
      icon={Trophy}
      // Amber, as before: Tailwind's amber-600 / amber-200 / amber-50.
      iconColor="#d97706"
      iconBorder="#fde68a"
      iconBg="#fffbeb"
      title="Top 3 Items Today"
      info={{
        heading: "How items are ranked",
        body: "Today's top three products are ranked using a weighted performance score: net profit (45%), units sold (35%), and total revenue (20%). A higher score indicates stronger overall performance. Revenue and profit are shown separately.",
      }}
      subtitle="Today's session best 3 performers based on sales, revenue & profit"
      className="flex-1"
    >
      {/* Body */}
      {!hasData ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
            <Trophy size={24} className="text-gray-500 dark:text-[#9aa6bd]" />
          </div>
          <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
            No sales yet
          </p>
          <p className="mt-1 text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
            Today&apos;s best sellers will appear here
          </p>
        </div>
      ) : (
        <div className="mt-1">
          {topProducts.map((product) => (
            <TopProductItem key={product.rank} product={product} />
          ))}
        </div>
      )}
    </ChartCard>
  );
};

export default TopItems;
