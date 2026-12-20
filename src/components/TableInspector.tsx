import { useEffect, useState } from 'react';
import { Trash2, X, Check, RotateCcw, Eraser } from 'lucide-react';
import {
  BOUNDS,
  TABLE_SHAPES,
  TABLE_ZONES,
  type DiningTable,
  type TableDraftInput,
  type TableShape,
  type TableZone,
  type WaitlistEntry,
} from '../types';
import type { Translations } from '../lib/i18n';
import {
  formatElapsedClock,
  getElapsedMinutes,
  getSeatingUrgency,
  hasGridCollision,
} from '../lib/floorUtils';

interface TableInspectorProps {
  table: DiningTable | null;
  tables: DiningTable[];
  waitingEntries: WaitlistEntry[];
  gridCols: number;
  gridRows: number;
  roomShape: import('../types').RoomShape;
  nowMs: number;
  editMode: boolean;
  onClose: () => void;
  onSeatWalkIn: (table: DiningTable, partyName: string, partySize: number) => Promise<void>;
  onSeatWaitlistParty: (table: DiningTable, entry: WaitlistEntry) => Promise<void>;
  onUpdateSeatedParty: (tableId: string, partyName: string, partySize: number) => Promise<void>;
  onMarkClearing: (table: DiningTable) => Promise<void>;
  onMarkOpen: (table: DiningTable) => Promise<void>;
  onUpdateProperties: (tableId: string, input: TableDraftInput) => Promise<void>;
  onDeleteTable: (tableId: string) => Promise<void>;
  t: Translations;
}

export function TableInspector({
  table,
  tables,
  waitingEntries,
  gridCols,
  gridRows,
  roomShape,
  nowMs,
  editMode,
  onClose,
  onSeatWalkIn,
  onSeatWaitlistParty,
  onUpdateSeatedParty,
  onMarkClearing,
  onMarkOpen,
  onUpdateProperties,
  onDeleteTable,
  t,
}: TableInspectorProps) {
  const [partyName, setPartyName] = useState('');
  const [partySize, setPartySize] = useState(2);

  const [label, setLabel] = useState('');
  const [shape, setShape] = useState<TableShape>('square');
  const [capacity, setCapacity] = useState(4);
  const [zone, setZone] = useState<TableZone>('Main');
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [w, setW] = useState(2);
  const [h, setH] = useState(2);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!table) return;
    setError(null);
    setPartyName(table.currentPartyName || '');
    setPartySize(table.currentPartySize || Math.min(table.capacity, 4));
    setLabel(table.label);
    setShape(table.shape);
    setCapacity(table.capacity);
    setZone(table.zone);
    setX(table.x);
    setY(table.y);
    setW(table.w);
    setH(table.h);
  }, [table]);

  if (!table) return null;

  const waitingMatches = waitingEntries
    .filter((entry) => entry.status === 'waiting' && entry.partySize <= table.capacity)
    .sort((a, b) => a.addedAtMs - b.addedAtMs);

  async function handleSeatWalkIn(e: React.FormEvent) {
    e.preventDefault();
    if (!table) return;
    setSaving(true);
    setError(null);
    try {
      await onSeatWalkIn(table, partyName.trim() || t.walkInDefault, partySize);
      setPartyName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.updateTableError);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSeatedParty(e: React.FormEvent) {
    e.preventDefault();
    if (!table) return;
    setSaving(true);
    setError(null);
    try {
      await onUpdateSeatedParty(table.id, partyName.trim() || t.walkInDefault, partySize);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.updateTableError);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveLayout(e: React.FormEvent) {
    e.preventDefault();
    if (!table) return;
    const clampedX = Math.max(0, Math.min(gridCols - w, x));
    const clampedY = Math.max(0, Math.min(gridRows - h, y));
    if (
      hasGridCollision(
        { x: clampedX, y: clampedY, w, h },
        tables,
        gridCols,
        gridRows,
        table.id,
        roomShape,
      )
    ) {
      setError(t.overlapError);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onUpdateProperties(table.id, {
        label: label.trim() || table.label,
        shape,
        capacity,
        zone,
        x: clampedX,
        y: clampedY,
        w,
        h,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.updateTableError);
    } finally {
      setSaving(false);
    }
  }

  const urgency = table.status === 'seated' ? getSeatingUrgency(table.seatedAtMs, nowMs) : 'normal';
  const seatedMins = table.status === 'seated' ? getElapsedMinutes(table.seatedAtMs, nowMs) : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {t.tableHeading(table.label)}
            </h3>
            <span className="text-xs text-slate-500">
              {t.zoneLabels[table.zone]} · {table.capacity} {t.seatsWord}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeTableDetails}
          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 sm:p-5">
        {editMode ? (
          <form onSubmit={handleSaveLayout} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tbl-label" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.labelField}
                </label>
                <input
                  id="tbl-label"
                  type="text"
                  maxLength={BOUNDS.tableLabelMax}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-display font-semibold text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label htmlFor="tbl-cap" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.capacityField}
                </label>
                <input
                  id="tbl-cap"
                  type="number"
                  min={BOUNDS.capacityMin}
                  max={BOUNDS.capacityMax}
                  value={capacity}
                  onChange={(e) =>
                    setCapacity(
                      Math.max(BOUNDS.capacityMin, Math.min(BOUNDS.capacityMax, Number(e.target.value) || 1)),
                    )
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tbl-shape" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.shapeField}
                </label>
                <select
                  id="tbl-shape"
                  value={shape}
                  onChange={(e) => setShape(e.target.value as TableShape)}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                >
                  {TABLE_SHAPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {t.shapeLabels[s.value]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tbl-zone" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.zoneField}
                </label>
                <select
                  id="tbl-zone"
                  value={zone}
                  onChange={(e) => setZone(e.target.value as TableZone)}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                >
                  {TABLE_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {t.zoneLabels[z]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label htmlFor="tbl-w" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.widthField}
                </label>
                <input
                  id="tbl-w"
                  type="number"
                  min={BOUNDS.spanMin}
                  max={BOUNDS.spanMax}
                  value={w}
                  onChange={(e) => setW(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                  className="w-full px-2 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tbl-h" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.heightField}
                </label>
                <input
                  id="tbl-h"
                  type="number"
                  min={BOUNDS.spanMin}
                  max={BOUNDS.spanMax}
                  value={h}
                  onChange={(e) => setH(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                  className="w-full px-2 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tbl-x" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.colField}
                </label>
                <input
                  id="tbl-x"
                  type="number"
                  min={0}
                  max={Math.max(0, gridCols - w)}
                  value={x}
                  onChange={(e) => setX(Math.max(0, Math.min(gridCols - w, Number(e.target.value) || 0)))}
                  className="w-full px-2 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tbl-y" className="block text-xs font-medium text-slate-600 mb-1">
                  {t.rowField}
                </label>
                <input
                  id="tbl-y"
                  type="number"
                  min={0}
                  max={Math.max(0, gridRows - h)}
                  value={y}
                  onChange={(e) => setY(Math.max(0, Math.min(gridRows - h, Number(e.target.value) || 0)))}
                  className="w-full px-2 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700" role="alert">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleting(true);
                  void onDeleteTable(table.id).finally(() => setDeleting(false));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.deleteBtn}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {saving ? t.savingBtn : t.saveTableBtn}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  if (table.status !== 'open') void onMarkOpen(table);
                }}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  table.status === 'open'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.statusLabels.open}
              </button>
              <button
                type="button"
                disabled={table.status !== 'seated'}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  table.status === 'seated'
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                {t.statusLabels.seated}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (table.status !== 'clearing') void onMarkClearing(table);
                }}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  table.status === 'clearing'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.statusLabels.clearing}
              </button>
            </div>

            {table.status === 'open' && (
              <>
                <form onSubmit={handleSeatWalkIn} className="space-y-3">
                  <p className="text-xs font-medium text-slate-700">{t.seatWalkInHeading}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      maxLength={BOUNDS.guestNameMax}
                      value={partyName}
                      onChange={(e) => setPartyName(e.target.value)}
                      placeholder={t.partyNamePlaceholder}
                      className="col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                    <input
                      type="number"
                      min={BOUNDS.capacityMin}
                      max={BOUNDS.capacityMax}
                      value={partySize}
                      onChange={(e) =>
                        setPartySize(
                          Math.max(1, Math.min(BOUNDS.capacityMax, Number(e.target.value) || 1)),
                        )
                      }
                      aria-label={t.partySizeLabel}
                      className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  {error && (
                    <p className="text-xs text-red-700" role="alert">
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {saving ? t.seatingBtn : t.seatAtBtn(table.label)}
                  </button>
                </form>

                {waitingMatches.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-700 mb-2">
                      {t.seatFromWaitlistHeading}
                    </p>
                    <div className="space-y-1.5">
                      {waitingMatches.slice(0, 4).map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => void onSeatWaitlistParty(table, entry)}
                          className="w-full px-3 py-2 text-left bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-slate-900 truncate block">
                              {entry.guestName}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {t.waitingInline(
                                entry.partySize,
                                formatElapsedClock(entry.addedAtMs, nowMs),
                              )}
                            </span>
                          </div>
                          <span className="text-xs font-medium text-blue-700 shrink-0">
                            {t.seatAction}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {table.status === 'seated' && (
              <div className="space-y-4">
                <div className="py-3 px-4 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">{t.elapsedSeatingTime}</p>
                    <p
                      className={`font-mono tabular-nums text-2xl font-semibold mt-0.5 ${
                        urgency === 'alert'
                          ? 'text-red-700'
                          : urgency === 'warning'
                            ? 'text-amber-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {formatElapsedClock(table.seatedAtMs, nowMs)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      urgency === 'alert'
                        ? 'text-red-700'
                        : urgency === 'warning'
                          ? 'text-amber-700'
                          : 'text-blue-700'
                    }`}
                  >
                    {seatedMins >= 90 ? t.over90m : seatedMins >= 60 ? t.over60m : t.onPace}
                  </span>
                </div>

                <form onSubmit={handleSaveSeatedParty} className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      maxLength={BOUNDS.guestNameMax}
                      value={partyName}
                      onChange={(e) => setPartyName(e.target.value)}
                      className="col-span-2 px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                    <input
                      type="number"
                      min={BOUNDS.capacityMin}
                      max={BOUNDS.capacityMax}
                      value={partySize}
                      onChange={(e) =>
                        setPartySize(
                          Math.max(1, Math.min(BOUNDS.capacityMax, Number(e.target.value) || 1)),
                        )
                      }
                      className="px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    {t.updatePartyInfo}
                  </button>
                </form>

                <div className="pt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void onMarkClearing(table)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5 shrink-0" />
                    {t.markClearingBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onMarkOpen(table)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    {t.setOpenBtn}
                  </button>
                </div>
              </div>
            )}

            {table.status === 'clearing' && (
              <div className="space-y-4">
                <div className="py-3 px-4 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-orange-800">{t.timeInClearing}</p>
                    <p className="font-mono tabular-nums text-2xl font-semibold text-orange-950 mt-0.5">
                      {formatElapsedClock(table.clearingAtMs, nowMs)}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-orange-800">{t.bussingLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void onMarkOpen(table)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {t.markReadyOpenBtn}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
