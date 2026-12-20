import { useState } from 'react';
import { Plus, LayoutGrid, Trash2 } from 'lucide-react';
import {
  BOUNDS,
  ROOM_SHAPES,
  TABLE_SHAPES,
  TABLE_ZONES,
  type RoomShape,
  type TableShape,
  type TableZone,
} from '../types';
import type { Translations } from '../lib/i18n';

export interface TablePreset {
  key: keyof Translations['presetLabels'];
  prefix: string;
  shape: TableShape;
  capacity: number;
  zone: TableZone;
  w: number;
  h: number;
}

const TABLE_PRESETS: TablePreset[] = [
  { key: 'sq2', prefix: 'T', shape: 'square', capacity: 2, zone: 'Main', w: 2, h: 2 },
  { key: 'rd4', prefix: 'T', shape: 'round', capacity: 4, zone: 'Main', w: 2, h: 2 },
  { key: 'bt4', prefix: 'B', shape: 'booth', capacity: 4, zone: 'Main', w: 2, h: 2 },
  { key: 'bt6', prefix: 'B', shape: 'booth', capacity: 6, zone: 'Main', w: 3, h: 2 },
  { key: 'br2', prefix: 'BR', shape: 'bar', capacity: 2, zone: 'Bar', w: 2, h: 1 },
  { key: 'pt4', prefix: 'P', shape: 'round', capacity: 4, zone: 'Patio', w: 2, h: 2 },
];

export interface CustomTableInput {
  label: string;
  shape: TableShape;
  capacity: number;
  zone: TableZone;
  w: number;
  h: number;
}

function RoomShapeGlyph({ shape, active }: { shape: RoomShape; active: boolean }) {
  const fill = active ? '#0F172A' : '#CBD5E1';
  switch (shape) {
    case 'l_left':
      return (
        <svg viewBox="0 0 32 20" className="w-8 h-5" aria-hidden="true">
          <path d="M2 2 H19 V10 H30 V18 H2 Z" fill={fill} />
        </svg>
      );
    case 'l_right':
      return (
        <svg viewBox="0 0 32 20" className="w-8 h-5" aria-hidden="true">
          <path d="M13 2 H30 V18 H2 V10 H13 Z" fill={fill} />
        </svg>
      );
    case 'u_shape':
      return (
        <svg viewBox="0 0 32 20" className="w-8 h-5" aria-hidden="true">
          <path d="M2 2 H11 V10 H21 V2 H30 V18 H2 Z" fill={fill} />
        </svg>
      );
    case 't_shape':
      return (
        <svg viewBox="0 0 32 20" className="w-8 h-5" aria-hidden="true">
          <path d="M2 2 H30 V10 H23 V18 H9 V10 H2 Z" fill={fill} />
        </svg>
      );
    case 'narrow':
      return (
        <svg viewBox="0 0 32 20" className="w-8 h-5" aria-hidden="true">
          <rect x="2" y="5" width="28" height="10" rx="1" fill={fill} />
        </svg>
      );
    case 'rect':
    default:
      return (
        <svg viewBox="0 0 32 20" className="w-8 h-5" aria-hidden="true">
          <rect x="2" y="2" width="28" height="16" rx="1" fill={fill} />
        </svg>
      );
  }
}

interface LayoutToolbarProps {
  roomShape: RoomShape;
  outsideCount: number;
  onChangeRoomShape: (shape: RoomShape) => Promise<void>;
  onAutoFitTables: () => Promise<void>;
  onAddPreset: (preset: TablePreset) => Promise<void>;
  onAddCustomTable: (input: CustomTableInput) => Promise<void>;
  onLoadSampleFloor: () => Promise<void>;
  onClearAllTables: () => Promise<void>;
  tableCount: number;
  suggestedLabel: string;
  hasTables: boolean;
  seeding: boolean;
  adding: boolean;
  clearing: boolean;
  notice: { text: string; tone: 'info' | 'error' } | null;
  t: Translations;
}

export function LayoutToolbar({
  roomShape,
  outsideCount,
  onChangeRoomShape,
  onAutoFitTables,
  onAddPreset,
  onAddCustomTable,
  onLoadSampleFloor,
  onClearAllTables,
  tableCount,
  suggestedLabel,
  hasTables,
  seeding,
  adding,
  clearing,
  notice,
  t,
}: LayoutToolbarProps) {
  const [label, setLabel] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [shape, setShape] = useState<TableShape>('square');
  const [zone, setZone] = useState<TableZone>('Main');
  const [w, setW] = useState(2);
  const [h, setH] = useState(2);
  const [confirmClear, setConfirmClear] = useState(false);

  async function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onAddCustomTable({
      label: label.trim() || suggestedLabel,
      shape,
      capacity,
      zone,
      w,
      h,
    });
    setLabel('');
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
      {/* Room shape selector */}
      <div className="space-y-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            {t.roomShapeTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t.roomShapeDesc}</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ROOM_SHAPES.map((s) => {
            const active = roomShape === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => void onChangeRoomShape(s)}
                aria-pressed={active}
                className={`py-2 px-1.5 rounded-lg border flex flex-col items-center gap-1.5 transition-colors cursor-pointer min-w-0 ${
                  active
                    ? 'border-slate-900 bg-slate-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
                }`}
              >
                <RoomShapeGlyph shape={s} active={active} />
                <span className="text-[11px] font-medium leading-tight text-center">
                  {t.roomShapeLabels[s]}
                </span>
              </button>
            );
          })}
        </div>

        {outsideCount > 0 && (
          <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2 text-xs text-red-800">
            <span>{t.outsideRoomWarning(outsideCount)}</span>
            <button
              type="button"
              onClick={() => void onAutoFitTables()}
              className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.autoFitBtn}
            </button>
          </div>
        )}
      </div>

      {/* Presets */}
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            {t.placeTablesTitle}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{t.placeTablesDesc}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {TABLE_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              disabled={adding}
              onClick={() => void onAddPreset(preset)}
              className="px-3 py-2.5 text-left bg-slate-50 hover:bg-slate-100 disabled:opacity-60 border border-slate-200 rounded-lg transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {t.presetLabels[preset.key]}
                </span>
                <Plus className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                {t.seatsAndSpan(preset.capacity, preset.w, preset.h)}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Custom table form */}
      <form onSubmit={handleCustomSubmit} className="pt-4 border-t border-slate-100 space-y-3">
        <p className="text-xs font-semibold text-slate-900">{t.customTableTitle}</p>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="new-tbl-label" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.labelField}
            </label>
            <input
              id="new-tbl-label"
              type="text"
              maxLength={BOUNDS.tableLabelMax}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={suggestedLabel}
              className="w-full px-2.5 py-1.5 text-sm font-display font-semibold border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label htmlFor="new-tbl-cap" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.capacityField}
            </label>
            <input
              id="new-tbl-cap"
              type="number"
              min={BOUNDS.capacityMin}
              max={BOUNDS.capacityMax}
              value={capacity}
              onChange={(e) =>
                setCapacity(
                  Math.max(BOUNDS.capacityMin, Math.min(BOUNDS.capacityMax, Number(e.target.value) || 1)),
                )
              }
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="new-tbl-shape" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.shapeField}
            </label>
            <select
              id="new-tbl-shape"
              value={shape}
              onChange={(e) => setShape(e.target.value as TableShape)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            >
              {TABLE_SHAPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {t.shapeLabels[s.value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="new-tbl-zone" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.zoneField}
            </label>
            <select
              id="new-tbl-zone"
              value={zone}
              onChange={(e) => setZone(e.target.value as TableZone)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            >
              {TABLE_ZONES.map((z) => (
                <option key={z} value={z}>
                  {t.zoneLabels[z]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="new-tbl-w" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.widthField}
            </label>
            <input
              id="new-tbl-w"
              type="number"
              min={BOUNDS.spanMin}
              max={BOUNDS.spanMax}
              value={w}
              onChange={(e) => setW(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label htmlFor="new-tbl-h" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.heightField}
            </label>
            <input
              id="new-tbl-h"
              type="number"
              min={BOUNDS.spanMin}
              max={BOUNDS.spanMax}
              value={h}
              onChange={(e) => setH(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={adding}
          className="w-full py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
        >
          {adding ? t.addingTableBtn : t.addTableBtn}
        </button>
      </form>

      <div className="pt-3 border-t border-slate-100 space-y-2">
        {!hasTables ? (
          <button
            type="button"
            onClick={() => void onLoadSampleFloor()}
            disabled={seeding}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            {seeding ? t.loadingLayout : t.loadSample14}
          </button>
        ) : confirmClear ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={clearing}
              onClick={() => {
                setConfirmClear(false);
                void onClearAllTables();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearing ? t.clearingFloorBtn : t.confirmClearFloor(tableCount)}
            </button>
            <button
              type="button"
              disabled={clearing}
              onClick={() => setConfirmClear(false)}
              className="py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {t.cancelBtn}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={clearing}
            onClick={() => setConfirmClear(true)}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clearFloorBtn}
          </button>
        )}
      </div>

      {notice && (
        <p
          className={`text-xs ${notice.tone === 'error' ? 'text-red-700' : 'text-emerald-700'}`}
          role="status"
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
