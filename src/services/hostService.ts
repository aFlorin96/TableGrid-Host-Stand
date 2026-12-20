import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BOUNDS,
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
  DEFAULT_ROOM_SHAPE,
  type DiningTable,
  type RestaurantConfig,
  type RoomShape,
  type SeatingLog,
  type TableDraftInput,
  type WaitlistDraftInput,
  type WaitlistEntry,
} from '../types';
import {
  buildSampleFloorPlan,
  findOpenGridSlot,
  getElapsedMinutes,
  isRectInsideRoom,
} from '../lib/floorUtils';

function makeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${random}`;
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(val) ? val : min);
  return Math.max(min, Math.min(max, n));
}

function sanitizeText(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export async function ensureHostWorkspace(user: User): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const restaurantPath = `restaurants/${uid}`;

  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: sanitizeText(user.displayName || user.email?.split('@')[0] || 'Host', 80),
        email: sanitizeText(user.email || '', 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const restRef = doc(db, 'restaurants', uid);
    const restSnap = await getDoc(restRef);
    if (!restSnap.exists()) {
      await setDoc(restRef, {
        ownerId: uid,
        name: 'Sala Principale',
        gridCols: DEFAULT_GRID_COLS,
        gridRows: DEFAULT_GRID_ROWS,
        seeded: false,
        roomShape: DEFAULT_ROOM_SHAPE,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, restaurantPath);
  }
}

async function ensureRestaurantExists(ownerId: string): Promise<void> {
  const restRef = doc(db, 'restaurants', ownerId);
  const restSnap = await getDoc(restRef);
  if (!restSnap.exists()) {
    await setDoc(restRef, {
      ownerId,
      name: 'Sala Principale',
      gridCols: DEFAULT_GRID_COLS,
      gridRows: DEFAULT_GRID_ROWS,
      seeded: false,
      roomShape: DEFAULT_ROOM_SHAPE,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function fetchAllWorkspaceData(ownerId: string): Promise<{
  restaurant: RestaurantConfig | null;
  tables: DiningTable[];
  waitlist: WaitlistEntry[];
  logs: SeatingLog[];
}> {
  const [restSnap, tablesSnap, wlSnap, logsSnap] = await Promise.all([
    getDoc(doc(db, 'restaurants', ownerId)),
    getDocs(query(collectionPaths.tables(ownerId), where('ownerId', '==', ownerId), limit(100))),
    getDocs(query(collectionPaths.waitlist(ownerId), where('ownerId', '==', ownerId), limit(100))),
    getDocs(query(collectionPaths.logs(ownerId), where('ownerId', '==', ownerId), limit(100))),
  ]);

  const restaurant = restSnap.exists()
    ? ({ id: restSnap.id, ...(restSnap.data() as Omit<RestaurantConfig, 'id'>) })
    : null;
  const tables = tablesSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const waitlist = wlSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<WaitlistEntry, 'id'>) }))
    .sort((a, b) => a.addedAtMs - b.addedAtMs);
  const logs = logsSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<SeatingLog, 'id'>) }))
    .sort((a, b) => b.completedAtMs - a.completedAtMs);

  return { restaurant, tables, waitlist, logs };
}

export async function updateRestaurantName(ownerId: string, name: string): Promise<string> {
  const cleanName = sanitizeText(name, BOUNDS.restaurantNameMax) || 'Sala Principale';
  const path = `restaurants/${ownerId}`;
  try {
    await updateDoc(doc(db, 'restaurants', ownerId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
    return cleanName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRestaurantRoomShape(
  ownerId: string,
  roomShape: RoomShape,
): Promise<void> {
  const path = `restaurants/${ownerId}`;
  try {
    await ensureRestaurantExists(ownerId);
    await updateDoc(doc(db, 'restaurants', ownerId), {
      roomShape,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadSampleFloorPlan(
  ownerId: string,
  currentSeeded: boolean,
  roomShape: RoomShape = DEFAULT_ROOM_SHAPE,
  gridCols: number = DEFAULT_GRID_COLS,
  gridRows: number = DEFAULT_GRID_ROWS,
): Promise<DiningTable[]> {
  const tablesColPath = `restaurants/${ownerId}/tables`;
  try {
    await ensureRestaurantExists(ownerId);
    const batch = writeBatch(db);
    const samples = buildSampleFloorPlan();
    const placed: DiningTable[] = [];

    samples.forEach((sample, idx) => {
      const id = makeId(`tbl${idx + 1}`);
      let x = clampInt(sample.x, 0, Math.max(0, gridCols - sample.w));
      let y = clampInt(sample.y, 0, Math.max(0, gridRows - sample.h));
      const w = clampInt(sample.w, BOUNDS.spanMin, BOUNDS.spanMax);
      const h = clampInt(sample.h, BOUNDS.spanMin, BOUNDS.spanMax);

      if (!isRectInsideRoom({ x, y, w, h }, roomShape, gridCols, gridRows)) {
        const slot = findOpenGridSlot(w, h, placed, gridCols, gridRows, roomShape);
        if (!slot) return; // skip if room shape cannot fit this sample table
        x = slot.x;
        y = slot.y;
      }

      const tableObj: DiningTable = {
        id,
        ownerId,
        label: sanitizeText(sample.label, BOUNDS.tableLabelMax),
        shape: sample.shape,
        capacity: clampInt(sample.capacity, BOUNDS.capacityMin, BOUNDS.capacityMax),
        zone: sample.zone,
        x,
        y,
        w,
        h,
        status: 'open',
        currentPartyName: '',
        currentPartySize: 0,
        seatedAtMs: 0,
        clearingAtMs: 0,
      };
      placed.push(tableObj);

      batch.set(doc(db, tablesColPath, id), {
        ownerId: tableObj.ownerId,
        label: tableObj.label,
        shape: tableObj.shape,
        capacity: tableObj.capacity,
        zone: tableObj.zone,
        x: tableObj.x,
        y: tableObj.y,
        w: tableObj.w,
        h: tableObj.h,
        status: 'open',
        currentPartyName: '',
        currentPartySize: 0,
        seatedAtMs: 0,
        clearingAtMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    if (!currentSeeded) {
      batch.update(doc(db, 'restaurants', ownerId), {
        seeded: true,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return placed.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, tablesColPath);
  }
}

export async function createTable(
  ownerId: string,
  input: TableDraftInput,
  gridCols: number,
  gridRows: number,
): Promise<DiningTable> {
  const id = makeId('tbl');
  const path = `restaurants/${ownerId}/tables/${id}`;
  const w = clampInt(input.w, BOUNDS.spanMin, BOUNDS.spanMax);
  const h = clampInt(input.h, BOUNDS.spanMin, BOUNDS.spanMax);
  const label = sanitizeText(input.label, BOUNDS.tableLabelMax) || 'T1';
  const x = clampInt(input.x, 0, Math.max(0, gridCols - w));
  const y = clampInt(input.y, 0, Math.max(0, gridRows - h));
  const capacity = clampInt(input.capacity, BOUNDS.capacityMin, BOUNDS.capacityMax);

  try {
    await ensureRestaurantExists(ownerId);
    await setDoc(doc(db, 'restaurants', ownerId, 'tables', id), {
      ownerId,
      label,
      shape: input.shape,
      capacity,
      zone: input.zone,
      x,
      y,
      w,
      h,
      status: 'open',
      currentPartyName: '',
      currentPartySize: 0,
      seatedAtMs: 0,
      clearingAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId,
      label,
      shape: input.shape,
      capacity,
      zone: input.zone,
      x,
      y,
      w,
      h,
      status: 'open',
      currentPartyName: '',
      currentPartySize: 0,
      seatedAtMs: 0,
      clearingAtMs: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moveTable(
  ownerId: string,
  tableId: string,
  x: number,
  y: number,
): Promise<void> {
  const path = `restaurants/${ownerId}/tables/${tableId}`;
  try {
    await updateDoc(doc(db, 'restaurants', ownerId, 'tables', tableId), {
      x: clampInt(x, 0, 23),
      y: clampInt(y, 0, 15),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function relocateTablesInsideRoom(
  ownerId: string,
  tables: DiningTable[],
  roomShape: RoomShape,
  gridCols: number,
  gridRows: number,
): Promise<DiningTable[]> {
  const path = `restaurants/${ownerId}/tables`;
  const fixed: DiningTable[] = [];
  const batch = writeBatch(db);
  let movedAny = false;

  // Keep already-inside tables first so they hold their positions
  const inside = tables.filter((t) => isRectInsideRoom(t, roomShape, gridCols, gridRows));
  const outside = tables.filter((t) => !isRectInsideRoom(t, roomShape, gridCols, gridRows));
  fixed.push(...inside);

  for (const t of outside) {
    const slot = findOpenGridSlot(t.w, t.h, fixed, gridCols, gridRows, roomShape);
    if (slot) {
      const nextTable = { ...t, x: slot.x, y: slot.y };
      fixed.push(nextTable);
      batch.update(doc(db, path, t.id), {
        x: slot.x,
        y: slot.y,
        updatedAt: serverTimestamp(),
      });
      movedAny = true;
    } else {
      fixed.push(t);
    }
  }

  if (movedAny) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return fixed.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

export async function updateTableProperties(
  ownerId: string,
  tableId: string,
  input: TableDraftInput,
  gridCols: number,
  gridRows: number,
): Promise<Partial<DiningTable>> {
  const path = `restaurants/${ownerId}/tables/${tableId}`;
  const w = clampInt(input.w, BOUNDS.spanMin, BOUNDS.spanMax);
  const h = clampInt(input.h, BOUNDS.spanMin, BOUNDS.spanMax);
  const label = sanitizeText(input.label, BOUNDS.tableLabelMax) || 'T1';
  const capacity = clampInt(input.capacity, BOUNDS.capacityMin, BOUNDS.capacityMax);
  const x = clampInt(input.x, 0, Math.max(0, gridCols - w));
  const y = clampInt(input.y, 0, Math.max(0, gridRows - h));

  try {
    await updateDoc(doc(db, 'restaurants', ownerId, 'tables', tableId), {
      label,
      shape: input.shape,
      capacity,
      zone: input.zone,
      x,
      y,
      w,
      h,
      updatedAt: serverTimestamp(),
    });
    return { label, shape: input.shape, capacity, zone: input.zone, x, y, w, h };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTable(ownerId: string, tableId: string): Promise<void> {
  const path = `restaurants/${ownerId}/tables/${tableId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', ownerId, 'tables', tableId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seatWalkInAtTable(
  ownerId: string,
  table: DiningTable,
  partyName: string,
  partySize: number,
): Promise<{ currentPartyName: string; currentPartySize: number; seatedAtMs: number }> {
  const path = `restaurants/${ownerId}/tables/${table.id}`;
  const cleanName = sanitizeText(partyName, BOUNDS.guestNameMax) || 'Walk-in';
  const cleanSize = clampInt(partySize, BOUNDS.capacityMin, BOUNDS.capacityMax);
  const nowMs = Date.now();

  try {
    await updateDoc(doc(db, 'restaurants', ownerId, 'tables', table.id), {
      status: 'seated',
      currentPartyName: cleanName,
      currentPartySize: cleanSize,
      seatedAtMs: nowMs,
      clearingAtMs: 0,
      updatedAt: serverTimestamp(),
    });
    return { currentPartyName: cleanName, currentPartySize: cleanSize, seatedAtMs: nowMs };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seatWaitlistPartyAtTable(
  ownerId: string,
  table: DiningTable,
  entry: WaitlistEntry,
): Promise<{ nowMs: number; cleanName: string; cleanSize: number }> {
  const path = `restaurants/${ownerId}/tables/${table.id}`;
  const nowMs = Date.now();
  const cleanName = sanitizeText(entry.guestName, BOUNDS.guestNameMax) || 'Guest';
  const cleanSize = clampInt(entry.partySize, BOUNDS.capacityMin, BOUNDS.capacityMax);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'restaurants', ownerId, 'tables', table.id), {
      status: 'seated',
      currentPartyName: cleanName,
      currentPartySize: cleanSize,
      seatedAtMs: nowMs,
      clearingAtMs: 0,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'restaurants', ownerId, 'waitlist', entry.id), {
      status: 'seated',
      assignedTableId: table.id,
      assignedTableLabel: sanitizeText(table.label, BOUNDS.tableLabelMax),
      resolvedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { nowMs, cleanName, cleanSize };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateSeatedParty(
  ownerId: string,
  tableId: string,
  partyName: string,
  partySize: number,
): Promise<{ currentPartyName: string; currentPartySize: number }> {
  const path = `restaurants/${ownerId}/tables/${tableId}`;
  const cleanName = sanitizeText(partyName, BOUNDS.guestNameMax) || 'Walk-in';
  const cleanSize = clampInt(partySize, BOUNDS.capacityMin, BOUNDS.capacityMax);
  try {
    await updateDoc(doc(db, 'restaurants', ownerId, 'tables', tableId), {
      currentPartyName: cleanName,
      currentPartySize: cleanSize,
      updatedAt: serverTimestamp(),
    });
    return { currentPartyName: cleanName, currentPartySize: cleanSize };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markTableClearing(
  ownerId: string,
  table: DiningTable,
): Promise<{ clearingAtMs: number; log: SeatingLog | null }> {
  const path = `restaurants/${ownerId}/tables/${table.id}`;
  const nowMs = Date.now();
  let createdLog: SeatingLog | null = null;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'restaurants', ownerId, 'tables', table.id), {
      status: 'clearing',
      currentPartyName: '',
      currentPartySize: 0,
      seatedAtMs: 0,
      clearingAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });

    if (table.status === 'seated' && table.currentPartyName) {
      const logId = makeId('log');
      const durationMins = clampInt(getElapsedMinutes(table.seatedAtMs, nowMs), 0, 1440);
      createdLog = {
        id: logId,
        ownerId,
        tableId: table.id,
        tableLabel: sanitizeText(table.label, BOUNDS.tableLabelMax),
        partyName: sanitizeText(table.currentPartyName, BOUNDS.guestNameMax),
        partySize: clampInt(table.currentPartySize || 1, BOUNDS.capacityMin, BOUNDS.capacityMax),
        durationMins,
        completedAtMs: nowMs,
      };
      batch.set(doc(db, 'restaurants', ownerId, 'logs', logId), {
        ownerId: createdLog.ownerId,
        tableId: createdLog.tableId,
        tableLabel: createdLog.tableLabel,
        partyName: createdLog.partyName,
        partySize: createdLog.partySize,
        durationMins: createdLog.durationMins,
        completedAtMs: createdLog.completedAtMs,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { clearingAtMs: nowMs, log: createdLog };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markTableOpen(
  ownerId: string,
  table: DiningTable,
): Promise<{ log: SeatingLog | null }> {
  const path = `restaurants/${ownerId}/tables/${table.id}`;
  const nowMs = Date.now();
  let createdLog: SeatingLog | null = null;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'restaurants', ownerId, 'tables', table.id), {
      status: 'open',
      currentPartyName: '',
      currentPartySize: 0,
      seatedAtMs: 0,
      clearingAtMs: 0,
      updatedAt: serverTimestamp(),
    });

    if (table.status === 'seated' && table.currentPartyName) {
      const logId = makeId('log');
      createdLog = {
        id: logId,
        ownerId,
        tableId: table.id,
        tableLabel: sanitizeText(table.label, BOUNDS.tableLabelMax),
        partyName: sanitizeText(table.currentPartyName, BOUNDS.guestNameMax),
        partySize: clampInt(table.currentPartySize || 1, BOUNDS.capacityMin, BOUNDS.capacityMax),
        durationMins: clampInt(getElapsedMinutes(table.seatedAtMs, nowMs), 0, 1440),
        completedAtMs: nowMs,
      };
      batch.set(doc(db, 'restaurants', ownerId, 'logs', logId), {
        ownerId: createdLog.ownerId,
        tableId: createdLog.tableId,
        tableLabel: createdLog.tableLabel,
        partyName: createdLog.partyName,
        partySize: createdLog.partySize,
        durationMins: createdLog.durationMins,
        completedAtMs: createdLog.completedAtMs,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { log: createdLog };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addWaitlistParty(
  ownerId: string,
  input: WaitlistDraftInput,
): Promise<WaitlistEntry> {
  const id = makeId('wl');
  const path = `restaurants/${ownerId}/waitlist/${id}`;
  const nowMs = Date.now();
  const entry: WaitlistEntry = {
    id,
    ownerId,
    guestName: sanitizeText(input.guestName, BOUNDS.guestNameMax) || 'Walk-in Guest',
    partySize: clampInt(input.partySize, BOUNDS.capacityMin, BOUNDS.capacityMax),
    phone: sanitizeText(input.phone, BOUNDS.phoneMax),
    quotedWaitMins: clampInt(input.quotedWaitMins, BOUNDS.quotedWaitMin, BOUNDS.quotedWaitMax),
    zonePreference: input.zonePreference,
    notes: sanitizeText(input.notes, BOUNDS.notesMax),
    status: 'waiting',
    assignedTableId: '',
    assignedTableLabel: '',
    addedAtMs: nowMs,
    resolvedAtMs: 0,
  };

  try {
    await ensureRestaurantExists(ownerId);
    await setDoc(doc(db, 'restaurants', ownerId, 'waitlist', id), {
      ...entry,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return entry;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adjustWaitlistQuote(
  ownerId: string,
  entry: WaitlistEntry,
  deltaMins: number,
): Promise<number> {
  const path = `restaurants/${ownerId}/waitlist/${entry.id}`;
  const nextMins = clampInt(
    entry.quotedWaitMins + deltaMins,
    BOUNDS.quotedWaitMin,
    BOUNDS.quotedWaitMax,
  );
  try {
    await updateDoc(doc(db, 'restaurants', ownerId, 'waitlist', entry.id), {
      guestName: entry.guestName,
      partySize: entry.partySize,
      phone: entry.phone,
      quotedWaitMins: nextMins,
      zonePreference: entry.zonePreference,
      notes: entry.notes,
      updatedAt: serverTimestamp(),
    });
    return nextMins;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolveWaitlistEntry(
  ownerId: string,
  entryId: string,
  outcome: 'cancelled' | 'no_show',
): Promise<number> {
  const path = `restaurants/${ownerId}/waitlist/${entryId}`;
  const resolvedAtMs = Date.now();
  try {
    await updateDoc(doc(db, 'restaurants', ownerId, 'waitlist', entryId), {
      status: outcome,
      resolvedAtMs,
      updatedAt: serverTimestamp(),
    });
    return resolvedAtMs;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSeatingLog(ownerId: string, logId: string): Promise<void> {
  const path = `restaurants/${ownerId}/logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', ownerId, 'logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function resetAllTablesOpen(
  ownerId: string,
  tables: DiningTable[],
): Promise<void> {
  const path = `restaurants/${ownerId}/tables`;
  try {
    const batch = writeBatch(db);
    tables.forEach((t) => {
      if (t.status !== 'open') {
        batch.update(doc(db, 'restaurants', ownerId, 'tables', t.id), {
          status: 'open',
          currentPartyName: '',
          currentPartySize: 0,
          seatedAtMs: 0,
          clearingAtMs: 0,
          updatedAt: serverTimestamp(),
        });
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAllTables(
  ownerId: string,
  tables: DiningTable[],
): Promise<void> {
  if (tables.length === 0) return;
  const path = `restaurants/${ownerId}/tables`;
  try {
    const chunkSize = 400;
    for (let i = 0; i < tables.length; i += chunkSize) {
      const batch = writeBatch(db);
      tables.slice(i, i + chunkSize).forEach((t) => {
        batch.delete(doc(db, 'restaurants', ownerId, 'tables', t.id));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const collectionPaths = {
  tables: (ownerId: string) => collection(db, 'restaurants', ownerId, 'tables'),
  waitlist: (ownerId: string) => collection(db, 'restaurants', ownerId, 'waitlist'),
  logs: (ownerId: string) => collection(db, 'restaurants', ownerId, 'logs'),
};
