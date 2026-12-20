import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import {
  BOUNDS,
  ZONE_PREFERENCES,
  type DiningTable,
  type WaitlistDraftInput,
  type WaitlistEntry,
  type ZonePreference,
} from '../types';
import type { Translations } from '../lib/i18n';
import { estimateWaitMins, tableFitsParty } from '../lib/floorUtils';

interface AddPartyModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: WaitlistDraftInput) => Promise<void>;
  tables: DiningTable[];
  waitingEntries: WaitlistEntry[];
  t: Translations;
}

export function AddPartyModal({
  open,
  onClose,
  onSubmit,
  tables,
  waitingEntries,
  t,
}: AddPartyModalProps) {
  const [guestName, setGuestName] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [phone, setPhone] = useState('');
  const [zonePreference, setZonePreference] = useState<ZonePreference>('Any');
  const [quotedWaitMins, setQuotedWaitMins] = useState(15);
  const [quoteTouched, setQuoteTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setGuestName('');
      setPartySize(2);
      setPhone('');
      setZonePreference('Any');
      setNotes('');
      setQuoteTouched(false);
      setError(null);
      setQuotedWaitMins(estimateWaitMins(tables, waitingEntries, 2));
    }
  }, [open, tables, waitingEntries]);

  useEffect(() => {
    if (open && !quoteTouched) {
      setQuotedWaitMins(estimateWaitMins(tables, waitingEntries, partySize));
    }
  }, [partySize, open, quoteTouched, tables, waitingEntries]);

  if (!open) return null;

  const matchingOpenCount = tables.filter((tbl) =>
    tableFitsParty(tbl, partySize, zonePreference),
  ).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed) {
      setError(t.guestNameRequired);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        guestName: trimmed.slice(0, BOUNDS.guestNameMax),
        partySize,
        phone: phone.trim().slice(0, BOUNDS.phoneMax),
        quotedWaitMins,
        zonePreference,
        notes: notes.trim().slice(0, BOUNDS.notesMax),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.addPartyError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-party-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <h2 id="add-party-title" className="font-display text-lg font-semibold text-slate-900">
            {t.addWalkInTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeDialog}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">
          <div>
            <label htmlFor="guest-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t.guestNameLabel}
            </label>
            <input
              id="guest-name"
              type="text"
              autoFocus
              required
              maxLength={BOUNDS.guestNameMax}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder={t.guestNamePlaceholder}
              className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-sm font-medium text-slate-700">{t.partySizeLabel}</span>
              <span className="text-xs text-slate-500 tabular-nums">
                {matchingOpenCount > 0
                  ? t.matchingOpenTables(matchingOpenCount)
                  : t.noMatchingOpenTables}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5 mb-2">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPartySize(n)}
                  className={`py-2 text-sm font-mono tabular-nums font-medium rounded-lg border transition-colors cursor-pointer ${
                    partySize === n
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">{t.largerPartyLabel}</span>
              <input
                type="number"
                min={BOUNDS.capacityMin}
                max={BOUNDS.capacityMax}
                value={partySize}
                onChange={(e) =>
                  setPartySize(
                    Math.max(
                      BOUNDS.capacityMin,
                      Math.min(BOUNDS.capacityMax, Number(e.target.value) || 1),
                    ),
                  )
                }
                aria-label={t.partySizeLabel}
                className="w-20 px-2.5 py-1 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
              <span className="text-xs text-slate-500">{t.guestsMaxLabel(BOUNDS.capacityMax)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label htmlFor="quoted-wait" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t.quotedWaitLabel}
              </label>
              <input
                id="quoted-wait"
                type="number"
                min={BOUNDS.quotedWaitMin}
                max={BOUNDS.quotedWaitMax}
                step={5}
                value={quotedWaitMins}
                onChange={(e) => {
                  setQuoteTouched(true);
                  setQuotedWaitMins(
                    Math.max(
                      BOUNDS.quotedWaitMin,
                      Math.min(BOUNDS.quotedWaitMax, Number(e.target.value) || 0),
                    ),
                  );
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="zone-pref" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t.areaPrefLabel}
              </label>
              <select
                id="zone-pref"
                value={zonePreference}
                onChange={(e) => setZonePreference(e.target.value as ZonePreference)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                {ZONE_PREFERENCES.map((z) => (
                  <option key={z} value={z}>
                    {t.prefZoneLabels[z]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="guest-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t.phoneLabel} <span className="font-normal text-slate-400">{t.optionalWord}</span>
            </label>
            <input
              id="guest-phone"
              type="tel"
              maxLength={BOUNDS.phoneMax}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+39 333 123 4567"
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          <div>
            <label htmlFor="guest-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t.notesLabel} <span className="font-normal text-slate-400">{t.optionalWord}</span>
            </label>
            <input
              id="guest-notes"
              type="text"
              maxLength={BOUNDS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.notesPlaceholder}
              className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          {error && (
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting ? t.addingBtn : t.addToWaitlistBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
