"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, Map, Utensils, Armchair } from "lucide-react";

import type { LiveTable } from "@/lib/mockData/mock-live-tables";
import { useLiveTables, useTableLiveSales } from "@/hooks/useLiveTables";
import { LIVE_TABLES_KEY } from "@/hooks/useLiveTables";
import LiveStatBar from "@/components/dashboardComponents/liveTables/LiveStatBar";
import TableTicketCards from "@/components/dashboardComponents/liveTables/TableTicketCards";
import HeaderActionButton from "@/components/ui/HeaderActionButton";
import {
  FloorPlanSkeleton,
  GridViewSkeleton,
  LiveTablesSkeleton,
} from "@/components/dashboardComponents/liveTables/LiveTablesSkeletons";
import PageHeader from "@/components/ui/PageHeader";

const FloorPlanView = dynamic(
  () => import("@/components/dashboardComponents/liveTables/FloorPlanVIew"),
);
const GridView = dynamic(
  () => import("@/components/dashboardComponents/liveTables/GridView"),
);
const TableDetail = dynamic(
  () => import("@/components/dashboardComponents/liveTables/TableDetail"),
);
const AddTableModal = dynamic(
  () => import("@/components/dashboardComponents/liveTables/AddTableModal"),
);

type Tab = "floor" | "grid";

export default function LiveTablesPage() {
  const [tab, setTab] = useState<Tab>("grid");
  const [selectedTable, setSelectedTable] = useState<LiveTable | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [hasOpenedAddModal, setHasOpenedAddModal] = useState(false);

  const [detailTable, setDetailTable] = useState<LiveTable | null>(null);
  const [hasOpenedDetail, setHasOpenedDetail] = useState(false);
  const [editingTable, setEditingTable] = useState<LiveTable | null>(null);

  const queryClient = useQueryClient();
  const { data: tables = [], isLoading, isError } = useLiveTables();
  const { data: liveSales = 0 } = useTableLiveSales();

  const handleTableCreated = () => {
    queryClient.invalidateQueries({ queryKey: LIVE_TABLES_KEY });
  };

  const handleEditTable = (table: LiveTable) => {
    setEditingTable(table);
    setHasOpenedAddModal(true);
    setAddModalOpen(true);
  };

  const handleViewDetails = (table: LiveTable) => {
    setDetailTable(table);
    setHasOpenedDetail(true);
  };

  const indoorTables = tables.filter((t) => t.zone === "indoor");
  const outdoorTables = tables.filter((t) => t.zone === "outdoor");
  const openTables = tables.filter((t) => t.status === "free").length;
  const totalTables = indoorTables.length + outdoorTables.length;
  const occupancyPct = totalTables
    ? ((indoorTables.filter((t) => t.status === "occupied").length +
        outdoorTables.filter((t) => t.status === "occupied").length) /
        totalTables) *
      100
    : 0;

  return (
    <div className="min-h-screen bg-surface-page px-6 py-5 sm:py-8 md:px-10 dark:bg-[#0f1420]">
      <div className="w-full mx-auto flex flex-col ">
        {/* mb-4 rather than the module's mb-6: the view toggle below sits
            closer to the rule here. */}
        <PageHeader
          className="mb-4"
          title="Live Tables"
          subtitle="Manage your restaurant floor plan and monitor seating in real-time."
          actions={
            <HeaderActionButton
              variant="dashed"
              icon={Armchair}
              hideLabelOnMobile
              label="Add Table"
              onClick={() => {
                setEditingTable(null);
                setHasOpenedAddModal(true);
                setAddModalOpen(true);
              }}
            />
          }
          spaceBelow={false}
        />

        {/* ── Main panel ── */}
        <div className="flex flex-col gap-4">
          {/* View toggle */}
          <div
            role="radiogroup"
            aria-label="Table view"
            className="flex w-fit items-center gap-1 rounded-xl bg-[#e4f2fe] p-1 dark:bg-white/10"
          >
            {[
              { id: "grid", label: "Grid View", icon: LayoutGrid },
              { id: "floor", label: "Floor Plan", icon: Map },
            ].map(({ id, label, icon: Icon }) => {
              const selected = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTab(id as Tab)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#e4f2fe] dark:focus-visible:ring-offset-[#242a38] ${
                    selected
                      ? "bg-white font-semibold text-blue-950 shadow-sm dark:bg-white/15 dark:text-[#e8ecf4] dark:shadow-none"
                      : "font-semibold text-blue-800 hover:text-blue-950 dark:text-[#a8c4ee] dark:hover:text-white"
                  }`}
                >
                  <Icon size={14} />
                  <span className="text-[11px] sm:text-[13px]"> {label}</span>
                </button>
              );
            })}
          </div>

          {isLoading ? (
            <LiveTablesSkeleton />
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#e3e3e3] bg-white p-8 text-center sm:p-16 dark:border-white/10 dark:bg-[#161d2e]">
              <p className="text-sm text-[#d93025] dark:text-[#f87171]">
                Failed to load tables
              </p>
              <p className="text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                Please check your connection and try again.
              </p>
            </div>
          ) : tables.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#e3e3e3] bg-white p-8 text-center sm:p-16 dark:border-white/10 dark:bg-[#161d2e]">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f1f3f4] dark:bg-white/10">
                <Utensils className="h-6 w-6 text-[#9aa0a6] dark:text-[#9aa6bd]" />
              </div>
              <p className="text-sm text-[#3c4043] dark:text-[#e8ecf4]">
                No tables yet
              </p>
              <p className="text-xs text-[#9aa0a6] dark:text-[#9aa6bd]">
                Tables you add will appear here.
              </p>
            </div>
          ) : (
            <>
              {/* ── Stat bar (floor plan only) ── */}
              {tab === "floor" && (
                <LiveStatBar
                  occupancyPct={occupancyPct}
                  openTables={openTables}
                  liveSales={liveSales}
                />
              )}

              {/* ── Views ── */}
              <Suspense
                fallback={
                  tab === "floor" ? <FloorPlanSkeleton /> : <GridViewSkeleton />
                }
              >
                {tab === "floor" ? (
                  <FloorPlanView
                    indoorTables={indoorTables}
                    outdoorTables={outdoorTables}
                    selectedTableId={selectedTable?._id ?? null}
                    onSelectTable={setSelectedTable}
                    onViewDetails={handleViewDetails}
                  />
                ) : (
                  <GridView
                    tables={tables}
                    selectedTableId={selectedTable?._id ?? null}
                    onSelectTable={setSelectedTable}
                    onEditTable={handleEditTable}
                    onTableDeleted={handleTableCreated}
                    onTableChanged={handleTableCreated}
                    onViewDetails={handleViewDetails}
                  />
                )}
              </Suspense>

              {/* ── Assigned tickets ──
                  Lives here rather than inside GridView so a table picked on
                  the floor plan highlights its card too. Fed the unfiltered
                  `tables`: the status pills inside GridView filter that grid,
                  not this summary. */}
              <div className="mt-6">
                <TableTicketCards
                  tables={tables}
                  selectedTableId={selectedTable?._id ?? null}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Lazy-mount on first use, then keep mounted so the drawer can finish
          its close transition after the selected table is cleared. */}
      {hasOpenedDetail && (
        <Suspense fallback={null}>
          <TableDetail
            table={detailTable}
            open={!!detailTable}
            onClose={() => setDetailTable(null)}
          />
        </Suspense>
      )}

      {hasOpenedAddModal && (
        <Suspense fallback={null}>
          <AddTableModal
            open={addModalOpen}
            onClose={() => {
              setAddModalOpen(false);
            }}
            onCreated={handleTableCreated}
            editingTable={editingTable}
          />
        </Suspense>
      )}
    </div>
  );
}
