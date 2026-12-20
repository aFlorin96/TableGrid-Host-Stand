import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Translations } from '../lib/i18n';

interface OfflineIndicatorProps {
  t: Translations;
}

export function OfflineIndicator({ t }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 bg-amber-50 border border-amber-300 rounded-lg shadow-sm text-xs font-medium text-amber-900"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{t.offlineNotice}</span>
    </div>
  );
}
