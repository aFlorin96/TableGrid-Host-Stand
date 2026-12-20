import type {
  DiningTable,
  PartySizeFilter,
  RoomShape,
  TableDraftInput,
  WaitlistEntry,
} from '../types';

export function formatElapsedClock(startMs: number, nowMs: number): string {
  if (!startMs || startMs <= 0) return '00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function getElapsedMinutes(startMs: number, nowMs: number): number {
  if (!startMs || startMs <= 0) return 0;
  return Math.max(0, Math.floor((nowMs - startMs) / 60000));
}

export function formatTimeOfDay(epochMs: number): string {
  if (!epochMs) return '—';
  return new Date(epochMs).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export type SeatingUrgency = 'normal' | 'warning' | 'alert';

export function getSeatingUrgency(seatedAtMs: number, nowMs: number): SeatingUrgency {
  const mins = getElapsedMinutes(seatedAtMs, nowMs);
  if (mins >= 90) return 'alert';
  if (mins >= 60) return 'warning';
  return 'normal';
}

export function matchesPartySizeFilter(partySize: number, filter: PartySizeFilter): boolean {
  switch (filter) {
    case '1-2':
      return partySize >= 1 && partySize <= 2;
    case '3-4':
      return partySize >= 3 && partySize <= 4;
    case '5-6':
      return partySize >= 5 && partySize <= 6;
    case '7+':
      return partySize >= 7;
    case 'all':
    default:
      return true;
  }
}

export function tableFitsParty(table: DiningTable, partySize: number, zonePref?: string): boolean {
  if (table.status !== 'open') return false;
  if (table.capacity < partySize) return false;
  if (zonePref && zonePref !== 'Any' && table.zone !== zonePref) return false;
  return true;
}

export function tableFitsPartyAnyZone(table: DiningTable, partySize: number): boolean {
  return table.status === 'open' && table.capacity >= partySize;
}

/**
 * Architectural room footprint mask. Returns true when cell (col, row) is
 * inside the usable dining room for the selected shape.
 */
export function isCellInsideRoom(
  col: number,
  row: number,
  roomShape: RoomShape,
  gridCols: number,
  gridRows: number,
): boolean {
  if (col < 0 || row < 0 || col >= gridCols || row >= gridRows) return false;
  switch (roomShape) {
    case 'l_left':
      // Top-right alcove carved out
      return !(col >= Math.round(gridCols * 0.625) && row < Math.round(gridRows * 0.4));
    case 'l_right':
      // Top-left alcove carved out
      return !(col < Math.round(gridCols * 0.375) && row < Math.round(gridRows * 0.4));
    case 'u_shape': {
      // Center-top courtyard cutout
      const leftCut = Math.round(gridCols * 0.3125);
      const rightCut = Math.round(gridCols * 0.6875);
      const depth = Math.round(gridRows * 0.4);
      return !(col >= leftCut && col < rightCut && row < depth);
    }
    case 't_shape': {
      // Bottom-left and bottom-right recessed corners
      const side = Math.round(gridCols * 0.25);
      const topBar = Math.round(gridRows * 0.5);
      if (row >= topBar && (col < side || col >= gridCols - side)) {
        return false;
      }
      return true;
    }
    case 'narrow': {
      // Elongated bistro hall (trimmed top & bottom rows)
      const margin = Math.max(1, Math.floor((gridRows - 6) / 2));
      return row >= margin && row < gridRows - margin;
    }
    case 'rect':
    default:
      return true;
  }
}

export function isRectInsideRoom(
  rect: { x: number; y: number; w: number; h: number },
  roomShape: RoomShape,
  gridCols: number,
  gridRows: number,
): boolean {
  for (let cy = rect.y; cy < rect.y + rect.h; cy++) {
    for (let cx = rect.x; cx < rect.x + rect.w; cx++) {
      if (!isCellInsideRoom(cx, cy, roomShape, gridCols, gridRows)) return false;
    }
  }
  return true;
}

export function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function hasGridCollision(
  candidate: { x: number; y: number; w: number; h: number },
  tables: DiningTable[],
  gridCols: number,
  gridRows: number,
  excludeTableId?: string,
  roomShape: RoomShape = 'rect',
): boolean {
  if (!isRectInsideRoom(candidate, roomShape, gridCols, gridRows)) {
    return true;
  }
  return tables.some((t) => {
    if (excludeTableId && t.id === excludeTableId) return false;
    return rectsOverlap(candidate, t);
  });
}

export function findOpenGridSlot(
  w: number,
  h: number,
  tables: DiningTable[],
  gridCols: number,
  gridRows: number,
  roomShape: RoomShape = 'rect',
): { x: number; y: number } | null {
  for (let y = 0; y <= gridRows - h; y++) {
    for (let x = 0; x <= gridCols - w; x++) {
      if (!hasGridCollision({ x, y, w, h }, tables, gridCols, gridRows, undefined, roomShape)) {
        return { x, y };
      }
    }
  }
  return null;
}

export function estimateWaitMins(
  tables: DiningTable[],
  waitingEntries: WaitlistEntry[],
  partySize: number,
): number {
  const openFit = tables.filter((t) => tableFitsPartyAnyZone(t, partySize));
  const clearingFit = tables.filter(
    (t) => t.status === 'clearing' && t.capacity >= partySize,
  );
  const aheadSameOrLarger = waitingEntries.filter(
    (w) => w.status === 'waiting' && w.partySize <= partySize + 2,
  ).length;

  if (openFit.length > aheadSameOrLarger) return 0;
  if (openFit.length + clearingFit.length > aheadSameOrLarger) return 10;
  const base = 15 + Math.max(0, aheadSameOrLarger - openFit.length) * 10;
  const sizePremium = partySize >= 6 ? 10 : 0;
  return Math.min(180, base + sizePremium);
}

export function suggestNextTableLabel(tables: DiningTable[], prefix = 'T'): string {
  const existing = new Set(tables.map((t) => t.label.toUpperCase()));
  for (let i = 1; i <= 99; i++) {
    const candidate = `${prefix}${i}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `${prefix}${tables.length + 1}`;
}

export function buildSampleFloorPlan(): TableDraftInput[] {
  return [
    { label: 'B1', shape: 'booth', capacity: 4, zone: 'Main', x: 1, y: 1, w: 2, h: 2 },
    { label: 'B2', shape: 'booth', capacity: 4, zone: 'Main', x: 4, y: 1, w: 2, h: 2 },
    { label: 'B3', shape: 'booth', capacity: 6, zone: 'Main', x: 7, y: 1, w: 3, h: 2 },
    { label: 'T1', shape: 'square', capacity: 2, zone: 'Main', x: 1, y: 4, w: 2, h: 2 },
    { label: 'T2', shape: 'round', capacity: 4, zone: 'Main', x: 4, y: 4, w: 2, h: 2 },
    { label: 'T3', shape: 'round', capacity: 4, zone: 'Main', x: 7, y: 4, w: 2, h: 2 },
    { label: 'T4', shape: 'square', capacity: 2, zone: 'Main', x: 1, y: 7, w: 2, h: 2 },
    { label: 'T5', shape: 'square', capacity: 4, zone: 'Main', x: 4, y: 7, w: 2, h: 2 },
    { label: 'PR1', shape: 'booth', capacity: 8, zone: 'Private', x: 7, y: 7, w: 3, h: 2 },
    { label: 'BR1', shape: 'bar', capacity: 2, zone: 'Bar', x: 11, y: 1, w: 2, h: 1 },
    { label: 'BR2', shape: 'bar', capacity: 2, zone: 'Bar', x: 13, y: 1, w: 2, h: 1 },
    { label: 'P1', shape: 'round', capacity: 4, zone: 'Patio', x: 11, y: 4, w: 2, h: 2 },
    { label: 'P2', shape: 'round', capacity: 4, zone: 'Patio', x: 14, y: 4, w: 2, h: 2 },
    { label: 'P3', shape: 'square', capacity: 6, zone: 'Patio', x: 11, y: 7, w: 3, h: 2 },
  ];
}
