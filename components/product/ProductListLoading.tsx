function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-200 dark:bg-white/[0.07] ${className}`}
    />
  );
}

export default function ProductListLoading() {
  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="mx-auto w-full">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 space-y-3">
            <div className="h-6 w-48 animate-pulse rounded-md bg-gray-200 dark:bg-white/10 sm:h-7 sm:w-56" />
            <div className="h-3 w-64 max-w-[80%] animate-pulse rounded bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Date filter and Manage Employees button */}
          <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
            <div className="h-9 w-36 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
          </div>
        </div>

        {/* PageHeader divider */}
        <div className="mb-6 h-px w-full bg-gray-200 dark:bg-white/10" />

        {/* Free Plan Limit Notice */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 dark:border-blue-400/25 dark:bg-blue-400/10">
          <Skeleton className="mt-0.5 h-4 w-4 shrink-0 rounded-full" />

          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-20" />
          </div>

          <Skeleton className="h-4 w-20 shrink-0" />
        </div>

        {/* Search + Column Picker */}
        <div className="mb-4 mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Skeleton className="h-10 w-full flex-1 rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl sm:w-[150px]" />
        </div>

        {/* Product Table */}
        <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <table
            className="w-full table-fixed text-sm"
            style={{ minWidth: "1800px" }}
          >
            <colgroup>
              <col className="w-25" />
              <col className="w-65" />
              <col />
              <col className="w-42" />
              <col className="w-42" />
              <col className="w-40" />
              <col className="w-36" />
              <col className="w-40" />
              <col className="w-36" />
              <col className="w-25" />
            </colgroup>

            <thead>
              <tr className="border-b border-[#e8eaed] dark:border-white/10">
                {[
                  "Profile",
                  "Product",
                  "Description",
                  "Price",
                  "Category",
                  "Tax",
                  "Addons",
                  "Stock",
                  "Low Stock Limit",
                  "Actions",
                ].map((column) => (
                  <th
                    key={column}
                    className="px-4 pb-3 pt-3 text-left font-normal"
                  >
                    <Skeleton
                      className={`h-3 ${
                        column === "Description"
                          ? "w-20"
                          : column === "Low Stock Limit"
                            ? "w-24"
                            : "w-16"
                      }`}
                    />
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {Array.from({ length: 10 }).map((_, index) => (
                <tr
                  key={index}
                  className="border-b border-gray-50 last:border-0 dark:border-white/5"
                >
                  {/* Profile */}
                  <td className="px-4 py-3">
                    <Skeleton className="h-9 w-9 rounded-md" />
                  </td>

                  {/* Product Name + Variant / Discount Badges */}
                  <td className="px-4 py-3">
                    <div className="space-y-2">
                      <Skeleton className="h-3.5 w-32" />

                      <div className="flex items-center gap-2">
                        {index % 3 === 0 && (
                          <Skeleton className="h-4 w-16 rounded-full" />
                        )}
                        {index % 2 === 0 && (
                          <Skeleton className="h-4 w-20 rounded-full" />
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Description */}
                  <td className="px-4 py-3">
                    <Skeleton className="h-3.5 w-36" />
                  </td>

                  {/* Price */}
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-end gap-1.5">
                      <Skeleton className="h-3.5 w-20" />
                      {index % 3 === 0 && <Skeleton className="h-3 w-14" />}
                    </div>
                  </td>

                  {/* Category */}
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-2">
                      <Skeleton className="h-2.5 w-2.5 rounded-full" />
                      <Skeleton className="h-3.5 w-20" />
                    </div>
                  </td>

                  {/* Tax */}
                  <td className="px-4 py-3">
                    <div className="flex justify-center">
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                  </td>

                  {/* Addons */}
                  <td className="px-4 py-3">
                    <div className="flex justify-center">
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                  </td>

                  {/* Stock */}
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1.5">
                      <Skeleton className="h-3.5 w-3.5 rounded" />
                      <Skeleton className="h-3.5 w-10" />
                    </div>
                  </td>

                  {/* Low Stock Limit */}
                  <td className="px-4 py-3">
                    <div className="flex justify-center">
                      <Skeleton className="h-3.5 w-8" />
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Skeleton className="h-7 w-7 rounded-lg" />
                      <Skeleton className="h-7 w-7 rounded-lg" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
          <Skeleton className="h-7 w-24 rounded-lg" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-7 w-20 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
