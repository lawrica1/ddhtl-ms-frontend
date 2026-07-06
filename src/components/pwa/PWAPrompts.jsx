import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function PWAPrompts() {
  const { t } = useTranslation();

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (import.meta.env.PROD && registration) {
        setInterval(() => registration.update(), 60 * 60 * 1000);
      }
    },
    onRegisterError(error) {
      console.error('[PWA] Service Worker registration failed:', error);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    toast.success(t('common.pwa.offlineReady'), {
      id: 'pwa-offline-ready',
      duration: 5000,
      icon: 'OK',
    });
    setOfflineReady(false);
  }, [offlineReady, setOfflineReady, t]);

  useEffect(() => {
    if (!needRefresh) return;
    toast(t('common.pwa.updating'), {
      id: 'pwa-updating',
      duration: 3000,
      icon: 'UP',
    });
    updateServiceWorker(true);
    setNeedRefresh(false);
  }, [needRefresh, setNeedRefresh, updateServiceWorker, t]);

  return null;
}
