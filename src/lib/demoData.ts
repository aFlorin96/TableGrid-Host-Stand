import {
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
  DEFAULT_ROOM_SHAPE,
  type DiningTable,
  type RestaurantConfig,
  type SeatingLog,
  type WaitlistEntry,
} from '../types';
import { buildSampleFloorPlan } from './floorUtils';

const DEMO_OWNER = 'demo_host';

export function buildDemoState(roomName: string): {
  restaurant: RestaurantConfig;
  tables: DiningTable[];
  waitlist: WaitlistEntry[];
  logs: SeatingLog[];
} {
  const now = Date.now();
  const min = 60_000;

  const restaurant: RestaurantConfig = {
    id: DEMO_OWNER,
    ownerId: DEMO_OWNER,
    name: roomName,
    gridCols: DEFAULT_GRID_COLS,
    gridRows: DEFAULT_GRID_ROWS,
    seeded: true,
    roomShape: DEFAULT_ROOM_SHAPE,
  };

  const sampleDefs = buildSampleFloorPlan();
  const seatOverrides: Record<
    string,
    Pick<DiningTable, 'status' | 'currentPartyName' | 'currentPartySize' | 'seatedAtMs' | 'clearingAtMs'>
  > = {
    B2: {
      status: 'seated',
      currentPartyName: 'Rossi',
      currentPartySize: 4,
      seatedAtMs: now - 34 * min,
      clearingAtMs: 0,
    },
    B3: {
      status: 'seated',
      currentPartyName: 'Conti',
      currentPartySize: 6,
      seatedAtMs: now - 67 * min,
      clearingAtMs: 0,
    },
    T1: {
      status: 'seated',
      currentPartyName: 'Bianchi',
      currentPartySize: 2,
      seatedAtMs: now - 19 * min,
      clearingAtMs: 0,
    },
    T2: {
      status: 'seated',
      currentPartyName: 'Ferri',
      currentPartySize: 3,
      seatedAtMs: now - 48 * min,
      clearingAtMs: 0,
    },
    T5: {
      status: 'clearing',
      currentPartyName: '',
      currentPartySize: 0,
      seatedAtMs: 0,
      clearingAtMs: now - 4 * min,
    },
    PR1: {
      status: 'seated',
      currentPartyName: 'Galluzzi',
      currentPartySize: 8,
      seatedAtMs: now - 94 * min,
      clearingAtMs: 0,
    },
    BR2: {
      status: 'seated',
      currentPartyName: 'Lombardi',
      currentPartySize: 2,
      seatedAtMs: now - 26 * min,
      clearingAtMs: 0,
    },
    P1: {
      status: 'clearing',
      currentPartyName: '',
      currentPartySize: 0,
      seatedAtMs: 0,
      clearingAtMs: now - 2 * min,
    },
    P3: {
      status: 'seated',
      currentPartyName: 'Marchetti',
      currentPartySize: 5,
      seatedAtMs: now - 41 * min,
      clearingAtMs: 0,
    },
  };

  const tables: DiningTable[] = sampleDefs
    .map((def, idx) => {
      const ov = seatOverrides[def.label];
      return {
        id: `demo_tbl_${idx + 1}`,
        ownerId: DEMO_OWNER,
        label: def.label,
        shape: def.shape,
        capacity: def.capacity,
        zone: def.zone,
        x: def.x,
        y: def.y,
        w: def.w,
        h: def.h,
        status: ov?.status ?? 'open',
        currentPartyName: ov?.currentPartyName ?? '',
        currentPartySize: ov?.currentPartySize ?? 0,
        seatedAtMs: ov?.seatedAtMs ?? 0,
        clearingAtMs: ov?.clearingAtMs ?? 0,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  const waitlist: WaitlistEntry[] = [
    {
      id: 'demo_wl_1',
      ownerId: DEMO_OWNER,
      guestName: 'Esposito',
      partySize: 2,
      phone: '+39 333 418 2201',
      quotedWaitMins: 15,
      zonePreference: 'Patio',
      notes: '',
      status: 'waiting',
      assignedTableId: '',
      assignedTableLabel: '',
      addedAtMs: now - 18 * min,
      resolvedAtMs: 0,
    },
    {
      id: 'demo_wl_2',
      ownerId: DEMO_OWNER,
      guestName: 'Moretti',
      partySize: 4,
      phone: '+39 340 812 9904',
      quotedWaitMins: 20,
      zonePreference: 'Main',
      notes: 'Seggiolone',
      status: 'waiting',
      assignedTableId: '',
      assignedTableLabel: '',
      addedAtMs: now - 11 * min,
      resolvedAtMs: 0,
    },
    {
      id: 'demo_wl_3',
      ownerId: DEMO_OWNER,
      guestName: 'De Luca',
      partySize: 6,
      phone: '',
      quotedWaitMins: 30,
      zonePreference: 'Any',
      notes: 'Compleanno',
      status: 'waiting',
      assignedTableId: '',
      assignedTableLabel: '',
      addedAtMs: now - 7 * min,
      resolvedAtMs: 0,
    },
    {
      id: 'demo_wl_4',
      ownerId: DEMO_OWNER,
      guestName: 'Riva',
      partySize: 8,
      phone: '+39 347 104 6621',
      quotedWaitMins: 40,
      zonePreference: 'Private',
      notes: '',
      status: 'waiting',
      assignedTableId: '',
      assignedTableLabel: '',
      addedAtMs: now - 3 * min,
      resolvedAtMs: 0,
    },
  ];

  const logs: SeatingLog[] = [
    {
      id: 'demo_log_1',
      ownerId: DEMO_OWNER,
      tableId: 'demo_tbl_4',
      tableLabel: 'T1',
      partyName: 'Sarti',
      partySize: 2,
      durationMins: 52,
      completedAtMs: now - 25 * min,
    },
    {
      id: 'demo_log_2',
      ownerId: DEMO_OWNER,
      tableId: 'demo_tbl_1',
      tableLabel: 'B1',
      partyName: 'Ricci',
      partySize: 4,
      durationMins: 68,
      completedAtMs: now - 38 * min,
    },
    {
      id: 'demo_log_3',
      ownerId: DEMO_OWNER,
      tableId: 'demo_tbl_12',
      tableLabel: 'P1',
      partyName: 'Gallo',
      partySize: 4,
      durationMins: 61,
      completedAtMs: now - 54 * min,
    },
    {
      id: 'demo_log_4',
      ownerId: DEMO_OWNER,
      tableId: 'demo_tbl_10',
      tableLabel: 'BR1',
      partyName: 'Villa',
      partySize: 2,
      durationMins: 43,
      completedAtMs: now - 72 * min,
    },
  ];

  return { restaurant, tables, waitlist, logs };
}
