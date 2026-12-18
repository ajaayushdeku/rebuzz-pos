"use client";

import { TableCell, TableRow } from "@/components/ui/table";
import { InvoiceItem } from "@/lib/types/invoice";
import { cn } from "@/lib/utils";

interface InvoiceItemsLoadingProps {
  items: InvoiceItem[];
}

function LoadingBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-slate-200/80 dark:bg-white/[0.08]",
        className,
      )}
    />
  );
}

export default function InvoiceItemsLoading({
  items,
}: InvoiceItemsLoadingProps) {
  return (
    <>
      {items.map((item, index) => {
        const showPills = item.isTaxable || (item.discounts?.length ?? 0) > 0;

        return (
          <TableRow
            key={`invoice-item-skeleton-${index}`}
            className="w-full border-b align-top items-start hover:bg-transparent dark:hover:bg-transparent"
          >
            {/* Drag handle */}
            <TableCell className="w-[28px] px-1.5">
              <LoadingBlock className="mt-1.5 h-4 w-4 rounded-sm" />
            </TableCell>

            {/* Product name + picker + conditional pills */}
            <TableCell className="w-[32%] min-w-[190px]">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1">
                  <LoadingBlock className="h-8 flex-1" />
                  <LoadingBlock className="h-8 w-8 shrink-0" />
                </div>

                {showPills && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-1">
                    {item.isTaxable && (
                      <LoadingBlock className="h-5 w-5 rounded-full" />
                    )}

                    {(item.discounts?.length ?? 0) > 0 && (
                      <LoadingBlock className="h-5 w-5 rounded-full" />
                    )}
                  </div>
                )}
              </div>
            </TableCell>

            {/* Description */}
            <TableCell className="w-[24%] min-w-[150px]">
              <LoadingBlock className={`${showPills && "mb-7"} h-8 w-full`} />
            </TableCell>

            {/* Quantity */}
            <TableCell className="relative w-[84px] min-w-[84px]">
              <LoadingBlock className={`${showPills && "mb-7"} h-8 w-full`} />
            </TableCell>

            {/* Unit price */}
            <TableCell className="relative w-[104px] min-w-[104px]">
              <LoadingBlock className={`${showPills && "mb-7"} h-8 w-full`} />
            </TableCell>

            {/* Row total */}
            <TableCell className="w-[132px] min-w-[120px] text-right">
              <div className={`${showPills && "mb-7"} flex justify-end`}>
                <LoadingBlock className="h-4 w-20 rounded-sm" />
              </div>
            </TableCell>

            {/* Taxable toggle */}
            <TableCell className="w-[76px] min-w-[76px]">
              <div className={`${showPills && "mb-7"}  flex justify-center`}>
                <LoadingBlock className="h-5 w-8 rounded-full" />
              </div>
            </TableCell>

            {/* Delete */}
            <TableCell className="w-[44px] min-w-[44px]">
              <div className={`${showPills && "mb-7"}  flex justify-center`}>
                <LoadingBlock className="h-3.5 w-3.5 rounded-sm" />
              </div>
            </TableCell>
          </TableRow>
        );
      })}

      {/* Add item footer */}
      <TableRow className="hover:bg-transparent dark:hover:bg-transparent">
        <TableCell colSpan={8} className="p-0">
          <div className="flex items-center gap-2 px-4 py-3">
            <LoadingBlock className="h-4 w-4 rounded-full" />
            <LoadingBlock className="h-3 w-20 rounded-sm" />
          </div>
        </TableCell>
      </TableRow>
    </>
  );
}
