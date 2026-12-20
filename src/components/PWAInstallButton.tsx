import { useEffect, useState } from 'react';
import { Download, MoreVertical, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Translations } from '../lib/i18n';

interface PWAInstallButtonProps {
  t: Translations;
  variant?: 'compact' | 'auth';
}

type GuideTab = 'ios' | 'android';

export function PWAInstallButton({ t, variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<GuideTab>('android');

  useEffect(() => {
    if (isIOS) setActiveTab('ios');
    else if (isAndroid) setActiveTab('android');
  }, [isIOS, isAndroid]);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  // Suppress when already running as an installed standalone PWA
  if (isInstalled) return null;

  const isEmbedded = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setActiveTab(isIOS ? 'ios' : 'android');
    setGuideOpen(true);
  };

  const buttonClasses =
    variant === 'auth'
      ? 'inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 underline-offset-4 hover:underline transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const iosSteps = [
    { text: t.installIOSStep1 },
    { text: t.installIOSStep2, icon: <Share className="w-3.5 h-3.5 text-slate-700 inline ml-1 -mt-0.5" aria-hidden="true" /> },
    { text: t.installIOSStep3 },
  ];

  const androidSteps = [
    { text: t.installAndroidStep1 },
    { text: t.installAndroidStep2, icon: <MoreVertical className="w-3.5 h-3.5 text-slate-700 inline ml-0.5 -mt-0.5" aria-hidden="true" /> },
    { text: t.installAndroidStep3 },
  ];

  const steps = activeTab === 'ios' ? iosSteps : androidSteps;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={buttonClasses}
      >
        <Download className={variant === 'auth' ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
        {t.installAppBtn}
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="pwa-install-title"
                  className="font-display text-lg font-bold tracking-tight text-slate-900"
                >
                  {t.installModalTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  {t.installModalSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label={t.closeDialog}
                className="p-1 text-slate-400 hover:text-slate-900 rounded-md transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={() => {
                  void install().then((ok) => {
                    if (ok) setGuideOpen(false);
                  });
                }}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {t.installNowBtn}
              </button>
            )}

            <div className="mt-5 flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'android'}
                onClick={() => setActiveTab('android')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'android'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.installTabAndroid}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ios'}
                onClick={() => setActiveTab('ios')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'ios'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.installTabIOS}
              </button>
            </div>

            <ol className="mt-4 space-y-3">
              {steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 w-5 h-5 shrink-0 flex items-center justify-center border border-slate-300 rounded-md mt-0.5">
                    {idx + 1}
                  </span>
                  <span>
                    {step.text}
                    {step.icon}
                  </span>
                </li>
              ))}
            </ol>

            {isEmbedded && (
              <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                {t.installIframeNote}
              </p>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="mt-5 w-full py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {t.installCloseBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
