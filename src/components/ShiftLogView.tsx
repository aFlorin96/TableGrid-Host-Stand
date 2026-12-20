import { Trash2 } from 'lucide-react';
import type { SeatingLog } from '../types';
import type { Translations } from '../lib/i18n';
import { formatTimeOfDay } from '../lib/floorUtils';

interface ShiftLogViewProps {
  logs: SeatingLog[];
  onDeleteLog: (logId: string) => Promise<void>;
  t: Translations;
}

export function ShiftLogView({ logs, onDeleteLog, t }: ShiftLogViewProps) {
  const totalTurns = logs.length;
  const totalCovers = logs.reduce((sum, l) => sum + (l.partySize || 0), 0);
  const avgTurnMins =
    totalTurns > 0
      ? Math.round(logs.reduce((sum, l) => sum + (l.durationMins || 0), 0) / totalTurns)
      : 0;

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{t.shiftLogTitle}</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{t.shiftLogSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm shrink-0">
          <div>
            <span className="text-slate-500 mr-2">{t.turnsStat}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">{totalTurns}</span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">{t.coversStat}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">{totalCovers}</span>
          </div>
          <div>
            <span className="text-slate-500 mr-2">{t.avgTurnStat}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {totalTurns > 0 ? `${avgTurnMins}m` : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {logs.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-medium text-slate-900">{t.noTurnsTitle}</p>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{t.noTurnsDesc}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-3 sm:px-5 whitespace-nowrap">{t.colTable}</th>
                  <th className="py-3 px-3 sm:px-5 whitespace-nowrap">{t.colParty}</th>
                  <th className="py-3 px-3 sm:px-5 text-right whitespace-nowrap">{t.colGuests}</th>
                  <th className="py-3 px-3 sm:px-5 text-right whitespace-nowrap">{t.colDuration}</th>
                  <th className="py-3 px-3 sm:px-5 text-right whitespace-nowrap">{t.colClearedAt}</th>
                  <th className="py-3 px-2 sm:px-3 w-10 sm:w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 sm:px-5 font-display font-semibold text-slate-900 whitespace-nowrap">
                      {log.tableLabel}
                    </td>
                    <td className="py-3 px-3 sm:px-5 text-slate-800 whitespace-nowrap">{log.partyName}</td>
                    <td className="py-3 px-3 sm:px-5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {log.partySize}
                    </td>
                    <td className="py-3 px-3 sm:px-5 text-right font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                      {log.durationMins}m
                    </td>
                    <td className="py-3 px-3 sm:px-5 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatTimeOfDay(log.completedAtMs)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteLog(log.id)}
                        aria-label={t.deleteLogLabel(log.partyName)}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
