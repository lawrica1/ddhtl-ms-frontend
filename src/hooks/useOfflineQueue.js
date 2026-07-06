import { useState, useEffect, useCallback } from 'react';
import { getQueueCount, processQueue } from '../store/offlineQueue';

/**
 * Manages the offline capture queue state and triggers processing on reconnect.
 */
export function useOfflineQueue({ processOnReconnect = true } = {}) {
  const [queueCount, setQueueCount] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const refreshCount = useCallback(async () => {
    const count = await getQueueCount();
    setQueueCount(count);
  }, []);

  useEffect(() => {
    refreshCount();

    const handleOnline = async () => {
      setIsOnline(true);
      if (processOnReconnect) {
        await processQueue();
      }
      await refreshCount();
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Also listen for Background Sync completion messages from Service Worker
    const handleSwMessage = (event) => {
      if (event.data?.type === 'QUEUE_PROCESSED') {
        refreshCount();
      }
    };
    navigator.serviceWorker?.addEventListener('message', handleSwMessage);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      navigator.serviceWorker?.removeEventListener('message', handleSwMessage);
    };
  }, [processOnReconnect, refreshCount]);

  return { queueCount, isOnline, refreshCount };
}
