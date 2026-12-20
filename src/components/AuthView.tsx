import { Grid3X3, Clock, Users } from 'lucide-react';
import type { Language, Translations } from '../lib/i18n';

interface AuthViewProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: Translations;
}

export function AuthView({
  onSignIn,
  signingIn,
  error,
  lang,
  onChangeLang,
  t,
}: AuthViewProps) {
  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col">
      <header className="w-full px-6 lg:px-10 h-16 flex items-center justify-between gap-8 border-b border-slate-200 bg-white">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Tableline
        </span>
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg shrink-0" role="group" aria-label="Language">
          <button
            type="button"
            onClick={() => onChangeLang('it')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              lang === 'it' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            IT
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
        </div>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? t.signingIn : t.signIn}
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-20 grid lg:grid-cols-12 gap-12 items-center">
        <section className="lg:col-span-5">
          <p className="text-xs font-medium text-slate-500 mb-3 tracking-wide">
            {t.authKicker}
          </p>
          <h1 className="font-display text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance] mb-5">
            {t.authHeadline}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-md">
            {t.authSubtitle}
          </p>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1H12v2.98h5.35c-.23 1.24-.94 2.29-2 2.99v2.48h3.23c1.89-1.74 2.97-4.3 2.97-7.35 0-.71-.06-1.39-.2-2.1Z"
              />
              <path
                fill="currentColor"
                d="M12 22c2.7 0 4.96-.9 6.62-2.45l-3.23-2.48c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.06v2.57A9.99 9.99 0 0 0 12 22Z"
              />
              <path
                fill="currentColor"
                d="M6.4 13.91A6 6 0 0 1 6.08 12c0-.66.11-1.31.32-1.91V7.52H3.06A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.06 4.48l3.34-2.57Z"
              />
              <path
                fill="currentColor"
                d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.99 14.7 2 12 2A9.99 9.99 0 0 0 3.06 7.52l3.34 2.57C7.19 7.74 9.4 5.98 12 5.98Z"
              />
            </svg>
            {signingIn ? t.openingSignIn : t.continueWithGoogle}
          </button>

          {error && (
            <p className="mt-4 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-6">
            <div>
              <Grid3X3 className="w-4 h-4 text-slate-700 mb-2" />
              <p className="text-sm font-medium text-slate-900">{t.authFeatureGridTitle}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t.authFeatureGridDesc}</p>
            </div>
            <div>
              <Clock className="w-4 h-4 text-slate-700 mb-2" />
              <p className="text-sm font-medium text-slate-900">{t.authFeatureTimersTitle}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t.authFeatureTimersDesc}</p>
            </div>
            <div>
              <Users className="w-4 h-4 text-slate-700 mb-2" />
              <p className="text-sm font-medium text-slate-900">{t.authFeatureWaitlistTitle}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t.authFeatureWaitlistDesc}</p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7" aria-hidden="true">
          <div className="floor-grid-surface bg-[size:32px_32px] border border-slate-200 rounded-xl p-6 sm:p-8 aspect-[16/10] relative overflow-hidden">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 tracking-wide mb-4">
              <span>{t.windowWall}</span>
              <span>{t.authPreviewLabel}</span>
            </div>

            <div className="grid grid-cols-4 gap-4 sm:gap-5 h-[calc(100%-3.5rem)] items-center">
              <div className="h-24 sm:h-28 rounded-lg border border-emerald-300 bg-emerald-50 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-slate-900 text-sm">B1</span>
                <span className="text-[11px] text-emerald-800 mt-0.5">
                  {t.statusLabels.open} · 4
                </span>
              </div>
              <div className="h-24 sm:h-28 rounded-lg border border-blue-300 bg-blue-50 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-slate-900 text-sm">B2</span>
                <span className="font-mono tabular-nums text-[11px] text-blue-800 mt-0.5">34:12</span>
              </div>
              <div className="h-24 sm:h-28 rounded-full border border-amber-300 bg-amber-50 flex flex-col items-center justify-center mx-auto w-24 sm:w-28">
                <span className="font-display font-bold text-slate-900 text-sm">T2</span>
                <span className="font-mono tabular-nums text-[11px] text-amber-800 mt-0.5">68:05</span>
              </div>
              <div className="h-24 sm:h-28 rounded-lg border border-orange-300 bg-orange-50 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-slate-900 text-sm">P1</span>
                <span className="text-[11px] text-orange-800 mt-0.5">{t.statusLabels.clearing}</span>
              </div>

              <div className="h-20 sm:h-24 rounded-lg border border-blue-300 bg-blue-50 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-slate-900 text-sm">T1</span>
                <span className="font-mono tabular-nums text-[11px] text-blue-800 mt-0.5">18:40</span>
              </div>
              <div className="h-20 sm:h-24 rounded-full border border-emerald-300 bg-emerald-50 flex flex-col items-center justify-center mx-auto w-20 sm:w-24">
                <span className="font-display font-bold text-slate-900 text-sm">T3</span>
                <span className="text-[11px] text-emerald-800 mt-0.5">
                  {t.statusLabels.open} · 4
                </span>
              </div>
              <div className="col-span-2 h-20 sm:h-24 rounded-lg border border-red-300 bg-red-50 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-slate-900 text-sm">
                  PR1 · {t.zoneLabels.Private}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-red-800 mt-0.5">
                  94:19 · {t.over90m}
                </span>
              </div>
            </div>

            <div className="absolute bottom-3 left-6 right-6 flex items-center justify-between text-[11px] text-slate-400">
              <span>{t.entranceHostStand}</span>
              <span>{t.kitchenPass}</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 lg:px-10 py-4 flex justify-end">
        <a
          href="https://aflorin96.it"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-slate-400 hover:text-slate-700 transition-colors whitespace-nowrap"
        >
          aFlorin 96 · aflorin96.it
        </a>
      </footer>
    </div>
  );
}
