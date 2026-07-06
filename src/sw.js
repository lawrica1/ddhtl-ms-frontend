import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst, StaleWhileRevalidate, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { BroadcastUpdatePlugin } from 'workbox-broadcast-update';

// Precache assets injected by vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Offline fallback
const FALLBACK_HTML = '/index.html';

// ── Runtime caching ─────────────────────────────────────────────────────────
registerRoute(
  ({ url }) => /\/api\/(land-titles|users|audit-logs|training|htr\/feedback)/.test(url.pathname),
  new NetworkFirst({
    cacheName: 'api-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 60 * 5 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new BroadcastUpdatePlugin({ headersToCheck: ['ETag', 'Last-Modified', 'content-length'] }),
    ],
    networkTimeoutSeconds: 8,
  })
);

registerRoute(
  ({ url }) => /\/api\/htr\/classify/.test(url.pathname),
  new StaleWhileRevalidate({
    cacheName: 'htr-classify-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 2 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

registerRoute(
  ({ url }) => url.hostname === 'res.cloudinary.com',
  new CacheFirst({
    cacheName: 'cloudinary-images',
    plugins: [
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// ── Navigate fallback for SPA ───────────────────────────────────────────────
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async ({ event }) => {
    try {
      return await fetch(event.request);
    } catch {
      return caches.match(FALLBACK_HTML);
    }
  }
);

// ── Background Sync: offline upload queue ───────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'ddhtlms-offline-upload') {
    event.waitUntil(processOfflineQueue());
  }
});

async function processOfflineQueue() {
  // Open the Dexie/IndexedDB database directly from the SW
  const db = await openDB();
  const tx = db.transaction('queue', 'readwrite');
  const store = tx.objectStore('queue');
  const index = store.index('status');
  const pending = await getAllFromIndex(index, 'pending');

  for (const entry of pending) {
    try {
      const blob = new Blob([entry.imageData], { type: entry.mimeType || 'image/jpeg' });
      const ext = (entry.mimeType || 'image/jpeg').split('/')[1] || 'jpg';
      const formData = new FormData();
      formData.append('document', blob, `capture-${entry.id}.${ext}`);
      formData.append('documentType', entry.documentType);

      const response = await fetch('/api/htr/upload', { method: 'POST', body: formData });

      if (response.ok) {
        const data = await response.json();
        const updateTx = db.transaction('queue', 'readwrite');
        const updateStore = updateTx.objectStore('queue');
        const record = await getRecord(updateStore, entry.id);
        if (record) {
          record.status = 'done';
          record.result = data;
          record.processedAt = new Date().toISOString();
          updateStore.put(record);
        }
        await updateTx.done;
      } else {
        const errorData = await response.json().catch(() => ({}));
        const updateTx = db.transaction('queue', 'readwrite');
        const updateStore = updateTx.objectStore('queue');
        const record = await getRecord(updateStore, entry.id);
        if (record) {
          record.status = 'failed';
          record.error = errorData.message || `HTTP ${response.status}`;
          updateStore.put(record);
        }
        await updateTx.done;
      }
    } catch (err) {
      // Network still unavailable — leave as pending for next sync
      console.warn('[SW] Sync failed for entry', entry.id, err.message);
    }
  }

  // Notify all open clients
  const clients = await self.clients.matchAll({ type: 'window' });
  clients.forEach((client) => client.postMessage({ type: 'QUEUE_PROCESSED' }));
}

// ── IndexedDB helpers (no Dexie in SW context) ──────────────────────────────
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ddhtlms_offline_queue', 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('queue')) {
        const store = db.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
        store.createIndex('documentType', 'documentType', { unique: false });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

function getAllFromIndex(index, value) {
  return new Promise((resolve, reject) => {
    const request = index.getAll(value);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getRecord(store, id) {
  return new Promise((resolve, reject) => {
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ── Auto-update ─────────────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
