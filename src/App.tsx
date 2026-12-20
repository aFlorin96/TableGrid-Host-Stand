import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { LogOut, RotateCcw } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  BOUNDS,
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
  DEFAULT_ROOM_SHAPE,
  TABLE_ZONES,
  type AppView,
  type DiningTable,
  type PartySizeFilter,
  type RestaurantConfig,
  type RoomShape,
  type SeatingLog,
  type TableDraftInput,
  type TableZone,
  type WaitlistDraftInput,
  type WaitlistEntry,
} from './types';
import {
  addWaitlistParty,
  adjustWaitlistQuote,
  collectionPaths,
  createTable,
  deleteAllTables,
  deleteSeatingLog,
  ensureHostWorkspace,
  fetchAllWorkspaceData,
  loadSampleFloorPlan,
  markTableClearing,
  markTableOpen,
  moveTable,
  relocateTablesInsideRoom,
  removeTable,
  resetAllTablesOpen,
  resolveWaitlistEntry,
  seatWaitlistPartyAtTable,
  seatWalkInAtTable,
  updateRestaurantName,
  updateRestaurantRoomShape,
  updateSeatedParty,
  updateTableProperties,
} from './services/hostService';
import {
  buildSampleFloorPlan,
  findOpenGridSlot,
  getElapsedMinutes,
  isRectInsideRoom,
  suggestNextTableLabel,
} from './lib/floorUtils';
import { buildDemoState } from './lib/demoData';
import { getInitialLanguage, saveLanguage, TRANSLATIONS, type Language } from './lib/i18n';
import { AuthView } from './components/AuthView';
import { FloorGrid } from './components/FloorGrid';
import { WaitlistPanel } from './components/WaitlistPanel';
import { TableInspector } from './components/TableInspector';
import { AddPartyModal } from './components/AddPartyModal';
import { ShiftLogView } from './components/ShiftLogView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  LayoutToolbar,
  type CustomTableInput,
  type TablePreset,
} from './components/LayoutToolbar';

function formatReadableError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // raw message
  }
  return err.message || fallback;
}

function sortTables(list: DiningTable[]): DiningTable[] {
  return [...list].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

function makeDemoId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => getInitialLanguage());
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    saveLanguage(lang);
  }, [lang]);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const demoModeRef = useRef(false);
  demoModeRef.current = demoMode;
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  // Live Firestore state (updated immediately on every mutation AND kept in sync via onSnapshot)
  const [restaurant, setRestaurant] = useState<RestaurantConfig | null>(null);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [logs, setLogs] = useState<SeatingLog[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  // UI state
  const [view, setView] = useState<AppView>('service');
  const [zoneFilter, setZoneFilter] = useState<'All' | TableZone>('All');
  const [sizeFilter, setSizeFilter] = useState<PartySizeFilter>('all');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [seatingWaitlistEntry, setSeatingWaitlistEntry] = useState<WaitlistEntry | null>(null);
  const [addPartyOpen, setAddPartyOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [addingTable, setAddingTable] = useState(false);
  const [clearingFloor, setClearingFloor] = useState(false);
  const [layoutNotice, setLayoutNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(
    null,
  );
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState('');

  // Shared 1-second clock tick for elapsed seating & waiting timers
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setDataError(null);
      if (nextUser) {
        setDemoMode(false);
        try {
          await ensureHostWorkspace(nextUser);
          const initial = await fetchAllWorkspaceData(nextUser.uid);
          if (initial.restaurant) setRestaurant(initial.restaurant);
          setTables(initial.tables);
          setWaitlist(initial.waitlist);
          setLogs(initial.logs);
          setWorkspaceReady(true);
        } catch (err) {
          setDataError(formatReadableError(err, t.unknownError));
          setWorkspaceReady(true);
        }
      } else if (!demoModeRef.current) {
        setWorkspaceReady(false);
        setRestaurant(null);
        setTables([]);
        setWaitlist([]);
        setLogs([]);
        setSelectedTableId(null);
        setSeatingWaitlistEntry(null);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  // Bounded live listeners keeping multi-tab / multi-device state in sync.
  useEffect(() => {
    if (!authReady || !workspaceReady || !uid || demoMode) return;

    const restPath = `restaurants/${uid}`;
    const unsubRest = onSnapshot(
      doc(db, 'restaurants', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Omit<RestaurantConfig, 'id'>;
          setRestaurant({ id: snap.id, ...data });
        }
      },
      (error) => {
        setDataError(formatReadableError(error, t.unknownError));
        handleFirestoreError(error, OperationType.GET, restPath);
      },
    );

    const tablesPath = `restaurants/${uid}/tables`;
    const tablesQuery = query(
      collectionPaths.tables(uid),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubTables = onSnapshot(
      tablesQuery,
      (snap) => {
        const next: DiningTable[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) }))
          .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
        setTables(next);
      },
      (error) => {
        setDataError(formatReadableError(error, t.unknownError));
        handleFirestoreError(error, OperationType.LIST, tablesPath);
      },
    );

    const waitlistPath = `restaurants/${uid}/waitlist`;
    const waitlistQuery = query(
      collectionPaths.waitlist(uid),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubWaitlist = onSnapshot(
      waitlistQuery,
      (snap) => {
        const next: WaitlistEntry[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WaitlistEntry, 'id'>) }))
          .sort((a, b) => a.addedAtMs - b.addedAtMs);
        setWaitlist(next);
      },
      (error) => {
        setDataError(formatReadableError(error, t.unknownError));
        handleFirestoreError(error, OperationType.LIST, waitlistPath);
      },
    );

    const logsPath = `restaurants/${uid}/logs`;
    const logsQuery = query(
      collectionPaths.logs(uid),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const next: SeatingLog[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SeatingLog, 'id'>),
          }))
          .sort((a, b) => b.completedAtMs - a.completedAtMs);
        setLogs(next);
      },
      (error) => {
        setDataError(formatReadableError(error, t.unknownError));
        handleFirestoreError(error, OperationType.LIST, logsPath);
      },
    );

    return () => {
      unsubRest();
      unsubTables();
      unsubWaitlist();
      unsubLogs();
    };
  }, [authReady, workspaceReady, uid, demoMode]);

  // Clear seat-mode entry if resolved elsewhere
  useEffect(() => {
    if (!seatingWaitlistEntry) return;
    const latest = waitlist.find((w) => w.id === seatingWaitlistEntry.id);
    if (!latest || latest.status !== 'waiting') {
      setSeatingWaitlistEntry(null);
    }
  }, [waitlist, seatingWaitlistEntry]);

  const gridCols = restaurant?.gridCols ?? DEFAULT_GRID_COLS;
  const gridRows = restaurant?.gridRows ?? DEFAULT_GRID_ROWS;
  const roomShape: RoomShape = restaurant?.roomShape ?? DEFAULT_ROOM_SHAPE;

  const selectedTable = useMemo(
    () => tables.find((tbl) => tbl.id === selectedTableId) ?? null,
    [tables, selectedTableId],
  );

  const outsideRoomTables = useMemo(
    () => tables.filter((tbl) => !isRectInsideRoom(tbl, roomShape, gridCols, gridRows)),
    [tables, roomShape, gridCols, gridRows],
  );

  const waitingEntries = useMemo(
    () => waitlist.filter((w) => w.status === 'waiting'),
    [waitlist],
  );

  const openTables = tables.filter((tbl) => tbl.status === 'open');
  const seatedTables = tables.filter((tbl) => tbl.status === 'seated');
  const clearingTables = tables.filter((tbl) => tbl.status === 'clearing');
  const openSeats = openTables.reduce((s, tbl) => s + tbl.capacity, 0);
  const seatedCovers = seatedTables.reduce(
    (s, tbl) => s + (tbl.currentPartySize || tbl.capacity),
    0,
  );
  const waitingGuests = waitingEntries.reduce((s, w) => s + w.partySize, 0);
  const avgTurnMins =
    logs.length > 0
      ? Math.round(logs.reduce((s, l) => s + l.durationMins, 0) / logs.length)
      : 0;

  async function handleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatReadableError(err, t.signInErrorFallback));
    } finally {
      setSigningIn(false);
    }
  }

  function handleEnterDemo() {
    const demo = buildDemoState(t.demoRoomName);
    setAuthError(null);
    setDataError(null);
    setLayoutNotice(null);
    setSelectedTableId(null);
    setSeatingWaitlistEntry(null);
    setZoneFilter('All');
    setSizeFilter('all');
    setView('service');
    setRestaurant(demo.restaurant);
    setTables(demo.tables);
    setWaitlist(demo.waitlist);
    setLogs(demo.logs);
    setDemoMode(true);
    setWorkspaceReady(true);
  }

  function handleExitDemo() {
    setDemoMode(false);
    setWorkspaceReady(false);
    setRestaurant(null);
    setTables([]);
    setWaitlist([]);
    setLogs([]);
    setSelectedTableId(null);
    setSeatingWaitlistEntry(null);
    setDataError(null);
    setLayoutNotice(null);
    setEditingRoomName(false);
    setAddPartyOpen(false);
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleChangeRoomShape(nextShape: RoomShape) {
    if (demoMode) {
      setRestaurant((prev) =>
        prev ? { ...prev, roomShape: nextShape } : prev,
      );
      return;
    }
    if (!uid) return;
    const prevShape = roomShape;
    setRestaurant((prev) =>
      prev
        ? { ...prev, roomShape: nextShape }
        : {
            id: uid,
            ownerId: uid,
            name: t.defaultRoomName,
            gridCols,
            gridRows,
            seeded: false,
            roomShape: nextShape,
          },
    );
    try {
      await updateRestaurantRoomShape(uid, nextShape);
    } catch (err) {
      setRestaurant((prev) => (prev ? { ...prev, roomShape: prevShape } : prev));
      setDataError(formatReadableError(err, t.unknownError));
    }
  }

  async function handleAutoFitTables() {
    if (demoMode) {
      setLayoutNotice(null);
      const placed: DiningTable[] = [];
      const toRelocate: DiningTable[] = [];
      for (const tbl of tables) {
        if (isRectInsideRoom(tbl, roomShape, gridCols, gridRows)) {
          placed.push(tbl);
        } else {
          toRelocate.push(tbl);
        }
      }
      for (const tbl of toRelocate) {
        const slot = findOpenGridSlot(tbl.w, tbl.h, placed, gridCols, gridRows, roomShape);
        placed.push(slot ? { ...tbl, x: slot.x, y: slot.y } : tbl);
      }
      setTables(sortTables(placed));
      return;
    }
    if (!uid) return;
    setLayoutNotice(null);
    try {
      const next = await relocateTablesInsideRoom(uid, tables, roomShape, gridCols, gridRows);
      setTables(next);
    } catch (err) {
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleLoadSampleFloor() {
    if (demoMode) {
      setLayoutNotice(null);
      setDataError(null);
      const placed = [...tables];
      for (const def of buildSampleFloorPlan()) {
        const fitsDirect =
          isRectInsideRoom(def, roomShape, gridCols, gridRows) &&
          !placed.some(
            (existing) =>
              def.x < existing.x + existing.w &&
              def.x + def.w > existing.x &&
              def.y < existing.y + existing.h &&
              def.y + def.h > existing.y,
          );
        const slot = fitsDirect
          ? { x: def.x, y: def.y }
          : findOpenGridSlot(def.w, def.h, placed, gridCols, gridRows, roomShape);
        if (!slot) continue;
        const label = tables.some((existing) => existing.label === def.label)
          ? suggestNextTableLabel(placed, def.label.replace(/\d+$/, '') || 'T')
          : def.label;
        placed.push({
          id: makeDemoId('demo_tbl'),
          ownerId: 'demo_host',
          label,
          shape: def.shape,
          capacity: def.capacity,
          zone: def.zone,
          x: slot.x,
          y: slot.y,
          w: def.w,
          h: def.h,
          status: 'open',
          currentPartyName: '',
          currentPartySize: 0,
          seatedAtMs: 0,
          clearingAtMs: 0,
        });
      }
      setTables(sortTables(placed));
      setRestaurant((prev) => (prev ? { ...prev, seeded: true } : prev));
      return;
    }
    if (!uid) return;
    setSeeding(true);
    setLayoutNotice(null);
    setDataError(null);
    try {
      const created = await loadSampleFloorPlan(
        uid,
        Boolean(restaurant?.seeded),
        roomShape,
        gridCols,
        gridRows,
      );
      setTables((prev) => {
        const merged = new Map(prev.map((item) => [item.id, item]));
        created.forEach((item) => merged.set(item.id, item));
        return sortTables(Array.from(merged.values()));
      });
      setRestaurant((prev) => (prev ? { ...prev, seeded: true } : prev));
    } catch (err) {
      const msg = formatReadableError(err, t.addTableError);
      setDataError(msg);
      setLayoutNotice({ text: msg, tone: 'error' });
    } finally {
      setSeeding(false);
    }
  }

  async function handleAddPreset(preset: TablePreset) {
    if (!demoMode && !uid) return;
    setLayoutNotice(null);
    setDataError(null);
    const slot = findOpenGridSlot(preset.w, preset.h, tables, gridCols, gridRows, roomShape);
    if (!slot) {
      setLayoutNotice({ text: t.noOpenSpaceError, tone: 'error' });
      return;
    }
    const label = suggestNextTableLabel(tables, preset.prefix);
    if (demoMode) {
      const created: DiningTable = {
        id: makeDemoId('demo_tbl'),
        ownerId: 'demo_host',
        label,
        shape: preset.shape,
        capacity: preset.capacity,
        zone: preset.zone,
        x: slot.x,
        y: slot.y,
        w: preset.w,
        h: preset.h,
        status: 'open',
        currentPartyName: '',
        currentPartySize: 0,
        seatedAtMs: 0,
        clearingAtMs: 0,
      };
      setTables((prev) => sortTables([...prev, created]));
      setSelectedTableId(created.id);
      setLayoutNotice({ text: t.tableAddedNotice(label), tone: 'info' });
      return;
    }
    setAddingTable(true);
    try {
      const created = await createTable(
        uid!,
        {
          label,
          shape: preset.shape,
          capacity: preset.capacity,
          zone: preset.zone,
          x: slot.x,
          y: slot.y,
          w: preset.w,
          h: preset.h,
        },
        gridCols,
        gridRows,
      );
      setTables((prev) => sortTables([...prev.filter((i) => i.id !== created.id), created]));
      setSelectedTableId(created.id);
      setLayoutNotice({ text: t.tableAddedNotice(label), tone: 'info' });
    } catch (err) {
      const msg = formatReadableError(err, t.addTableError);
      setDataError(msg);
      setLayoutNotice({ text: msg, tone: 'error' });
    } finally {
      setAddingTable(false);
    }
  }

  async function handleAddCustomTable(input: CustomTableInput) {
    if (!demoMode && !uid) return;
    setLayoutNotice(null);
    setDataError(null);
    const slot = findOpenGridSlot(input.w, input.h, tables, gridCols, gridRows, roomShape);
    if (!slot) {
      setLayoutNotice({ text: t.noOpenSpaceError, tone: 'error' });
      return;
    }
    if (demoMode) {
      const cleanLabel = input.label.trim().slice(0, BOUNDS.tableLabelMax) || suggestNextTableLabel(tables, 'T');
      const created: DiningTable = {
        id: makeDemoId('demo_tbl'),
        ownerId: 'demo_host',
        label: cleanLabel,
        shape: input.shape,
        capacity: Math.max(BOUNDS.capacityMin, Math.min(BOUNDS.capacityMax, Math.round(input.capacity))),
        zone: input.zone,
        x: slot.x,
        y: slot.y,
        w: input.w,
        h: input.h,
        status: 'open',
        currentPartyName: '',
        currentPartySize: 0,
        seatedAtMs: 0,
        clearingAtMs: 0,
      };
      setTables((prev) => sortTables([...prev, created]));
      setSelectedTableId(created.id);
      setLayoutNotice({ text: t.tableAddedNotice(cleanLabel), tone: 'info' });
      return;
    }
    setAddingTable(true);
    try {
      const created = await createTable(
        uid!,
        {
          label: input.label,
          shape: input.shape,
          capacity: input.capacity,
          zone: input.zone,
          x: slot.x,
          y: slot.y,
          w: input.w,
          h: input.h,
        },
        gridCols,
        gridRows,
      );
      setTables((prev) => sortTables([...prev.filter((i) => i.id !== created.id), created]));
      setSelectedTableId(created.id);
      setLayoutNotice({ text: t.tableAddedNotice(input.label), tone: 'info' });
    } catch (err) {
      const msg = formatReadableError(err, t.addTableError);
      setDataError(msg);
      setLayoutNotice({ text: msg, tone: 'error' });
    } finally {
      setAddingTable(false);
    }
  }

  async function handlePlaceAtCell(x: number, y: number) {
    if (!demoMode && !uid) return;
    setLayoutNotice(null);
    setDataError(null);
    if (!isRectInsideRoom({ x, y, w: 2, h: 2 }, roomShape, gridCols, gridRows)) {
      setLayoutNotice({ text: t.outsideCellError, tone: 'error' });
      return;
    }
    const label = suggestNextTableLabel(tables, 'T');
    if (demoMode) {
      const created: DiningTable = {
        id: makeDemoId('demo_tbl'),
        ownerId: 'demo_host',
        label,
        shape: 'round',
        capacity: 4,
        zone: x >= 10 ? 'Patio' : 'Main',
        x,
        y,
        w: 2,
        h: 2,
        status: 'open',
        currentPartyName: '',
        currentPartySize: 0,
        seatedAtMs: 0,
        clearingAtMs: 0,
      };
      setTables((prev) => sortTables([...prev, created]));
      setSelectedTableId(created.id);
      setLayoutNotice({ text: t.tableAddedNotice(label), tone: 'info' });
      return;
    }
    setAddingTable(true);
    try {
      const created = await createTable(
        uid!,
        {
          label,
          shape: 'round',
          capacity: 4,
          zone: x >= 10 ? 'Patio' : 'Main',
          x,
          y,
          w: 2,
          h: 2,
        },
        gridCols,
        gridRows,
      );
      setTables((prev) => sortTables([...prev.filter((i) => i.id !== created.id), created]));
      setSelectedTableId(created.id);
      setLayoutNotice({ text: t.tableAddedNotice(label), tone: 'info' });
    } catch (err) {
      const msg = formatReadableError(err, t.addTableError);
      setDataError(msg);
      setLayoutNotice({ text: msg, tone: 'error' });
    } finally {
      setAddingTable(false);
    }
  }

  async function handleMoveTable(tableId: string, x: number, y: number) {
    if (!demoMode && !uid) return;
    const previous = tables;
    setTables((prev) => prev.map((tbl) => (tbl.id === tableId ? { ...tbl, x, y } : tbl)));
    if (demoMode) return;
    try {
      await moveTable(uid!, tableId, x, y);
    } catch (err) {
      setTables(previous);
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleUpdateTableProperties(tableId: string, input: TableDraftInput) {
    if (demoMode) {
      const w = Math.max(BOUNDS.spanMin, Math.min(BOUNDS.spanMax, Math.round(input.w)));
      const h = Math.max(BOUNDS.spanMin, Math.min(BOUNDS.spanMax, Math.round(input.h)));
      const x = Math.max(0, Math.min(gridCols - w, Math.round(input.x)));
      const y = Math.max(0, Math.min(gridRows - h, Math.round(input.y)));
      const label = input.label.trim().slice(0, BOUNDS.tableLabelMax) || 'T';
      const capacity = Math.max(
        BOUNDS.capacityMin,
        Math.min(BOUNDS.capacityMax, Math.round(input.capacity)),
      );
      setTables((prev) =>
        sortTables(
          prev.map((tbl) =>
            tbl.id === tableId
              ? { ...tbl, label, shape: input.shape, capacity, zone: input.zone, x, y, w, h }
              : tbl,
          ),
        ),
      );
      return;
    }
    if (!uid) return;
    const updated = await updateTableProperties(uid, tableId, input, gridCols, gridRows);
    setTables((prev) =>
      sortTables(prev.map((tbl) => (tbl.id === tableId ? { ...tbl, ...updated } : tbl))),
    );
  }

  async function handleDeleteTable(tableId: string) {
    if (!demoMode && !uid) return;
    const target = tables.find((tbl) => tbl.id === tableId);
    const previous = tables;
    // Optimistically remove immediately so the table disappears instantaneously
    setTables((prev) => prev.filter((tbl) => tbl.id !== tableId));
    if (selectedTableId === tableId) setSelectedTableId(null);
    if (demoMode) {
      if (target) {
        setLayoutNotice({ text: t.tableDeletedNotice(target.label), tone: 'info' });
      }
      return;
    }
    try {
      await removeTable(uid!, tableId);
      if (target) {
        setLayoutNotice({ text: t.tableDeletedNotice(target.label), tone: 'info' });
      }
    } catch (err) {
      setTables(previous);
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleSeatWalkIn(table: DiningTable, partyName: string, partySize: number) {
    if (demoMode) {
      const cleanName = partyName.trim().slice(0, BOUNDS.guestNameMax) || t.walkInDefault;
      const cleanSize = Math.max(
        BOUNDS.capacityMin,
        Math.min(BOUNDS.capacityMax, Math.round(partySize)),
      );
      setTables((prev) =>
        prev.map((tbl) =>
          tbl.id === table.id
            ? {
                ...tbl,
                status: 'seated',
                currentPartyName: cleanName,
                currentPartySize: cleanSize,
                seatedAtMs: Date.now(),
                clearingAtMs: 0,
              }
            : tbl,
        ),
      );
      return;
    }
    if (!uid) return;
    const res = await seatWalkInAtTable(uid, table, partyName, partySize);
    setTables((prev) =>
      prev.map((tbl) =>
        tbl.id === table.id
          ? {
              ...tbl,
              status: 'seated',
              currentPartyName: res.currentPartyName,
              currentPartySize: res.currentPartySize,
              seatedAtMs: res.seatedAtMs,
              clearingAtMs: 0,
            }
          : tbl,
      ),
    );
  }

  async function handleSeatWaitlistAtTable(table: DiningTable, entry: WaitlistEntry) {
    if (!demoMode && !uid) return;
    setSeatingWaitlistEntry(null);
    const prevTables = tables;
    const prevWaitlist = waitlist;
    const nowMsVal = Date.now();

    setTables((prev) =>
      prev.map((tbl) =>
        tbl.id === table.id
          ? {
              ...tbl,
              status: 'seated',
              currentPartyName: entry.guestName,
              currentPartySize: entry.partySize,
              seatedAtMs: nowMsVal,
              clearingAtMs: 0,
            }
          : tbl,
      ),
    );
    setWaitlist((prev) =>
      prev.map((w) =>
        w.id === entry.id
          ? {
              ...w,
              status: 'seated',
              assignedTableId: table.id,
              assignedTableLabel: table.label,
              resolvedAtMs: nowMsVal,
            }
          : w,
      ),
    );
    setSelectedTableId(table.id);
    if (demoMode) return;

    try {
      const res = await seatWaitlistPartyAtTable(uid!, table, entry);
      setTables((prev) =>
        prev.map((tbl) =>
          tbl.id === table.id
            ? {
                ...tbl,
                status: 'seated',
                currentPartyName: res.cleanName,
                currentPartySize: res.cleanSize,
                seatedAtMs: res.nowMs,
                clearingAtMs: 0,
              }
            : tbl,
        ),
      );
    } catch (err) {
      setTables(prevTables);
      setWaitlist(prevWaitlist);
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleUpdateSeatedParty(tableId: string, partyName: string, partySize: number) {
    if (demoMode) {
      const cleanName = partyName.trim().slice(0, BOUNDS.guestNameMax) || t.walkInDefault;
      const cleanSize = Math.max(
        BOUNDS.capacityMin,
        Math.min(BOUNDS.capacityMax, Math.round(partySize)),
      );
      setTables((prev) =>
        prev.map((tbl) =>
          tbl.id === tableId
            ? { ...tbl, currentPartyName: cleanName, currentPartySize: cleanSize }
            : tbl,
        ),
      );
      return;
    }
    if (!uid) return;
    const res = await updateSeatedParty(uid, tableId, partyName, partySize);
    setTables((prev) =>
      prev.map((tbl) =>
        tbl.id === tableId
          ? { ...tbl, currentPartyName: res.currentPartyName, currentPartySize: res.currentPartySize }
          : tbl,
      ),
    );
  }

  async function handleMarkClearing(table: DiningTable) {
    if (!demoMode && !uid) return;
    const prevTables = tables;
    const nowVal = Date.now();
    setTables((prev) =>
      prev.map((tbl) =>
        tbl.id === table.id
          ? {
              ...tbl,
              status: 'clearing',
              currentPartyName: '',
              currentPartySize: 0,
              seatedAtMs: 0,
              clearingAtMs: nowVal,
            }
          : tbl,
      ),
    );
    if (demoMode) {
      if (table.status === 'seated') {
        const log: SeatingLog = {
          id: makeDemoId('demo_log'),
          ownerId: 'demo_host',
          tableId: table.id,
          tableLabel: table.label,
          partyName: table.currentPartyName || t.walkInDefault,
          partySize: table.currentPartySize || table.capacity,
          durationMins: getElapsedMinutes(table.seatedAtMs, nowVal),
          completedAtMs: nowVal,
        };
        setLogs((prev) => [log, ...prev]);
      }
      return;
    }
    try {
      const res = await markTableClearing(uid!, table);
      if (res.log) {
        setLogs((prev) => [res.log!, ...prev.filter((l) => l.id !== res.log!.id)]);
      }
    } catch (err) {
      setTables(prevTables);
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleMarkOpen(table: DiningTable) {
    if (!demoMode && !uid) return;
    const prevTables = tables;
    const nowVal = Date.now();
    setTables((prev) =>
      prev.map((tbl) =>
        tbl.id === table.id
          ? {
              ...tbl,
              status: 'open',
              currentPartyName: '',
              currentPartySize: 0,
              seatedAtMs: 0,
              clearingAtMs: 0,
            }
          : tbl,
      ),
    );
    if (demoMode) {
      if (table.status === 'seated') {
        const log: SeatingLog = {
          id: makeDemoId('demo_log'),
          ownerId: 'demo_host',
          tableId: table.id,
          tableLabel: table.label,
          partyName: table.currentPartyName || t.walkInDefault,
          partySize: table.currentPartySize || table.capacity,
          durationMins: getElapsedMinutes(table.seatedAtMs, nowVal),
          completedAtMs: nowVal,
        };
        setLogs((prev) => [log, ...prev]);
      }
      return;
    }
    try {
      const res = await markTableOpen(uid!, table);
      if (res.log) {
        setLogs((prev) => [res.log!, ...prev.filter((l) => l.id !== res.log!.id)]);
      }
    } catch (err) {
      setTables(prevTables);
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleAddWaitlistParty(input: WaitlistDraftInput) {
    if (demoMode) {
      const created: WaitlistEntry = {
        id: makeDemoId('demo_wl'),
        ownerId: 'demo_host',
        guestName: input.guestName.trim().slice(0, BOUNDS.guestNameMax),
        partySize: Math.max(
          BOUNDS.capacityMin,
          Math.min(BOUNDS.capacityMax, Math.round(input.partySize)),
        ),
        phone: input.phone.trim().slice(0, BOUNDS.phoneMax),
        quotedWaitMins: Math.max(
          BOUNDS.quotedWaitMin,
          Math.min(BOUNDS.quotedWaitMax, Math.round(input.quotedWaitMins)),
        ),
        zonePreference: input.zonePreference,
        notes: input.notes.trim().slice(0, BOUNDS.notesMax),
        status: 'waiting',
        assignedTableId: '',
        assignedTableLabel: '',
        addedAtMs: Date.now(),
        resolvedAtMs: 0,
      };
      setWaitlist((prev) => [...prev, created]);
      return;
    }
    if (!uid) return;
    const created = await addWaitlistParty(uid, input);
    setWaitlist((prev) => [...prev.filter((w) => w.id !== created.id), created]);
  }

  async function handleAdjustQuote(entry: WaitlistEntry, deltaMins: number) {
    if (demoMode) {
      const nextMins = Math.max(
        BOUNDS.quotedWaitMin,
        Math.min(BOUNDS.quotedWaitMax, entry.quotedWaitMins + deltaMins),
      );
      setWaitlist((prev) =>
        prev.map((w) => (w.id === entry.id ? { ...w, quotedWaitMins: nextMins } : w)),
      );
      return;
    }
    if (!uid) return;
    try {
      const nextMins = await adjustWaitlistQuote(uid, entry, deltaMins);
      setWaitlist((prev) =>
        prev.map((w) => (w.id === entry.id ? { ...w, quotedWaitMins: nextMins } : w)),
      );
    } catch (err) {
      setDataError(formatReadableError(err, t.unknownError));
    }
  }

  async function handleResolveEntry(entryId: string, outcome: 'cancelled' | 'no_show') {
    if (!demoMode && !uid) return;
    const previous = waitlist;
    setWaitlist((prev) =>
      prev.map((w) => (w.id === entryId ? { ...w, status: outcome, resolvedAtMs: Date.now() } : w)),
    );
    if (demoMode) return;
    try {
      await resolveWaitlistEntry(uid!, entryId, outcome);
    } catch (err) {
      setWaitlist(previous);
      setDataError(formatReadableError(err, t.unknownError));
    }
  }

  async function handleDeleteLog(logId: string) {
    if (!demoMode && !uid) return;
    const previous = logs;
    setLogs((prev) => prev.filter((l) => l.id !== logId));
    if (demoMode) return;
    try {
      await deleteSeatingLog(uid!, logId);
    } catch (err) {
      setLogs(previous);
      setDataError(formatReadableError(err, t.unknownError));
    }
  }

  async function handleResetFloor() {
    if (!demoMode && !uid) return;
    const previous = tables;
    setTables((prev) =>
      prev.map((tbl) => ({
        ...tbl,
        status: 'open',
        currentPartyName: '',
        currentPartySize: 0,
        seatedAtMs: 0,
        clearingAtMs: 0,
      })),
    );
    if (demoMode) return;
    try {
      await resetAllTablesOpen(uid!, previous);
    } catch (err) {
      setTables(previous);
      setDataError(formatReadableError(err, t.updateTableError));
    }
  }

  async function handleClearAllTables() {
    if ((!demoMode && !uid) || tables.length === 0) return;
    const previous = tables;
    setClearingFloor(true);
    setLayoutNotice(null);
    setDataError(null);
    setTables([]);
    setSelectedTableId(null);
    setSeatingWaitlistEntry(null);
    if (demoMode) {
      setLayoutNotice({ text: t.floorClearedNotice, tone: 'info' });
      setClearingFloor(false);
      return;
    }
    try {
      await deleteAllTables(uid!, previous);
      setLayoutNotice({ text: t.floorClearedNotice, tone: 'info' });
    } catch (err) {
      setTables(previous);
      const msg = formatReadableError(err, t.clearFloorError);
      setDataError(msg);
      setLayoutNotice({ text: msg, tone: 'error' });
    } finally {
      setClearingFloor(false);
    }
  }

  async function handleSaveRoomName(e: React.FormEvent) {
    e.preventDefault();
    if (demoMode) {
      const cleanName = roomNameDraft.trim().slice(0, BOUNDS.restaurantNameMax) || t.demoRoomName;
      setRestaurant((prev) => (prev ? { ...prev, name: cleanName } : prev));
      setEditingRoomName(false);
      return;
    }
    if (!uid) return;
    try {
      const cleanName = await updateRestaurantName(uid, roomNameDraft);
      setRestaurant((prev) => (prev ? { ...prev, name: cleanName } : prev));
    } catch (err) {
      setDataError(formatReadableError(err, t.unknownError));
    } finally {
      setEditingRoomName(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <p className="text-sm text-slate-500">{t.loadingBoard}</p>
        <OfflineIndicator t={t} />
      </div>
    );
  }

  if (!user && !demoMode) {
    return (
      <>
        <AuthView
          onSignIn={() => void handleSignIn()}
          onEnterDemo={handleEnterDemo}
          signingIn={signingIn}
          error={authError}
          lang={lang}
          onChangeLang={setLang}
          t={t}
        />
        <OfflineIndicator t={t} />
      </>
    );
  }

  if (!demoMode && !workspaceReady && !dataError) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <p className="text-sm text-slate-500">{t.preparingRoom}</p>
        <OfflineIndicator t={t} />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F6F7F8] flex flex-col">
      {/* Top Bar Contract: 3 zones on sm+ (Wordmark — Concise text nav — 1 primary CTA); clean 2-row stack on phones */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200">
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 sm:gap-x-8 sm:h-16 pt-2.5 sm:pt-0">
          <button
            type="button"
            onClick={() => {
              setView('service');
              setSeatingWaitlistEntry(null);
            }}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer order-1"
          >
            Tableline
          </button>

          <nav
            className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-4 sm:gap-7 text-xs sm:text-sm font-medium border-t border-slate-100 sm:border-t-0 mt-2.5 sm:mt-0 pt-2 sm:pt-0"
            aria-label="Primary"
          >
            <button
              type="button"
              onClick={() => setView('service')}
              className={`pb-2 sm:py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'service'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.navService}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('layout');
                setSeatingWaitlistEntry(null);
              }}
              className={`pb-2 sm:py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'layout'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.navLayout}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('log');
                setSeatingWaitlistEntry(null);
              }}
              className={`pb-2 sm:py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'log'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.navLog}
            </button>
          </nav>

          <div className="shrink-0 order-2 sm:order-3">
            <button
              type="button"
              onClick={() => setAddPartyOpen(true)}
              className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.addParty}
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Workspace Context & Summary Strip */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3">
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {editingRoomName ? (
              <form onSubmit={handleSaveRoomName} className="flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  value={roomNameDraft}
                  onChange={(e) => setRoomNameDraft(e.target.value)}
                  onBlur={() => setEditingRoomName(false)}
                  maxLength={64}
                  className="px-2.5 py-1 text-sm font-display font-semibold border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRoomNameDraft(restaurant?.name || t.defaultRoomName);
                  setEditingRoomName(true);
                }}
                title={t.renameRoomTitle}
                className="font-display text-sm font-semibold text-slate-900 hover:text-slate-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                {restaurant?.name || t.defaultRoomName}
              </button>
            )}

            {demoMode && (
              <span className="text-xs font-medium text-amber-800 whitespace-nowrap">
                {t.demoBanner}
              </span>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {openTables.length}
                </span>{' '}
                {t.statOpen} ({openSeats} {t.statSeats})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-mono tabular-nums font-semibold text-blue-700">
                  {seatedTables.length}
                </span>{' '}
                {t.statSeated} ({seatedCovers} {t.statCovers})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-mono tabular-nums font-semibold text-orange-700">
                  {clearingTables.length}
                </span>{' '}
                {t.statClearing}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {waitingEntries.length}
                </span>{' '}
                {t.statWaiting} ({waitingGuests})
              </span>
              {logs.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.statAvgTurn}{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {avgTurnMins}m
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
            {view === 'service' && tables.length > 0 && (
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg max-w-full overflow-x-auto">
                {(['All', ...TABLE_ZONES] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneFilter(z)}
                    className={`px-2 sm:px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      zoneFilter === z
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {z === 'All' ? t.allZones : t.zoneLabels[z]}
                  </button>
                ))}
              </div>
            )}

            {view === 'service' && (seatedTables.length > 0 || clearingTables.length > 0) && (
              <button
                type="button"
                onClick={() => void handleResetFloor()}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.resetFloor}
              </button>
            )}

            <PWAInstallButton t={t} variant="compact" />

            <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg" role="group" aria-label="Language">
              <button
                type="button"
                onClick={() => setLang('it')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  lang === 'it' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                IT
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => (demoMode ? handleExitDemo() : void handleSignOut())}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {demoMode ? t.exitDemo : t.signOut}
            </button>
          </div>
        </div>
      </div>

      {dataError && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4">
            <p className="text-sm text-red-800 break-words" role="alert">
              {dataError}
            </p>
            <button
              type="button"
              onClick={() => setDataError(null)}
              className="text-xs font-medium text-red-800 hover:text-red-950 whitespace-nowrap shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full">
        {view === 'log' ? (
          <ShiftLogView logs={logs} onDeleteLog={handleDeleteLog} t={t} />
        ) : (
          <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-start">
            <div className="xl:col-span-8 space-y-4 sm:space-y-5 min-w-0">
              <FloorGrid
                tables={tables}
                gridCols={gridCols}
                gridRows={gridRows}
                roomShape={roomShape}
                nowMs={nowMs}
                editMode={view === 'layout'}
                zoneFilter={zoneFilter}
                selectedTableId={selectedTableId}
                seatingWaitlistEntry={seatingWaitlistEntry}
                onSelectTable={(id) => setSelectedTableId(id)}
                onMoveTable={handleMoveTable}
                onPlaceAtCell={handlePlaceAtCell}
                onSeatWaitlistAtTable={handleSeatWaitlistAtTable}
                onLoadSampleFloor={handleLoadSampleFloor}
                onAddFirstTable={() => {
                  setView('layout');
                  void handleAddPreset({
                    key: 'rd4',
                    prefix: 'T',
                    shape: 'round',
                    capacity: 4,
                    zone: 'Main',
                    w: 2,
                    h: 2,
                  });
                }}
                seeding={seeding}
                t={t}
              />
            </div>

            <div className="xl:col-span-4 space-y-5 min-w-0">
              {selectedTable && (
                <TableInspector
                  table={selectedTable}
                  tables={tables}
                  waitingEntries={waitingEntries}
                  gridCols={gridCols}
                  gridRows={gridRows}
                  roomShape={roomShape}
                  nowMs={nowMs}
                  editMode={view === 'layout'}
                  onClose={() => setSelectedTableId(null)}
                  onSeatWalkIn={handleSeatWalkIn}
                  onSeatWaitlistParty={handleSeatWaitlistAtTable}
                  onUpdateSeatedParty={handleUpdateSeatedParty}
                  onMarkClearing={handleMarkClearing}
                  onMarkOpen={handleMarkOpen}
                  onUpdateProperties={handleUpdateTableProperties}
                  onDeleteTable={handleDeleteTable}
                  t={t}
                />
              )}

              {view === 'layout' ? (
                <LayoutToolbar
                  roomShape={roomShape}
                  outsideCount={outsideRoomTables.length}
                  onChangeRoomShape={handleChangeRoomShape}
                  onAutoFitTables={handleAutoFitTables}
                  onAddPreset={handleAddPreset}
                  onAddCustomTable={handleAddCustomTable}
                  onLoadSampleFloor={handleLoadSampleFloor}
                  onClearAllTables={handleClearAllTables}
                  tableCount={tables.length}
                  suggestedLabel={suggestNextTableLabel(tables, 'T')}
                  hasTables={tables.length > 0}
                  seeding={seeding}
                  adding={addingTable}
                  clearing={clearingFloor}
                  notice={layoutNotice}
                  t={t}
                />
              ) : (
                <WaitlistPanel
                  entries={waitlist}
                  tables={tables}
                  nowMs={nowMs}
                  sizeFilter={sizeFilter}
                  seatingWaitlistEntryId={seatingWaitlistEntry?.id ?? null}
                  onChangeSizeFilter={setSizeFilter}
                  onOpenAddParty={() => setAddPartyOpen(true)}
                  onToggleSeatMode={setSeatingWaitlistEntry}
                  onSeatAtTable={handleSeatWaitlistAtTable}
                  onAdjustQuote={handleAdjustQuote}
                  onResolveEntry={handleResolveEntry}
                  t={t}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-end">
        <a
          href="https://aflorin96.it"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-slate-400 hover:text-slate-700 transition-colors whitespace-nowrap"
        >
          aFlorin 96 · aflorin96.it
        </a>
      </footer>

      <AddPartyModal
        open={addPartyOpen}
        onClose={() => setAddPartyOpen(false)}
        onSubmit={handleAddWaitlistParty}
        tables={tables}
        waitingEntries={waitingEntries}
        t={t}
      />

      <OfflineIndicator t={t} />
    </div>
  );
}
