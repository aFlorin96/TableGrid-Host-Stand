import { useMemo, useRef, useState } from 'react';
import { Move, Plus } from 'lucide-react';
import type { DiningTable, RoomShape, TableZone, WaitlistEntry } from '../types';
import type { Translations } from '../lib/i18n';
import {
  formatElapsedClock,
  getElapsedMinutes,
  getSeatingUrgency,
  hasGridCollision,
  isCellInsideRoom,
  isRectInsideRoom,
  tableFitsParty,
  tableFitsPartyAnyZone,
} from '../lib/floorUtils';

interface FloorGridProps {
  tables: DiningTable[];
  gridCols: number;
  gridRows: number;
  roomShape: RoomShape;
  nowMs: number;
  editMode: boolean;
  zoneFilter: 'All' | TableZone;
  selectedTableId: string | null;
  seatingWaitlistEntry: WaitlistEntry | null;
  onSelectTable: (tableId: string | null) => void;
  onMoveTable: (tableId: string, x: number, y: number) => Promise<void>;
  onPlaceAtCell: (x: number, y: number) => Promise<void>;
  onSeatWaitlistAtTable: (table: DiningTable, entry: WaitlistEntry) => Promise<void>;
  onLoadSampleFloor: () => Promise<void>;
  onAddFirstTable: () => void;
  seeding: boolean;
  t: Translations;
}

interface DragState {
  table: DiningTable;
  startClientX: number;
  startClientY: number;
  grabOffsetCols: number;
  grabOffsetRows: number;
  previewX: number;
  previewY: number;
  valid: boolean;
  moved: boolean;
}

function getTableSurfaceClasses(
  table: DiningTable,
  nowMs: number,
  isSelected: boolean,
  isSeatTarget: boolean,
  isZoneDimmed: boolean,
  isOutsideRoom: boolean,
): string {
  const base = 'transition-[transform,opacity,box-shadow,background-color,border-color] duration-150';
  const dim = isZoneDimmed ? 'opacity-30' : 'opacity-100';

  if (isOutsideRoom) {
    return `${base} ${dim} bg-red-50 border-2 border-dashed border-red-500 text-red-950 ${
      isSelected ? 'ring-2 ring-slate-900 ring-offset-1 z-20' : 'z-10'
    }`;
  }

  if (isSeatTarget) {
    return `${base} ${dim} bg-blue-50 border-2 border-blue-600 text-slate-900 shadow-sm hover:bg-blue-100/80 ring-2 ring-blue-500/20`;
  }

  let tone = 'bg-emerald-50 border border-emerald-300 text-emerald-950 hover:border-emerald-500';
  if (table.status === 'clearing') {
    tone = 'bg-orange-50 border border-orange-300 text-orange-950 hover:border-orange-500';
  } else if (table.status === 'seated') {
    const urgency = getSeatingUrgency(table.seatedAtMs, nowMs);
    if (urgency === 'alert') {
      tone = 'bg-red-50 border border-red-300 text-red-950 hover:border-red-500';
    } else if (urgency === 'warning') {
      tone = 'bg-amber-50 border border-amber-300 text-amber-950 hover:border-amber-500';
    } else {
      tone = 'bg-blue-50 border border-blue-300 text-blue-950 hover:border-blue-500';
    }
  }

  const ring = isSelected ? 'ring-2 ring-slate-900 ring-offset-1 z-20' : 'z-10';
  return `${base} ${dim} ${tone} ${ring}`;
}

export function FloorGrid({
  tables,
  gridCols,
  gridRows,
  roomShape,
  nowMs,
  editMode,
  zoneFilter,
  selectedTableId,
  seatingWaitlistEntry,
  onSelectTable,
  onMoveTable,
  onPlaceAtCell,
  onSeatWaitlistAtTable,
  onLoadSampleFloor,
  onAddFirstTable,
  seeding,
  t,
}: FloorGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const exteriorCells = useMemo(() => {
    const list: { x: number; y: number; bt: boolean; bb: boolean; bl: boolean; br: boolean }[] = [];
    for (let y = 0; y < gridRows; y++) {
      for (let x = 0; x < gridCols; x++) {
        if (!isCellInsideRoom(x, y, roomShape, gridCols, gridRows)) {
          list.push({
            x,
            y,
            bt: y > 0 && isCellInsideRoom(x, y - 1, roomShape, gridCols, gridRows),
            bb: y < gridRows - 1 && isCellInsideRoom(x, y + 1, roomShape, gridCols, gridRows),
            bl: x > 0 && isCellInsideRoom(x - 1, y, roomShape, gridCols, gridRows),
            br: x < gridCols - 1 && isCellInsideRoom(x + 1, y, roomShape, gridCols, gridRows),
          });
        }
      }
    }
    return list;
  }, [roomShape, gridCols, gridRows]);

  function clientToCell(clientX: number, clientY: number) {
    const el = gridRef.current;
    if (!el) return { col: 0, row: 0 };
    const rect = el.getBoundingClientRect();
    const cellW = rect.width / gridCols;
    const cellH = rect.height / gridRows;
    return {
      col: (clientX - rect.left) / cellW,
      row: (clientY - rect.top) / cellH,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>, table: DiningTable) {
    if (!editMode) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const cell = clientToCell(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      table,
      startClientX: e.clientX,
      startClientY: e.clientY,
      grabOffsetCols: cell.col - table.x,
      grabOffsetRows: cell.row - table.y,
      previewX: table.x,
      previewY: table.y,
      valid: true,
      moved: false,
    });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!drag) return;
    const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    const cell = clientToCell(e.clientX, e.clientY);
    const nextX = Math.max(
      0,
      Math.min(gridCols - drag.table.w, Math.round(cell.col - drag.grabOffsetCols)),
    );
    const nextY = Math.max(
      0,
      Math.min(gridRows - drag.table.h, Math.round(cell.row - drag.grabOffsetRows)),
    );
    const collision = hasGridCollision(
      { x: nextX, y: nextY, w: drag.table.w, h: drag.table.h },
      tables,
      gridCols,
      gridRows,
      drag.table.id,
      roomShape,
    );
    setDrag({
      ...drag,
      previewX: nextX,
      previewY: nextY,
      valid: !collision,
      moved: drag.moved || dist > 5,
    });
  }

  async function handlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    if (!drag) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore release errors
    }

    const finished = drag;
    setDrag(null);

    if (!finished.moved) {
      onSelectTable(finished.table.id);
      return;
    }

    if (
      finished.valid &&
      (finished.previewX !== finished.table.x || finished.previewY !== finished.table.y)
    ) {
      await onMoveTable(finished.table.id, finished.previewX, finished.previewY);
    }
  }

  function handleTableClick(table: DiningTable) {
    if (editMode) return;
    if (seatingWaitlistEntry) {
      const canSeat = tableFitsPartyAnyZone(table, seatingWaitlistEntry.partySize);
      if (canSeat) {
        void onSeatWaitlistAtTable(table, seatingWaitlistEntry);
        return;
      }
    }
    onSelectTable(table.id);
  }

  function handleGridBackgroundClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    if (editMode && tables.length > 0) {
      const cell = clientToCell(e.clientX, e.clientY);
      const col = Math.max(0, Math.min(gridCols - 2, Math.floor(cell.col)));
      const row = Math.max(0, Math.min(gridRows - 2, Math.floor(cell.row)));
      if (!hasGridCollision({ x: col, y: row, w: 2, h: 2 }, tables, gridCols, gridRows, undefined, roomShape)) {
        void onPlaceAtCell(col, row);
        return;
      }
    }
    onSelectTable(null);
  }

  const isEmpty = tables.length === 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-3 truncate">
          <span className="font-medium text-slate-700 whitespace-nowrap">
            {t.roomShapeLabels[roomShape]}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">
            {editMode
              ? t.hintEditMode
              : seatingWaitlistEntry
                ? t.hintPickTable(seatingWaitlistEntry.guestName, seatingWaitlistEntry.partySize)
                : t.hintServiceMode}
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-4 shrink-0 text-[11px]">
          <span className="text-emerald-700 font-medium">{t.statusLabels.open}</span>
          <span className="text-blue-700 font-medium">{t.statusLabels.seated}</span>
          <span className="text-amber-700 font-medium">60m+</span>
          <span className="text-red-700 font-medium">90m+</span>
          <span className="text-orange-700 font-medium">{t.statusLabels.clearing}</span>
        </div>
      </div>

      {/* Compact status legend for small phones */}
      <div className="sm:hidden px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
        <span className="text-emerald-700 font-medium">{t.statusLabels.open}</span>
        <span className="text-blue-700 font-medium">{t.statusLabels.seated}</span>
        <span className="text-amber-700 font-medium">60m+</span>
        <span className="text-red-700 font-medium">90m+</span>
        <span className="text-orange-700 font-medium">{t.statusLabels.clearing}</span>
      </div>

      {/* Main Drafting Grid */}
      <div className="p-2.5 sm:p-4 bg-[#FAFBFB] overflow-x-auto overscroll-x-contain">
        <div
          ref={gridRef}
          onClick={handleGridBackgroundClick}
          className={`relative mx-auto w-full min-w-[540px] md:min-w-0 aspect-[16/10] floor-grid-surface border-2 border-slate-300 rounded-lg select-none overflow-hidden ${
            editMode ? 'cursor-crosshair' : ''
          }`}
          style={{
            backgroundSize: `${100 / gridCols}% ${100 / gridRows}%`,
          }}
        >
          {/* Exterior / architectural cutout blocks for non-rectangular room shapes */}
          {exteriorCells.map((cell) => (
            <div
              key={`${cell.x}-${cell.y}`}
              className="exterior-cell-hatch pointer-events-none absolute z-[2]"
              style={{
                left: `${(cell.x / gridCols) * 100}%`,
                top: `${(cell.y / gridRows) * 100}%`,
                width: `${(1 / gridCols) * 100}%`,
                height: `${(1 / gridRows) * 100}%`,
                borderTop: cell.bt ? '2px solid #94A3B8' : undefined,
                borderBottom: cell.bb ? '2px solid #94A3B8' : undefined,
                borderLeft: cell.bl ? '2px solid #94A3B8' : undefined,
                borderRight: cell.br ? '2px solid #94A3B8' : undefined,
              }}
              aria-hidden="true"
            />
          ))}

          {/* Subtle architectural zone divider line */}
          {roomShape === 'rect' && (
            <>
              <div
                className="pointer-events-none absolute top-0 bottom-0 border-r border-dashed border-slate-300/80 z-[1]"
                style={{ left: `${(10 / gridCols) * 100}%` }}
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute top-2 text-[11px] font-medium text-slate-400 tracking-wide z-[3]"
                style={{ left: '1.2%' }}
                aria-hidden="true"
              >
                {t.mainZoneLabel}
              </div>
              <div
                className="pointer-events-none absolute top-2 text-[11px] font-medium text-slate-400 tracking-wide z-[3]"
                style={{ left: `${(10.2 / gridCols) * 100}%` }}
                aria-hidden="true"
              >
                {t.barPatioZoneLabel}
              </div>
            </>
          )}

          {isEmpty ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-white/85">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {t.emptyFloorTitle}
              </h3>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm">
                {t.emptyFloorDesc}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void onLoadSampleFloor()}
                  disabled={seeding}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {seeding ? t.loadingLayout : t.loadSamplePlan}
                </button>
                <button
                  type="button"
                  onClick={onAddFirstTable}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t.placeTable}
                </button>
              </div>
            </div>
          ) : null}

          {/* Drop target ghost preview during active drag */}
          {drag && drag.moved && (
            <div
              className={`pointer-events-none absolute rounded-lg border-2 border-dashed z-[15] ${
                drag.valid
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-red-500 bg-red-500/15'
              }`}
              style={{
                left: `${(drag.previewX / gridCols) * 100}%`,
                top: `${(drag.previewY / gridRows) * 100}%`,
                width: `${(drag.table.w / gridCols) * 100}%`,
                height: `${(drag.table.h / gridRows) * 100}%`,
              }}
              aria-hidden="true"
            />
          )}

          {/* Positioned Dining Tables */}
          {tables.map((table) => {
            const isDraggingThis = drag?.table.id === table.id && drag.moved;
            const displayX = isDraggingThis ? drag.previewX : table.x;
            const displayY = isDraggingThis ? drag.previewY : table.y;
            const isSelected = selectedTableId === table.id;
            const isZoneDimmed =
              !editMode && zoneFilter !== 'All' && table.zone !== zoneFilter;
            const isOutsideRoom = !isRectInsideRoom(table, roomShape, gridCols, gridRows);
            const fitsExact = seatingWaitlistEntry
              ? tableFitsParty(table, seatingWaitlistEntry.partySize, seatingWaitlistEntry.zonePreference)
              : false;
            const fitsAny = seatingWaitlistEntry
              ? tableFitsPartyAnyZone(table, seatingWaitlistEntry.partySize)
              : false;
            const isSeatTarget = !editMode && Boolean(seatingWaitlistEntry) && (fitsExact || fitsAny);

            const shapeRadius =
              table.shape === 'round'
                ? 'rounded-full'
                : table.shape === 'bar'
                  ? 'rounded-md'
                  : 'rounded-lg';

            const seatedMins =
              table.status === 'seated' ? getElapsedMinutes(table.seatedAtMs, nowMs) : 0;

            return (
              <button
                key={table.id}
                type="button"
                onPointerDown={(e) => handlePointerDown(e, table)}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => void handlePointerUp(e)}
                onClick={() => handleTableClick(table)}
                style={{
                  left: `calc(${(displayX / gridCols) * 100}% + 4px)`,
                  top: `calc(${(displayY / gridRows) * 100}% + 4px)`,
                  width: `calc(${(table.w / gridCols) * 100}% - 8px)`,
                  height: `calc(${(table.h / gridRows) * 100}% - 8px)`,
                }}
                aria-label={`${t.tableHeading(table.label)}, ${table.capacity} ${t.seatsWord}, ${t.zoneLabels[table.zone]}, ${t.statusLabels[table.status]}`}
                className={`absolute flex flex-col items-center justify-center px-1 sm:px-1.5 py-0.5 sm:py-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  editMode ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-pointer'
                } ${shapeRadius} ${getTableSurfaceClasses(
                  table,
                  nowMs,
                  isSelected,
                  isSeatTarget,
                  isZoneDimmed || (Boolean(seatingWaitlistEntry) && !isSeatTarget),
                  isOutsideRoom,
                )} ${isDraggingThis ? 'opacity-85 scale-[1.03] shadow-lg z-30' : ''}`}
              >
                {editMode && (
                  <Move
                    className="w-3 h-3 text-slate-400 absolute top-1.5 right-1.5 pointer-events-none"
                    aria-hidden="true"
                  />
                )}

                <div className="flex items-baseline justify-center gap-1.5 leading-none max-w-full">
                  <span className="font-display font-bold text-sm sm:text-[15px] tracking-tight truncate">
                    {table.label}
                  </span>
                  <span className="font-mono tabular-nums text-[10px] opacity-70 shrink-0">
                    {table.capacity}
                  </span>
                </div>

                {table.status === 'open' && (
                  <span className="text-[11px] font-medium mt-1 leading-none">
                    {isSeatTarget
                      ? fitsExact
                        ? t.seatHere
                        : t.fits
                      : t.statusLabels.open}
                  </span>
                )}

                {table.status === 'seated' && (
                  <>
                    <span className="font-mono tabular-nums text-[11px] font-semibold mt-1 leading-none">
                      {formatElapsedClock(table.seatedAtMs, nowMs)}
                    </span>
                    <span className="text-[10px] opacity-80 mt-0.5 leading-none truncate max-w-[92%]">
                      {table.currentPartyName}
                      {seatedMins >= 60 ? ' !' : ''}
                    </span>
                  </>
                )}

                {table.status === 'clearing' && (
                  <>
                    <span className="text-[11px] font-medium mt-1 leading-none">
                      {t.statusLabels.clearing}
                    </span>
                    <span className="font-mono tabular-nums text-[10px] opacity-75 mt-0.5 leading-none">
                      {formatElapsedClock(table.clearingAtMs, nowMs)}
                    </span>
                  </>
                )}

                {table.shape === 'booth' && (
                  <>
                    <span
                      className="pointer-events-none absolute top-0 left-3 right-3 h-1 bg-current opacity-15 rounded-b-sm"
                      aria-hidden="true"
                    />
                    <span
                      className="pointer-events-none absolute bottom-0 left-3 right-3 h-1 bg-current opacity-15 rounded-t-sm"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-3 sm:px-4 py-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-400">
        <span className="truncate">{t.entranceHostStand}</span>
        <span className="truncate">{t.kitchenPass}</span>
      </div>
    </div>
  );
}
