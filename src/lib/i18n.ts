import type { TableShape, TableStatus, TableZone, ZonePreference } from '../types';

export type Language = 'it' | 'en';

export const LANG_STORAGE_KEY = 'tableline_lang';

export function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'it';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'it') return saved;
  } catch {
    // ignore storage access errors
  }
  return 'it';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage access errors
  }
}

export interface Translations {
  // Brand & Auth
  tagline: string;
  signIn: string;
  signingIn: string;
  openingSignIn: string;
  continueWithGoogle: string;
  tryDemo: string;
  demoRoomName: string;
  demoBanner: string;
  exitDemo: string;
  authKicker: string;
  authHeadline: string;
  authSubtitle: string;
  authPreviewLabel: string;
  authFeatureGridTitle: string;
  authFeatureGridDesc: string;
  authFeatureTimersTitle: string;
  authFeatureTimersDesc: string;
  authFeatureWaitlistTitle: string;
  authFeatureWaitlistDesc: string;
  signInErrorFallback: string;
  loadingBoard: string;
  preparingRoom: string;

  // Nav & Workspace
  navService: string;
  navLayout: string;
  navLog: string;
  addParty: string;
  defaultRoomName: string;
  renameRoomTitle: string;
  statOpen: string;
  statSeats: string;
  statSeated: string;
  statCovers: string;
  statClearing: string;
  statWaiting: string;
  statAvgTurn: string;
  resetFloor: string;
  signOut: string;
  allZones: string;

  // Floor Grid
  windowWall: string;
  entranceHostStand: string;
  kitchenPass: string;
  mainZoneLabel: string;
  barPatioZoneLabel: string;
  hintEditMode: string;
  hintServiceMode: string;
  hintPickTable: (name: string, size: number) => string;
  emptyFloorTitle: string;
  emptyFloorDesc: string;
  loadSamplePlan: string;
  loadingLayout: string;
  placeTable: string;
  seatHere: string;
  fits: string;

  // Table statuses, zones, shapes & room shapes
  statusLabels: Record<TableStatus, string>;
  zoneLabels: Record<TableZone, string>;
  prefZoneLabels: Record<ZonePreference, string>;
  shapeLabels: Record<TableShape, string>;
  roomShapeTitle: string;
  roomShapeDesc: string;
  roomShapeLabels: Record<'rect' | 'l_left' | 'l_right' | 'u_shape' | 't_shape' | 'narrow', string>;
  outsideRoomWarning: (count: number) => string;
  autoFitBtn: string;
  tableDeletedNotice: (label: string) => string;
  outsideCellError: string;
  clearFloorBtn: string;
  confirmClearFloor: (count: number) => string;
  clearingFloorBtn: string;
  floorClearedNotice: string;
  clearFloorError: string;

  // Table Inspector
  tableHeading: (label: string) => string;
  seatsWord: string;
  closeTableDetails: string;
  labelField: string;
  capacityField: string;
  shapeField: string;
  zoneField: string;
  widthField: string;
  heightField: string;
  colField: string;
  rowField: string;
  deleteBtn: string;
  saveTableBtn: string;
  savingBtn: string;
  overlapError: string;
  updateTableError: string;
  seatWalkInHeading: string;
  partyNamePlaceholder: string;
  walkInDefault: string;
  seatingBtn: string;
  seatAtBtn: (label: string) => string;
  seatFromWaitlistHeading: string;
  waitingInline: (size: number, elapsed: string) => string;
  seatAction: string;
  elapsedSeatingTime: string;
  over90m: string;
  over60m: string;
  onPace: string;
  updatePartyInfo: string;
  markClearingBtn: string;
  setOpenBtn: string;
  timeInClearing: string;
  bussingLabel: string;
  markReadyOpenBtn: string;

  // Layout Toolbar
  placeTablesTitle: string;
  placeTablesDesc: string;
  customTableTitle: string;
  addTableBtn: string;
  addingTableBtn: string;
  noOpenSpaceError: string;
  tableAddedNotice: (label: string) => string;
  addTableError: string;
  loadSample14: string;
  presetLabels: {
    sq2: string;
    rd4: string;
    bt4: string;
    bt6: string;
    br2: string;
    pt4: string;
  };
  seatsAndSpan: (cap: number, w: number, h: number) => string;

  // Waitlist Panel
  waitlistTitle: string;
  waitlistSummary: (parties: number, guests: number) => string;
  filterAll: string;
  tapHighlightedHint: string;
  cancelBtn: string;
  waitlistClearTitle: string;
  waitlistClearDesc: string;
  noPartiesInRangeTitle: string;
  noPartiesInRangeDesc: string;
  quoteLabel: (mins: number) => string;
  pastQuote: string;
  openFitSummary: (count: number, labels: string) => string;
  noOpenFit: string;
  pickingBtn: string;
  assignLabel: string;
  plus5mQuote: string;
  noShowBtn: string;
  removeBtn: string;

  // Add Party Modal
  addWalkInTitle: string;
  closeDialog: string;
  guestNameLabel: string;
  guestNamePlaceholder: string;
  guestNameRequired: string;
  partySizeLabel: string;
  matchingOpenTables: (count: number) => string;
  noMatchingOpenTables: string;
  largerPartyLabel: string;
  guestsMaxLabel: (max: number) => string;
  quotedWaitLabel: string;
  areaPrefLabel: string;
  phoneLabel: string;
  optionalWord: string;
  notesLabel: string;
  notesPlaceholder: string;
  addToWaitlistBtn: string;
  addingBtn: string;
  addPartyError: string;

  // Shift Log
  shiftLogTitle: string;
  shiftLogSubtitle: string;
  turnsStat: string;
  coversStat: string;
  avgTurnStat: string;
  noTurnsTitle: string;
  noTurnsDesc: string;
  colTable: string;
  colParty: string;
  colGuests: string;
  colDuration: string;
  colClearedAt: string;
  deleteLogLabel: (name: string) => string;

  // Error Boundary
  errorBoundaryTitle: string;
  reloadBoard: string;
  unknownError: string;

  // PWA Install & Offline
  installAppBtn: string;
  installModalTitle: string;
  installModalSubtitle: string;
  installNowBtn: string;
  installTabIOS: string;
  installTabAndroid: string;
  installIOSStep1: string;
  installIOSStep2: string;
  installIOSStep3: string;
  installAndroidStep1: string;
  installAndroidStep2: string;
  installAndroidStep3: string;
  installIframeNote: string;
  installCloseBtn: string;
  offlineNotice: string;
}

const IT: Translations = {
  tagline: 'Mappa Sala e Lista d’Attesa',
  signIn: 'Accedi',
  signingIn: 'Accesso...',
  openingSignIn: 'Apertura accesso Google...',
  continueWithGoogle: 'Continua con Google',
  tryDemo: 'Prova Demo',
  demoRoomName: 'Trattoria Demo',
  demoBanner: 'Modalità Demo · solo in locale',
  exitDemo: 'Esci da Demo',
  authKicker: 'Gestione Sala',
  authHeadline: 'Gestisci ogni turno con ordine.',
  authSubtitle:
    'Disponi i tavoli sulla griglia visiva della sala, aggiorna lo stato tra Libero, Occupato e In Pulizia con un tocco, monitora i tempi di permanenza e gestisci i gruppi in attesa.',
  authPreviewLabel: 'Anteprima Piantina',
  authFeatureGridTitle: 'Griglia Visiva',
  authFeatureGridDesc: 'Tavoli con snap su griglia',
  authFeatureTimersTitle: 'Timer Tavoli',
  authFeatureTimersDesc: 'Durata in tempo reale',
  authFeatureWaitlistTitle: 'Lista d’Attesa',
  authFeatureWaitlistDesc: 'Filtro per coperti',
  signInErrorFallback: 'Accesso annullato o bloccato dal browser.',
  loadingBoard: 'Caricamento bacheca...',
  preparingRoom: 'Preparazione sala...',

  navService: 'Servizio',
  navLayout: 'Layout Sala',
  navLog: 'Storico',
  addParty: 'Aggiungi Gruppo',
  defaultRoomName: 'Sala Principale',
  renameRoomTitle: 'Clicca per rinominare la sala',
  statOpen: 'liberi',
  statSeats: 'posti',
  statSeated: 'occupati',
  statCovers: 'coperti',
  statClearing: 'in pulizia',
  statWaiting: 'in attesa',
  statAvgTurn: 'Media turno',
  resetFloor: 'Libera Tutti',
  signOut: 'Esci',
  allZones: 'Tutte',

  windowWall: 'Parete Finestre',
  entranceHostStand: 'Ingresso · Accoglienza',
  kitchenPass: 'Pass Cucina',
  mainZoneLabel: 'Sala Principale',
  barPatioZoneLabel: 'Bar e Terrazza',
  hintEditMode: 'Trascina i tavoli o clicca una cella vuota per posizionare',
  hintServiceMode: 'Clicca un tavolo per far accomodare, cronometrare o liberare',
  hintPickTable: (name, size) => `Seleziona un tavolo libero per ${name} (${size})`,
  emptyFloorTitle: 'Nessun tavolo posizionato',
  emptyFloorDesc:
    'Carica una piantina iniziale da 14 tavoli oppure aggiungi i tavoli uno alla volta in Layout Sala.',
  loadSamplePlan: 'Carica Piantina Esempio',
  loadingLayout: 'Caricamento piantina...',
  placeTable: 'Nuovo Tavolo',
  seatHere: 'Assegna',
  fits: 'Adatto',

  statusLabels: {
    open: 'Libero',
    seated: 'Occupato',
    clearing: 'In Pulizia',
  },
  zoneLabels: {
    Main: 'Sala',
    Patio: 'Terrazza',
    Bar: 'Bar',
    Private: 'Privé',
  },
  prefZoneLabels: {
    Any: 'Qualsiasi',
    Main: 'Sala',
    Patio: 'Terrazza',
    Bar: 'Bar',
    Private: 'Privé',
  },
  shapeLabels: {
    square: 'Quadrato',
    round: 'Rotondo',
    booth: 'Divanetto',
    bar: 'Bancone',
  },
  roomShapeTitle: 'Forma del Locale',
  roomShapeDesc: 'Scegli la pianta architettonica della sala.',
  roomShapeLabels: {
    rect: 'Rettangolo',
    l_left: 'A L (sx)',
    l_right: 'A L (dx)',
    u_shape: 'A U',
    t_shape: 'A T',
    narrow: 'Sala Lunga',
  },
  outsideRoomWarning: (count) =>
    count === 1
      ? '1 tavolo è fuori dalla nuova forma.'
      : `${count} tavoli sono fuori dalla nuova forma.`,
  autoFitBtn: 'Adatta nella sala',
  tableDeletedNotice: (label) => `Tavolo ${label} eliminato.`,
  outsideCellError: 'La posizione è fuori dal perimetro del locale.',
  clearFloorBtn: 'Svuota Sala',
  confirmClearFloor: (count) => `Conferma eliminazione (${count})`,
  clearingFloorBtn: 'Svuotamento...',
  floorClearedNotice: 'Sala svuotata. Puoi riposizionare i tavoli o ricaricare la piantina.',
  clearFloorError: 'Impossibile svuotare la sala.',

  tableHeading: (label) => `Tavolo ${label}`,
  seatsWord: 'posti',
  closeTableDetails: 'Chiudi dettagli tavolo',
  labelField: 'Sigla',
  capacityField: 'Posti',
  shapeField: 'Forma',
  zoneField: 'Zona',
  widthField: 'Largh.',
  heightField: 'Alt.',
  colField: 'Col.',
  rowField: 'Riga',
  deleteBtn: 'Elimina',
  saveTableBtn: 'Salva Tavolo',
  savingBtn: 'Salvataggio...',
  overlapError: 'La posizione o la dimensione si sovrappone a un altro tavolo.',
  updateTableError: 'Impossibile aggiornare il tavolo.',
  seatWalkInHeading: 'Fai Accomodare',
  partyNamePlaceholder: 'Nome gruppo',
  walkInDefault: 'Cliente diretto',
  seatingBtn: 'Assegnazione...',
  seatAtBtn: (label) => `Accomoda a ${label}`,
  seatFromWaitlistHeading: 'Da Lista d’Attesa',
  waitingInline: (size, elapsed) => `${size} ospiti · ${elapsed} attesa`,
  seatAction: 'Accomoda',
  elapsedSeatingTime: 'Tempo Trascorso',
  over90m: 'Oltre 90m',
  over60m: 'Oltre 60m',
  onPace: 'Nei tempi',
  updatePartyInfo: 'Aggiorna dati gruppo',
  markClearingBtn: 'In Pulizia',
  setOpenBtn: 'Segna Libero',
  timeInClearing: 'Tempo in Pulizia',
  bussingLabel: 'Riordino',
  markReadyOpenBtn: 'Pronto (Libero)',

  placeTablesTitle: 'Posiziona Tavoli',
  placeTablesDesc:
    'Clicca un modello per inserirlo nello spazio libero, poi trascinalo sulla griglia.',
  customTableTitle: 'Tavolo Personalizzato',
  addTableBtn: 'Aggiungi Tavolo',
  addingTableBtn: 'Aggiunta...',
  noOpenSpaceError: 'Nessuno spazio libero sulla griglia per questa dimensione.',
  tableAddedNotice: (label) => `Tavolo ${label} aggiunto alla sala.`,
  addTableError: 'Impossibile aggiungere il tavolo.',
  loadSample14: 'Carica Piantina Esempio (14 tavoli)',
  presetLabels: {
    sq2: 'Quadrato 2 posti',
    rd4: 'Rotondo 4 posti',
    bt4: 'Divanetto 4 posti',
    bt6: 'Divanetto 6 posti',
    br2: 'Bancone 2 posti',
    pt4: 'Terrazza 4 posti',
  },
  seatsAndSpan: (cap, w, h) => `${cap} posti · ${w}×${h}`,

  waitlistTitle: 'Lista d’Attesa',
  waitlistSummary: (parties, guests) => `${parties} in attesa · ${guests} ospiti`,
  filterAll: 'Tutti',
  tapHighlightedHint: 'Tocca un tavolo libero evidenziato sulla mappa',
  cancelBtn: 'Annulla',
  waitlistClearTitle: 'Lista d’attesa vuota',
  waitlistClearDesc: 'I gruppi aggiunti appariranno qui con il timer di attesa.',
  noPartiesInRangeTitle: 'Nessun gruppo in questa fascia',
  noPartiesInRangeDesc: 'Seleziona Tutti per vedere gli altri gruppi in attesa.',
  quoteLabel: (mins) => `Stima ${mins}m`,
  pastQuote: 'Oltre stima',
  openFitSummary: (count, labels) =>
    `${count} ${count === 1 ? 'tavolo libero adatto' : 'tavoli liberi adatti'} (${labels})`,
  noOpenFit: 'Nessun tavolo libero adatto',
  pickingBtn: 'Scegli',
  assignLabel: 'Assegna:',
  plus5mQuote: '+5m stima',
  noShowBtn: 'Assente',
  removeBtn: 'Rimuovi',

  addWalkInTitle: 'Aggiungi Gruppo in Attesa',
  closeDialog: 'Chiudi finestra',
  guestNameLabel: 'Nome Ospite',
  guestNamePlaceholder: 'es. Rossi',
  guestNameRequired: 'Inserisci il nome del gruppo.',
  partySizeLabel: 'Numero Ospiti',
  matchingOpenTables: (count) =>
    count === 1 ? '1 tavolo libero adatto' : `${count} tavoli liberi adatti`,
  noMatchingOpenTables: 'Nessun tavolo libero adatto',
  largerPartyLabel: 'Gruppo numeroso:',
  guestsMaxLabel: (max) => `ospiti (max ${max})`,
  quotedWaitLabel: 'Attesa Stimata (min)',
  areaPrefLabel: 'Zona Preferita',
  phoneLabel: 'Telefono',
  optionalWord: 'opzionale',
  notesLabel: 'Note',
  notesPlaceholder: 'Seggiolone, compleanno, passeggino...',
  addToWaitlistBtn: 'Aggiungi in Lista',
  addingBtn: 'Salvataggio...',
  addPartyError: 'Impossibile aggiungere il gruppo.',

  shiftLogTitle: 'Storico Turni',
  shiftLogSubtitle:
    'I turni completati vengono salvati automaticamente quando un tavolo passa da Occupato a In Pulizia o Libero.',
  turnsStat: 'Turni',
  coversStat: 'Coperti',
  avgTurnStat: 'Durata media',
  noTurnsTitle: 'Nessun turno registrato',
  noTurnsDesc:
    'Fai accomodare un tavolo dalla vista Servizio e segnalo In Pulizia al termine per registrarlo qui.',
  colTable: 'Tavolo',
  colParty: 'Gruppo',
  colGuests: 'Ospiti',
  colDuration: 'Durata',
  colClearedAt: 'Liberato alle',
  deleteLogLabel: (name) => `Elimina storico per ${name}`,

  errorBoundaryTitle: 'Impossibile caricare la bacheca',
  reloadBoard: 'Ricarica Bacheca',
  unknownError: 'Si è verificato un errore imprevisto.',

  installAppBtn: 'Installa App',
  installModalTitle: 'Installa Tableline',
  installModalSubtitle: 'Aggiungila alla schermata Home per usarla a schermo intero come un’app su smartphone e tablet.',
  installNowBtn: 'Scarica e Installa ora',
  installTabIOS: 'iPhone / iPad (iOS)',
  installTabAndroid: 'Android',
  installIOSStep1: 'Apri questa pagina in Safari.',
  installIOSStep2: 'Tocca il pulsante Condividi nella barra in basso (quadrato con freccia verso l’alto).',
  installIOSStep3: 'Scorri verso il basso, tocca “Aggiungi alla schermata Home” e poi “Aggiungi”.',
  installAndroidStep1: 'Apri questa pagina in Chrome (o Edge).',
  installAndroidStep2: 'Tocca il menu con i tre puntini (⋮) in alto a destra.',
  installAndroidStep3: 'Seleziona “Installa app” o “Aggiungi a schermata Home” e conferma.',
  installIframeNote: 'Se stai visualizzando la pagina in un’anteprima incorporata, aprila prima direttamente in Safari o Chrome.',
  installCloseBtn: 'Chiudi',
  offlineNotice: 'Sei offline · visualizzazione dei dati salvati localmente.',
};

const EN: Translations = {
  tagline: 'Host Stand Floor Map & Waitlist',
  signIn: 'Sign In',
  signingIn: 'Signing in...',
  openingSignIn: 'Opening Google Sign-In...',
  continueWithGoogle: 'Continue with Google',
  tryDemo: 'Try Demo',
  demoRoomName: 'Demo Dining Room',
  demoBanner: 'Demo Mode · local only',
  exitDemo: 'Exit Demo',
  authKicker: 'Dining Room Operations',
  authHeadline: 'Calm floor pacing for every shift.',
  authSubtitle:
    'Arrange tables on a visual dining room grid, toggle Open, Seated, and Clearing states in one tap, track live elapsed turn times, and seat walk-ins by party size.',
  authPreviewLabel: 'Architectural Floor Preview',
  authFeatureGridTitle: 'Visual Grid',
  authFeatureGridDesc: 'Snap-to-grid layout',
  authFeatureTimersTitle: 'Turn Timers',
  authFeatureTimersDesc: 'Live elapsed clock',
  authFeatureWaitlistTitle: 'Waitlist',
  authFeatureWaitlistDesc: 'Filter by party size',
  signInErrorFallback: 'Sign-in was cancelled or blocked.',
  loadingBoard: 'Loading host board...',
  preparingRoom: 'Preparing dining room...',

  navService: 'Service',
  navLayout: 'Edit Layout',
  navLog: 'Shift Log',
  addParty: 'Add Party',
  defaultRoomName: 'Main Dining Room',
  renameRoomTitle: 'Click to rename room',
  statOpen: 'open',
  statSeats: 'seats',
  statSeated: 'seated',
  statCovers: 'covers',
  statClearing: 'clearing',
  statWaiting: 'waiting',
  statAvgTurn: 'Avg turn',
  resetFloor: 'Reset Floor',
  signOut: 'Sign Out',
  allZones: 'All',

  windowWall: 'Window Wall',
  entranceHostStand: 'Host Stand · Entrance',
  kitchenPass: 'Kitchen Pass',
  mainZoneLabel: 'Main Dining',
  barPatioZoneLabel: 'Bar & Patio',
  hintEditMode: 'Drag tables to move or click an empty cell to place one',
  hintServiceMode: 'Click a table to seat, time, or clear',
  hintPickTable: (name, size) => `Select an open table for ${name} (${size})`,
  emptyFloorTitle: 'No tables placed yet',
  emptyFloorDesc:
    'Start from a clean 14-table dining room layout or add tables one by one in Edit Layout mode.',
  loadSamplePlan: 'Load Sample Floor Plan',
  loadingLayout: 'Loading layout...',
  placeTable: 'Place Table',
  seatHere: 'Seat here',
  fits: 'Fits',

  statusLabels: {
    open: 'Open',
    seated: 'Seated',
    clearing: 'Clearing',
  },
  zoneLabels: {
    Main: 'Main',
    Patio: 'Patio',
    Bar: 'Bar',
    Private: 'Private',
  },
  prefZoneLabels: {
    Any: 'Any',
    Main: 'Main',
    Patio: 'Patio',
    Bar: 'Bar',
    Private: 'Private',
  },
  shapeLabels: {
    square: 'Square',
    round: 'Round',
    booth: 'Booth',
    bar: 'Bar',
  },
  roomShapeTitle: 'Room Shape',
  roomShapeDesc: 'Choose the architectural footprint of the venue.',
  roomShapeLabels: {
    rect: 'Rectangle',
    l_left: 'L-Shape (L)',
    l_right: 'L-Shape (R)',
    u_shape: 'U-Shape',
    t_shape: 'T-Shape',
    narrow: 'Narrow Hall',
  },
  outsideRoomWarning: (count) =>
    count === 1
      ? '1 table sits outside the new shape.'
      : `${count} tables sit outside the new shape.`,
  autoFitBtn: 'Fit inside room',
  tableDeletedNotice: (label) => `Table ${label} deleted.`,
  outsideCellError: 'Position is outside the room footprint.',
  clearFloorBtn: 'Clear Floor',
  confirmClearFloor: (count) => `Confirm delete (${count})`,
  clearingFloorBtn: 'Clearing...',
  floorClearedNotice: 'Floor cleared. You can place new tables or reload the sample plan.',
  clearFloorError: 'Unable to clear floor.',

  tableHeading: (label) => `Table ${label}`,
  seatsWord: 'seats',
  closeTableDetails: 'Close table details',
  labelField: 'Label',
  capacityField: 'Capacity',
  shapeField: 'Shape',
  zoneField: 'Zone',
  widthField: 'Width',
  heightField: 'Height',
  colField: 'Col',
  rowField: 'Row',
  deleteBtn: 'Delete',
  saveTableBtn: 'Save Table',
  savingBtn: 'Saving...',
  overlapError: 'Position or size overlaps another table.',
  updateTableError: 'Unable to update table.',
  seatWalkInHeading: 'Seat Walk-In',
  partyNamePlaceholder: 'Party name',
  walkInDefault: 'Walk-in',
  seatingBtn: 'Seating...',
  seatAtBtn: (label) => `Seat at ${label}`,
  seatFromWaitlistHeading: 'Seat from Waitlist',
  waitingInline: (size, elapsed) => `${size} guests · ${elapsed} waiting`,
  seatAction: 'Seat',
  elapsedSeatingTime: 'Elapsed Seating Time',
  over90m: 'Over 90m',
  over60m: 'Over 60m',
  onPace: 'On pace',
  updatePartyInfo: 'Update party info',
  markClearingBtn: 'Mark Clearing',
  setOpenBtn: 'Set Open',
  timeInClearing: 'Time in Clearing',
  bussingLabel: 'Bussing',
  markReadyOpenBtn: 'Mark Ready (Open)',

  placeTablesTitle: 'Place Tables',
  placeTablesDesc:
    'Click a preset to place it in the next open grid slot, then drag to arrange.',
  customTableTitle: 'Custom Table',
  addTableBtn: 'Add Table',
  addingTableBtn: 'Adding...',
  noOpenSpaceError: 'No open space left on the grid for this table size.',
  tableAddedNotice: (label) => `Table ${label} placed on the floor.`,
  addTableError: 'Unable to add table.',
  loadSample14: 'Load Sample 14-Table Layout',
  presetLabels: {
    sq2: '2-Top Square',
    rd4: '4-Top Round',
    bt4: '4-Top Booth',
    bt6: '6-Top Booth',
    br2: 'Bar Pair',
    pt4: 'Patio 4-Top',
  },
  seatsAndSpan: (cap, w, h) => `${cap} seats · ${w}×${h}`,

  waitlistTitle: 'Walk-In Waitlist',
  waitlistSummary: (parties, guests) => `${parties} waiting · ${guests} guests`,
  filterAll: 'All',
  tapHighlightedHint: 'Tap any highlighted open table on the floor map',
  cancelBtn: 'Cancel',
  waitlistClearTitle: 'Waitlist is clear',
  waitlistClearDesc: 'Walk-ins you add will appear here with live wait timers.',
  noPartiesInRangeTitle: 'No parties in this size range',
  noPartiesInRangeDesc: 'Try selecting All to view other waiting groups.',
  quoteLabel: (mins) => `Quote ${mins}m`,
  pastQuote: 'Past quote',
  openFitSummary: (count, labels) => `${count} open fit (${labels})`,
  noOpenFit: 'No matching open tables',
  pickingBtn: 'Picking',
  assignLabel: 'Assign:',
  plus5mQuote: '+5m quote',
  noShowBtn: 'No-show',
  removeBtn: 'Remove',

  addWalkInTitle: 'Add Walk-In Party',
  closeDialog: 'Close dialog',
  guestNameLabel: 'Guest Name',
  guestNamePlaceholder: 'e.g. Morales',
  guestNameRequired: 'Enter a guest or party name.',
  partySizeLabel: 'Party Size',
  matchingOpenTables: (count) =>
    `${count} open table${count === 1 ? '' : 's'} fit`,
  noMatchingOpenTables: 'No matching open tables',
  largerPartyLabel: 'Larger party:',
  guestsMaxLabel: (max) => `guests (max ${max})`,
  quotedWaitLabel: 'Quoted Wait (min)',
  areaPrefLabel: 'Area Preference',
  phoneLabel: 'Phone',
  optionalWord: 'optional',
  notesLabel: 'Notes',
  notesPlaceholder: 'High chair, birthday, stroller...',
  addToWaitlistBtn: 'Add to Waitlist',
  addingBtn: 'Adding...',
  addPartyError: 'Could not add party.',

  shiftLogTitle: 'Shift Turn Log',
  shiftLogSubtitle:
    'Completed seatings are recorded automatically when a table moves from Seated to Clearing or Open.',
  turnsStat: 'Turns',
  coversStat: 'Covers',
  avgTurnStat: 'Avg turn',
  noTurnsTitle: 'No completed turns yet',
  noTurnsDesc:
    'Seat a table from the Service view and mark it Clearing when the party finishes to log its duration here.',
  colTable: 'Table',
  colParty: 'Party',
  colGuests: 'Guests',
  colDuration: 'Duration',
  colClearedAt: 'Cleared At',
  deleteLogLabel: (name) => `Delete log for ${name}`,

  errorBoundaryTitle: 'Unable to load host board',
  reloadBoard: 'Reload Board',
  unknownError: 'An unexpected error occurred.',

  installAppBtn: 'Install App',
  installModalTitle: 'Install Tableline',
  installModalSubtitle: 'Add it to your Home Screen to launch full-screen like a native app on phone or tablet.',
  installNowBtn: 'Download & Install Now',
  installTabIOS: 'iPhone / iPad (iOS)',
  installTabAndroid: 'Android',
  installIOSStep1: 'Open this page in Safari.',
  installIOSStep2: 'Tap the Share button in the bottom toolbar (square with upward arrow).',
  installIOSStep3: 'Scroll down, tap “Add to Home Screen”, then tap “Add”.',
  installAndroidStep1: 'Open this page in Chrome (or Edge).',
  installAndroidStep2: 'Tap the three-dot menu (⋮) in the top-right corner.',
  installAndroidStep3: 'Choose “Install app” or “Add to Home screen” and confirm.',
  installIframeNote: 'If viewing inside an embedded preview, open the page directly in Safari or Chrome first.',
  installCloseBtn: 'Close',
  offlineNotice: 'You are offline · using cached app data.',
};

export const TRANSLATIONS: Record<Language, Translations> = {
  it: IT,
  en: EN,
};
