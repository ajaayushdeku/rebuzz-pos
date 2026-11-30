"use client";

import { useRef, useState } from "react";
import {
  Users,
  DollarSign,
  Clock,
  LayoutGrid,
  Move,
  Check,
  RotateCcw,
  Eye,
} from "lucide-react";
import type { LiveTable, ViewMode } from "@/lib/mockData/mock-live-tables";
import {
  fmtMinutes,
  getStatusColor,
  getStatusLabel,
} from "@/lib/mockData/mock-live-tables";
import { useCurrency } from "@/providers/CurrencyContext";
import { formatCurrencySymbol } from "@/utils/helper";
import { useTableTicket } from "@/hooks/useTableTicket";

// ── Layout persistence (per-browser) ──────────────────────────────────────
// Positions aren't stored by the API, so a custom floor arrangement is saved
// to localStorage keyed by the table's stable `_id`.
const LAYOUT_STORAGE_KEY = "live-tables-layout";
type LayoutMap = Record<string, { x: number; y: number }>;

function loadLayout(): LayoutMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// ── Table node ────────────────────────────────────────────────────────────

function TableNode({
  table,
  mode,
  isSelected,
  editing,
  pos,
  onClick,
  onViewDetails,
  onDragStart,
  onDragMove,
  onDragEnd,
}: {
  table: LiveTable;
  mode: ViewMode;
  isSelected: boolean;
  editing: boolean;
  pos: { x: number; y: number };
  onClick: () => void;
  onViewDetails: () => void;
  onDragStart: (
    e: React.PointerEvent<HTMLDivElement>,
    table: LiveTable,
  ) => void;
  onDragMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDragEnd: (e: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const { currency } = useCurrency();
  const color = getStatusColor(table.status);
  const isRound = table.shape === "round";
  const isRect = table.shape === "rectangle";
  const isLarge = table.isLarge;

  // Square (≤4 seats), rectangle (5–8), round (>8).
  const width = isRound ? 84 : isRect ? 120 : 100;
  const height = isRound ? 84 : isRect ? 58 : 64;

  // Fetch the open ticket when a mode needs its data (Total amount / Time seated).
  const needsTicket = mode === "total" || mode === "time";
  const ticketInvoice = needsTicket
    ? (table.currentTicket?.invoice ?? null)
    : null;
  const { data: ticket } = useTableTicket(ticketInvoice);
  // Capture "now" once at mount so render stays pure (no Date.now() in body).
  const [nowMs] = useState(() => Date.now());

  const radius = isRound ? "9999px" : "12px";

  const subLine = (): string | null => {
    switch (mode) {
      case "status":
        // Status mode shows the label via the dedicated status span below.
        return null;
      case "covers":
        return `${table.capacity}`;
      case "total": {
        const amount = ticket?.grandTotal ?? table.bill;
        return amount != null
          ? `${formatCurrencySymbol(amount, currency.symbol, currency.locale)}`
          : "—";
      }
      case "time": {
        const minutes = ticket?.createdAt
          ? Math.max(
              0,
              Math.round(
                (nowMs - new Date(ticket.createdAt).getTime()) / 60000,
              ),
            )
          : table.seatedMinutes;
        return minutes != null ? fmtMinutes(minutes) : "—";
      }
    }
  };

  // Seat dots represent the table's seat count (capped so they fit the node).
  const dotCount = Math.min(table.seats, 8);

  return (
    <div
      style={{
        position: "absolute",
        left: `${pos.x}%`,
        top: `${pos.y}%`,
        transform: "translate(-50%, -50%)",
        width: width,
        height: height,
        borderRadius: radius,
        border: `2px solid ${isSelected ? "#fff" : color}`,
        backgroundColor: isSelected ? color + "40" : "#1e2a3a",
        cursor: editing ? "grab" : "pointer",
        touchAction: editing ? "none" : undefined,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        padding: 4,
        // No position transition while editing so the node tracks the pointer.
        transition: editing ? "box-shadow 0.15s ease" : "all 0.15s ease",
        boxShadow: isSelected
          ? `0 0 0 3px ${color}60`
          : table.hasAlert
            ? `0 0 0 2px #f59e0b`
            : "none",
      }}
      onClick={editing ? undefined : onClick}
      onPointerDown={editing ? (e) => onDragStart(e, table) : undefined}
      onPointerMove={editing ? onDragMove : undefined}
      onPointerUp={editing ? onDragEnd : undefined}
    >
      {/* View details — a corner badge, since the node itself is too small to
          hold a labelled button. Hidden while editing so it can't be hit
          mid-drag. */}
      {!editing && (
        <button
          type="button"
          title="View table details"
          aria-label={`View details for ${table.name || `Table ${table.id}`}`}
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails();
          }}
          style={{
            position: "absolute",
            top: -8,
            right: -8,
            width: 20,
            height: 20,
            borderRadius: "50%",
            backgroundColor: "#fff",
            border: `1px solid ${color}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            padding: 0,
          }}
        >
          <Eye size={11} color={color} />
        </button>
      )}

      {/* Alert A badge */}
      {table.hasAlert && (
        <div
          style={{
            position: "absolute",
            top: -8,
            left: -8,
            width: 18,
            height: 18,
            borderRadius: "50%",
            backgroundColor: "#f59e0b",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 9,
            fontWeight: 700,
            color: "white",
          }}
        >
          A
        </div>
      )}

      {/* Table number */}
      <span
        style={{
          color: "white",
          fontWeight: 700,
          fontSize: isLarge ? 15 : 13,
          lineHeight: 1,
        }}
      >
        {`${
          table.name
            ?.trim()
            .replace(/[-\s]*\d+$/, "")
            .slice(0, 8) || "Table"
        }-${table.id}`}
      </span>

      {/* Sub content */}
      {mode === "status" ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 3,
            justifyContent: "center",
            maxWidth: width - 12,
          }}
        >
          {Array.from({ length: dotCount }).map((_, i) => (
            <span
              key={i}
              style={{
                width: 4,
                height: 4,
                borderRadius: "50%",
                backgroundColor: color,
              }}
            />
          ))}
        </div>
      ) : null}

      {subLine() && subLine() !== table.id.toString() && (
        <span
          style={{
            color: color,
            fontWeight: 600,
            fontSize: 12,
            lineHeight: 1,
          }}
        >
          {subLine()}
        </span>
      )}

      {/* Status label */}
      {mode === "status" && (
        <span
          style={{
            color: color,
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            lineHeight: 1,
          }}
        >
          {getStatusLabel(table.status)}
        </span>
      )}
    </div>
  );
}

// ── Legend ────────────────────────────────────────────────────────────────

const LEGEND = [
  { label: "Free", color: "#22c55e" },
  { label: "Occupied", color: "#3b82f6" },
];

// ── View mode buttons ─────────────────────────────────────────────────────

const VIEW_MODES: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
  { id: "status", label: "Status", icon: <LayoutGrid size={13} /> },
  { id: "covers", label: "Covers", icon: <Users size={13} /> },
  { id: "total", label: "Total", icon: <DollarSign size={13} /> },
  { id: "time", label: "Time", icon: <Clock size={13} /> },
];

// ── Main component ────────────────────────────────────────────────────────

interface FloorPlanViewProps {
  indoorTables: LiveTable[];
  outdoorTables: LiveTable[];
  selectedTableId: string | null;
  onSelectTable: (table: LiveTable) => void;
  onViewDetails: (table: LiveTable) => void;
}

export default function FloorPlanView({
  indoorTables,
  outdoorTables,
  selectedTableId,
  onSelectTable,
  onViewDetails,
}: FloorPlanViewProps) {
  const [zone, setZone] = useState<"indoor" | "outdoor">("indoor");
  const [mode, setMode] = useState<ViewMode>("status");

  // ── Drag-to-arrange (Edit Layout) ──────────────────────────────────────
  const [editing, setEditing] = useState(false);
  const [layout, setLayout] = useState<LayoutMap>(() => loadLayout());
  const [dragPos, setDragPos] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; w: number; h: number } | null>(null);
  const dragPosRef = useRef<{ x: number; y: number } | null>(null);

  const tables = zone === "indoor" ? indoorTables : outdoorTables;

  // Effective position: live drag > saved layout > auto-generated (table.x/y).
  const posFor = (t: LiveTable): { x: number; y: number } => {
    if (dragPos && dragPos.id === t._id) return { x: dragPos.x, y: dragPos.y };
    return layout[t._id] ?? { x: t.x, y: t.y };
  };

  const handleDragStart = (
    e: React.PointerEvent<HTMLDivElement>,
    t: LiveTable,
  ) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    dragRef.current = { id: t._id, w: el.offsetWidth, h: el.offsetHeight };
    const start = posFor(t);
    dragPosRef.current = { x: start.x, y: start.y };
    setDragPos({ id: t._id, x: start.x, y: start.y });
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    // Clamp so the node stays fully inside the canvas (half its size margin).
    const halfW = (drag.w / 2 / rect.width) * 100;
    const halfH = (drag.h / 2 / rect.height) * 100;
    let x = ((e.clientX - rect.left) / rect.width) * 100;
    let y = ((e.clientY - rect.top) / rect.height) * 100;
    x = Math.min(100 - halfW, Math.max(halfW, x));
    y = Math.min(100 - halfH, Math.max(halfH, y));
    dragPosRef.current = { x, y };
    setDragPos({ id: drag.id, x, y });
  };

  const handleDragEnd = () => {
    const drag = dragRef.current;
    const pos = dragPosRef.current;
    dragRef.current = null;
    dragPosRef.current = null;
    setDragPos(null);
    if (!drag || !pos) return;
    const next = { ...layout, [drag.id]: pos };
    setLayout(next);
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota / privacy-mode errors
    }
  };

  const resetLayout = () => {
    setLayout({});
    try {
      window.localStorage.removeItem(LAYOUT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#e3e3e3] bg-white dark:bg-[#161d2e] dark:border-white/10">
      {/* Header */}
      <div className="flex flex-col items-start justify-between gap-3 border-b border-[#e8eaed] px-4 py-4 sm:gap-4 sm:px-6 dark:border-white/10">
        <div className="ml-1 sm:ml-0 flex flex-col items-start gap-1">
          <div className="flex items-center gap-1.5">
            <h3 className="flex items-center gap-1.5 text-sm font-normal text-[#3c4043] sm:text-[15px] dark:text-[#e8ecf4]">
              <span className="truncate">Live Floor Plan</span>
            </h3>
            <span className="flex flex-row items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[10px] font-medium text-green-700 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-300">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />{" "}
              LIVE
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug truncate tracking-wide text-[#9aa0a6] sm:line-clamp-none sm:text-xs dark:text-[#9aa6bd]">
            Real-time seating · updated{" "}
            {new Date().toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </p>
        </div>
        {/* Legend. It used to be `hidden sm:flex`, which took the key to the
            colours away from the screen that needs it most — on a phone the
            node colour was the only status cue left and nothing said what
            green or blue meant. It is two dots and two words; it fits. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {LEGEND.map(({ label, color }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span className="text-[13px] text-[#3c4043] dark:text-[#e8ecf4]">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Zone tabs + Edit Layout controls */}
      {/* Wraps: the two zone tabs come to about 200px and the layout
          controls another 165px once Reset appears, against the 255px a phone
          has here. The controls drop to their own line rather than overflow. */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8eaed] px-4 py-3 sm:px-6 dark:border-white/10">
        <div
          role="radiogroup"
          aria-label="Zone"
          className="flex w-fit items-center gap-1 rounded-xl bg-[#e4f2fe] p-1 dark:bg-white/10"
        >
          {[
            { id: "indoor", label: "Indoor", count: indoorTables.length },
            { id: "outdoor", label: "Outdoor", count: outdoorTables.length },
          ].map(({ id, label, count }) => (
            <button
              key={id}
              onClick={() => setZone(id as "indoor" | "outdoor")}
              type="button"
              role="radio"
              aria-checked={zone === id}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#e4f2fe] ${
                zone === id
                  ? "bg-white font-bold text-blue-950 shadow-sm dark:bg-white/15 dark:text-[#e8ecf4] dark:shadow-none dark:text-[#e8ecf4]"
                  : "font-semibold text-blue-800 hover:text-blue-950 dark:text-[#a8c4ee] dark:hover:text-white"
              }`}
            >
              <span className="text-[11px] sm:text-[13px]"> {label}</span>
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#e4f2fe] px-1.5 py-px text-[10px] font-bold tabular-nums tracking-wide text-blue-950 ring-1 ring-blue-900/40 dark:ring-[#9AA6BD] dark:bg-[#2E3443] dark:text-[#e8ecf4]">
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* Edit Layout controls */}
        <div className="flex items-center gap-2 justify-end ml-1">
          {editing && (
            <button
              onClick={resetLayout}
              className="flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-600 bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:border-rose-700 hover:bg-rose-700 dark:border-rose-500 dark:bg-rose-600 dark:hover:border-rose-400 dark:hover:bg-rose-500"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}
          <button
            onClick={() => setEditing((v) => !v)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              editing
                ? "border-blue-700 bg-blue-700 text-white hover:border-blue-800 hover:bg-blue-800 dark:border-blue-500 dark:bg-blue-600 dark:hover:border-blue-400 dark:hover:bg-blue-500"
                : "border-blue-600 bg-blue-600 text-white hover:border-blue-700 hover:bg-blue-700 dark:border-blue-500 dark:bg-blue-600 dark:hover:border-blue-400 dark:hover:bg-blue-500"
            }`}
          >
            {editing ? <Check size={13} /> : <Move size={13} />}
            {editing ? "Done" : "Edit Layout"}
          </button>
        </div>
      </div>

      {/* ── Dark floor canvas ── */}
      {/* The nodes are placed in percentages but sized in pixels, so a narrow
          canvas slides them on top of one another — a 100px rectangle table is
          40% of the width a phone can give this. The plan keeps its
          proportions and pans sideways instead, which is how a spatial diagram
          survives a small screen. The drag maths reads
          `getBoundingClientRect`, so it stays correct inside the scroller. */}
      <div className="scrollbar-hide overflow-x-auto px-4 py-4 sm:px-5 sm:py-5">
        <div
          ref={canvasRef}
          className="relative h-[420px] min-w-[560px] overflow-hidden rounded-2xl sm:h-[800px] bg-[#0d1b2a] dark:bg-[#0F1420]"
          // style={{ background: "#0d1b2a" }}
        >
          {/* Edit-mode hint */}
          {editing && (
            <div
              className="absolute top-4 right-4 flex items-center gap-1.5 bg-blue-500/20 border border-blue-400/40 rounded-full px-3 py-1"
              style={{ zIndex: 10 }}
            >
              <Move size={11} className="text-blue-200" />
              <span className="text-[10px] text-blue-100 font-semibold tracking-wide">
                Drag tables to rearrange
              </span>
            </div>
          )}

          {/* Kitchen Pass label */}
          <div
            className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-white/10 rounded-full px-3 py-1"
            style={{ zIndex: 10 }}
          >
            <span className="text-[10px] text-white/60 font-semibold tracking-widest uppercase">
              ⚙ Kitchen Pass
            </span>
          </div>

          {/* Entrance label */}
          <div
            className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-white/10 rounded-full px-3 py-1"
            style={{ zIndex: 10 }}
          >
            <span className="text-[10px] text-white/60 font-semibold tracking-widest uppercase">
              ⬆ Entrance
            </span>
          </div>

          {/* Decorative leaf sprites */}
          {[
            [35, 38],
            [60, 28],
            [45, 62],
            [72, 55],
          ].map(([lx, ly], i) => (
            <span
              key={i}
              style={{
                position: "absolute",
                left: `${lx}%`,
                top: `${ly}%`,
                opacity: 0.15,
                fontSize: 18,
                pointerEvents: "none",
              }}
            >
              🌿
            </span>
          ))}

          {/* Table nodes */}
          {tables.map((table) => (
            <TableNode
              key={table._id}
              table={table}
              mode={mode}
              isSelected={selectedTableId === table._id}
              editing={editing}
              pos={posFor(table)}
              onClick={() => onSelectTable(table)}
              onViewDetails={() => onViewDetails(table)}
              onDragStart={handleDragStart}
              onDragMove={handleDragMove}
              onDragEnd={handleDragEnd}
            />
          ))}
        </div>
      </div>

      {/* ── View mode pill bar ── */}
      {/* Four pills come to about 360px — more than a phone's 287px — and a
          segmented control that wraps stops reading as one control. It scrolls
          instead. `mx-auto` on a `w-max` inner element centres it when there is
          room and collapses to the left edge when there is not, which keeps the
          first pill reachable; `justify-center` on the scroller would have put
          it out of reach. */}
      <div className="scrollbar-hide overflow-x-auto px-4 pb-5">
        <div className="mx-auto flex w-max items-center gap-1 rounded-full bg-[#E4F2FE]  dark:bg-[#0F1420] p-1">
          {VIEW_MODES.map(({ id, label, icon }) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 ${
                mode === id
                  ? "bg-white text-gray-900 shadow-sm dark:bg-white/15 dark:text-[#e8ecf4] dark:shadow-none dark:text-[#e8ecf4]"
                  : "dark:text-white/60 text-[#162556] hover:text-white"
              }`}
            >
              {icon}
              <span className="hidden sm:block"> {label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
