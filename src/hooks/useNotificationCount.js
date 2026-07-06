import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

let globalCount = 0;
const subscribers = new Set();
let pollInterval = null;
let inFlight = false;

function notifySubscribers(count) {
  globalCount = count;
  subscribers.forEach((cb) => cb(count));
}

export function refreshNotificationCount() {
  const token = localStorage.getItem('ddhtlms_token');
  if (!token) {
    notifySubscribers(0);
    return Promise.resolve();
  }

  if (inFlight) return Promise.resolve();
  inFlight = true;

  return api.get('/notifications')
    .then(({ data }) => notifySubscribers(data.unreadCount ?? 0))
    .catch(() => {})
    .finally(() => {
      inFlight = false;
    });
}

function ensurePolling() {
  if (pollInterval || subscribers.size === 0) return;
  pollInterval = setInterval(refreshNotificationCount, 60_000);
}

function stopPollingIfIdle() {
  if (subscribers.size > 0 || !pollInterval) return;
  clearInterval(pollInterval);
  pollInterval = null;
}

export function useNotificationCount() {
  const [unreadCount, setUnreadCount] = useState(globalCount);

  const refresh = useCallback(() => { refreshNotificationCount(); }, []);

  useEffect(() => {
    subscribers.add(setUnreadCount);
    ensurePolling();
    return () => {
      subscribers.delete(setUnreadCount);
      stopPollingIfIdle();
    };
  }, []);

  useEffect(() => {
    refreshNotificationCount();
  }, []);

  return { unreadCount, refresh };
}
