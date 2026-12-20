import type { Timestamp } from 'firebase/firestore';

export type TableShape = 'square' | 'round' | 'booth' | 'bar';
export type RoomShape = 'rect' | 'l_left' | 'l_right' | 'u_shape' | 't_shape' | 'narrow';
export type TableZone = 'Main' | 'Patio' | 'Bar' | 'Private';
export type ZonePreference = 'Any' | TableZone;
export type TableStatus = 'open' | 'seated' | 'clearing';
export type WaitlistStatus = 'waiting' | 'seated' | 'cancelled' | 'no_show';
export type PartySizeFilter = 'all' | '1-2' | '3-4' | '5-6' | '7+';
export type AppView = 'service' | 'layout' | 'log';

export const DEFAULT_GRID_COLS = 16;
export const DEFAULT_GRID_ROWS = 10;
export const DEFAULT_ROOM_SHAPE: RoomShape = 'rect';

export const ROOM_SHAPES: RoomShape[] = [
  'rect',
  'l_left',
  'l_right',
  'u_shape',
  't_shape',
  'narrow',
];

// Validation bounds synchronized verbatim with firebase-blueprint.json
export const BOUNDS = {
  restaurantNameMax: 64,
  tableLabelMax: 12,
  guestNameMax: 60,
  phoneMax: 24,
  notesMax: 160,
  capacityMin: 1,
  capacityMax: 20,
  gridColsMin: 8,
  gridColsMax: 24,
  gridRowsMin: 6,
  gridRowsMax: 16,
  spanMin: 1,
  spanMax: 4,
  quotedWaitMin: 0,
  quotedWaitMax: 300,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export const TABLE_ZONES: TableZone[] = ['Main', 'Patio', 'Bar', 'Private'];
export const ZONE_PREFERENCES: ZonePreference[] = ['Any', 'Main', 'Patio', 'Bar', 'Private'];
export const TABLE_SHAPES: { value: TableShape; label: string }[] = [
  { value: 'square', label: 'Square' },
  { value: 'round', label: 'Round' },
  { value: 'booth', label: 'Booth' },
  { value: 'bar', label: 'Bar' },
];

export interface RestaurantConfig {
  id: string;
  ownerId: string;
  name: string;
  gridCols: number;
  gridRows: number;
  seeded: boolean;
  roomShape?: RoomShape;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DiningTable {
  id: string;
  ownerId: string;
  label: string;
  shape: TableShape;
  capacity: number;
  zone: TableZone;
  x: number;
  y: number;
  w: number;
  h: number;
  status: TableStatus;
  currentPartyName: string;
  currentPartySize: number;
  seatedAtMs: number;
  clearingAtMs: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WaitlistEntry {
  id: string;
  ownerId: string;
  guestName: string;
  partySize: number;
  phone: string;
  quotedWaitMins: number;
  zonePreference: ZonePreference;
  notes: string;
  status: WaitlistStatus;
  assignedTableId: string;
  assignedTableLabel: string;
  addedAtMs: number;
  resolvedAtMs: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SeatingLog {
  id: string;
  ownerId: string;
  tableId: string;
  tableLabel: string;
  partyName: string;
  partySize: number;
  durationMins: number;
  completedAtMs: number;
  createdAt?: Timestamp;
}

export interface TableDraftInput {
  label: string;
  shape: TableShape;
  capacity: number;
  zone: TableZone;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WaitlistDraftInput {
  guestName: string;
  partySize: number;
  phone: string;
  quotedWaitMins: number;
  zonePreference: ZonePreference;
  notes: string;
}
