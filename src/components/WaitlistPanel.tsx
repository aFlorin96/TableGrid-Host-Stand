import { useState } from 'react';
import { Clock, Plus, X, UserX, Check } from 'lucide-react';
import type { DiningTable, PartySizeFilter, WaitlistEntry } from '../types';
import type { Translations } from '../lib/i18n';
import {
  formatElapsedClock,
  getElapsedMinutes,
  matchesPartySizeFilter,
  tableFitsParty,
  tableFitsPartyAnyZone,
} from '../lib/floorUtils';

interface WaitlistPanelProps {
  entries: WaitlistEntry[];
  tables: DiningTable[];
  nowMs: number;
  sizeFilter: PartySizeFilter;
  seatingWaitlistEntryId: string | null;
  onChangeSizeFilter: (filter: PartySizeFilter) => void;
  onOpenAddParty: () => void;
  onToggleSeatMode: (entry: WaitlistEntry | null) => void;
  onSeatAtTable: (table: DiningTable, entry: WaitlistEntry) => Promise<void>;
  onAdjustQuote: (entry: WaitlistEntry, deltaMins: number) => Promise<void>;
  onResolveEntry: (entryId: string, outcome: 'cancelled' | 'no_show') => Promise<void>;
  t: Translations;
}

export function WaitlistPanel({
  entries,
  tables,
  nowMs,
  sizeFilter,
  seatingWaitlistEntryId,
  onChangeSizeFilter,
  onOpenAddParty,
  onToggleSeatMode,
  onSeatAtTable,
  onAdjustQuote,
  onResolveEntry,
  t,
}: WaitlistPanelProps) {
  const [quickPickId, setQuickPickId] = useState<string | null>(null);

  const filterTabs: { value: PartySizeFilter; label: string }[] = [
    { value: 'all', label: t.filterAll },
    { value: '1-2', label: '1–2' },
    { value: '3-4', label: '3–4' },
    { value: '5-6', label: '5–6' },
    { value: '7+', label: '7+' },
  ];

  const waiting = entries
    .filter((e) => e.status === 'waiting')
    .sort((a, b) => a.addedAtMs - b.addedAtMs);

  const filtered = waiting.filter((e) => matchesPartySizeFilter(e.partySize, sizeFilter));

  return (
    <aside className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden h-full">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2 sm:gap-3 mb-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 truncate">
              {t.waitlistTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {t.waitlistSummary(
                waiting.length,
                waiting.reduce((s, e) => s + e.partySize, 0),
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddParty}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.addParty}
          </button>
        </div>

        <div
          className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label={t.waitlistTitle}
        >
          {filterTabs.map((tab) => {
            const count = waiting.filter((e) =>
              matchesPartySizeFilter(e.partySize, tab.value),
            ).length;
            const active = sizeFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeSizeFilter(tab.value)}
                className={`py-1.5 px-0.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
                {count > 0 && (
                  <span className="ml-0.5 sm:ml-1 font-mono tabular-nums text-[10px] opacity-65">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {seatingWaitlistEntryId && (
        <div className="px-5 py-2.5 bg-blue-50 border-b border-blue-200 flex items-center justify-between gap-2 text-xs text-blue-900">
          <span className="truncate font-medium">{t.tapHighlightedHint}</span>
          <button
            type="button"
            onClick={() => onToggleSeatMode(null)}
            className="text-blue-700 hover:text-blue-900 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.cancelBtn}
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto max-h-[540px] divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-slate-900">
              {waiting.length === 0 ? t.waitlistClearTitle : t.noPartiesInRangeTitle}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {waiting.length === 0 ? t.waitlistClearDesc : t.noPartiesInRangeDesc}
            </p>
          </div>
        ) : (
          filtered.map((entry) => {
            const elapsedMins = getElapsedMinutes(entry.addedAtMs, nowMs);
            const pastQuote = entry.quotedWaitMins > 0 && elapsedMins >= entry.quotedWaitMins;
            const exactMatches = tables
              .filter((tbl) => tableFitsParty(tbl, entry.partySize, entry.zonePreference))
              .sort((a, b) => a.capacity - b.capacity);
            const anyMatches = tables
              .filter((tbl) => tableFitsPartyAnyZone(tbl, entry.partySize))
              .sort((a, b) => a.capacity - b.capacity);
            const suggestedTables = exactMatches.length > 0 ? exactMatches : anyMatches;
            const isSeatActive = seatingWaitlistEntryId === entry.id;
            const isQuickOpen = quickPickId === entry.id;

            return (
              <div
                key={entry.id}
                className={`px-4 sm:px-5 py-3.5 transition-colors ${
                  isSeatActive ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display font-semibold text-sm text-slate-900 truncate">
                        {entry.guestName}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-600 shrink-0">
                        {entry.partySize}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
                      <span
                        className={`font-mono tabular-nums font-medium ${
                          pastQuote ? 'text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        {formatElapsedClock(entry.addedAtMs, nowMs)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t.quoteLabel(entry.quotedWaitMins)}
                        {pastQuote ? ` · ${t.pastQuote}` : ''}
                      </span>
                      {entry.zonePreference !== 'Any' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{t.prefZoneLabels[entry.zonePreference]}</span>
                        </>
                      )}
                    </div>
                    {(entry.notes || entry.phone) && (
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {[entry.phone, entry.notes].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p
                      className={`text-[11px] mt-1 font-medium ${
                        suggestedTables.length > 0 ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {suggestedTables.length > 0
                        ? t.openFitSummary(
                            suggestedTables.length,
                            suggestedTables
                              .slice(0, 3)
                              .map((tbl) => tbl.label)
                              .join(', '),
                          )
                        : t.noOpenFit}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isSeatActive) {
                          onToggleSeatMode(null);
                          setQuickPickId(null);
                        } else {
                          onToggleSeatMode(entry);
                          setQuickPickId(suggestedTables.length > 0 ? entry.id : null);
                        }
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSeatActive
                          ? 'bg-blue-700 text-white'
                          : suggestedTables.length > 0
                            ? 'bg-slate-900 text-white hover:bg-slate-800'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isSeatActive ? t.pickingBtn : t.seatAction}
                    </button>
                  </div>
                </div>

                {isQuickOpen && suggestedTables.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1">{t.assignLabel}</span>
                    {suggestedTables.slice(0, 6).map((tbl) => (
                      <button
                        key={tbl.id}
                        type="button"
                        onClick={() => {
                          setQuickPickId(null);
                          onToggleSeatMode(null);
                          void onSeatAtTable(tbl, entry);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 text-slate-900 rounded-md hover:border-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        <Check className="w-3 h-3 text-emerald-700" />
                        {tbl.label}
                        <span className="font-mono tabular-nums text-[10px] text-slate-500">
                          {tbl.capacity}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
                  <button
                    type="button"
                    onClick={() => void onAdjustQuote(entry, 5)}
                    className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    {t.plus5mQuote}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onResolveEntry(entry.id, 'no_show')}
                    className="inline-flex items-center gap-1 hover:text-amber-700 transition-colors cursor-pointer"
                  >
                    <UserX className="w-3 h-3" />
                    {t.noShowBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onResolveEntry(entry.id, 'cancelled')}
                    className="inline-flex items-center gap-1 hover:text-red-700 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    {t.removeBtn}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
