import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import { processQueue } from '../../store/offlineQueue';

export default function OfflineBanner() {
  const { t } = useTranslation();
  const { queueCount, isOnline, refreshCount } = useOfflineQueue({ processOnReconnect: false });
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    if (!isOnline || syncing) return;
    setSyncing(true);
    try {
      await processQueue();
      await refreshCount();
    } finally {
      setSyncing(false);
    }
  };

  if (isOnline && queueCount === 0) return null;

  return (
    <div
      className={`flex-shrink-0 flex items-center justify-between gap-4 px-4 py-2 text-sm font-medium ${
        isOnline ? 'bg-blue-600 text-white' : 'bg-amber-500 text-amber-950'
      }`}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className="text-[10px] font-black tracking-wide">
          {isOnline ? 'SYNC' : 'OFF'}
        </span>
        {isOnline ? t('common.pwa.syncing', { count: queueCount }) : t('common.offline')}
        {queueCount > 0 && (
          <span className="bg-white/20 rounded-full px-2 py-0.5 text-xs font-bold">
            {t('common.pwa.queued', { count: queueCount })}
          </span>
        )}
      </span>
      {isOnline && queueCount > 0 && (
        <button
          onClick={handleSync}
          disabled={syncing}
          className="text-xs underline underline-offset-2 hover:no-underline disabled:opacity-60 whitespace-nowrap"
        >
          {syncing ? t('common.pwa.syncingNow') : t('common.pwa.syncNow')}
        </button>
      )}
    </div>
  );
}
