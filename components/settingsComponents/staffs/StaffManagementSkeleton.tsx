function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-100 dark:bg-white/10 ${className}`}
    />
  );
}

const ROWS = Array.from({ length: 10 }, (_, i) => i);

export default function StaffManagementSkeleton() {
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

        {/* Search + filters */}
        <div className="mt-6 mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Skeleton className="h-[42px] w-full rounded-xl sm:w-[280px]" />

          <div className="flex w-full items-center justify-between gap-3 sm:w-fit">
            <Skeleton className="h-[42px] w-full rounded-xl sm:w-[150px] md:w-[170px]" />
            <Skeleton className="h-[42px] w-full rounded-xl sm:w-[150px] md:w-[170px]" />
          </div>
        </div>

        {/* Employee table */}
        <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <table
            className="w-full table-fixed text-sm"
            style={{ minWidth: "1120px" }}
          >
            <colgroup>
              <col className="w-14" />
              <col />
              <col className="w-64" />
              <col className="w-36" />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-24" />
            </colgroup>

            {/* Table header */}
            <thead>
              <tr className="border-b border-[#e8eaed] dark:border-white/10">
                {[
                  "S.No.",
                  "Employee Name",
                  "Email",
                  "Phone",
                  "Role",
                  "Status",
                  "Auto print",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className={`px-4 pb-3 pt-3 ${
                      heading === "Role" ||
                      heading === "Status" ||
                      heading === "Auto print"
                        ? "text-center"
                        : heading === "Actions"
                          ? "text-right"
                          : "text-left"
                    }`}
                  >
                    <Skeleton className="h-3 w-16" />
                  </th>
                ))}
              </tr>
            </thead>

            {/* Table rows */}
            <tbody>
              {ROWS.map((row) => (
                <tr
                  key={row}
                  className="border-b border-gray-50 last:border-0 dark:border-white/10"
                >
                  {/* Serial number */}
                  <td className="px-4 py-4">
                    <Skeleton className="h-3 w-5" />
                  </td>

                  {/* Employee name */}
                  <td className="px-4 py-4">
                    <Skeleton className="h-3.5 w-32" />
                  </td>

                  {/* Email */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-3.5 shrink-0 rounded-full" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                  </td>

                  {/* Phone */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-3.5 shrink-0 rounded-full" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </td>

                  {/* Role */}
                  <td className="px-4 py-4">
                    <div className="flex justify-center">
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-4">
                    <div className="flex justify-center">
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                  </td>

                  {/* Auto print */}
                  <td className="px-4 py-4">
                    <div className="flex justify-center">
                      <Skeleton className="h-5 w-9 rounded-full" />
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-4">
                    <div className="flex items-center justify-end gap-2">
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
          <Skeleton className="h-7 w-20 rounded-lg" />
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-7 w-16 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
