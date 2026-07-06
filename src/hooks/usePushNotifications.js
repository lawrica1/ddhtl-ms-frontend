import { useState, useCallback } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

/**
 * Converts a VAPID public key from base64url to Uint8Array.
 */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return new Uint8Array([...rawData].map((char) => char.charCodeAt(0)));
}

/**
 * Hook for managing Web Push notification subscription.
 */
export function usePushNotifications() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported] = useState(
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  );

  const subscribe = useCallback(async () => {
    if (!isSupported || !VAPID_PUBLIC_KEY) {
      toast.error('Push notifications are not supported on this device.');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('Notification permission denied.');
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });

      await api.post('/push/subscribe', { subscription });
      setIsSubscribed(true);
      return true;
    } catch (err) {
      console.error('Push subscription failed:', err);
      toast.error('Failed to enable push notifications.');
      return false;
    }
  }, [isSupported]);

  const unsubscribe = useCallback(async () => {
    try {
      await api.delete('/push/subscribe');
      setIsSubscribed(false);
    } catch {
      // Fail silently
    }
  }, []);

  return { isSupported, isSubscribed, subscribe, unsubscribe };
}
