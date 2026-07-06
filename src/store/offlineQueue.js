/**
 * Offline document capture queue using Dexie.js (IndexedDB wrapper).
 *
 * Queue entries persist across browser restarts and page reloads.
 * On connectivity restore, the Service Worker Background Sync event
 * triggers processQueue() to upload pending entries.
 */
import Dexie from 'dexie';
import api from '../services/api';

const db = new Dexie('ddhtlms_offline_queue');

db.version(2).stores({
  queue: '++id, documentType, status, createdAt',
});

const MAX_QUEUE_SIZE = 50;

/**
 * Add a captured document image to the offline queue.
 *
 * @param {string} documentType - 'land_title'
 * @param {Blob}   imageBlob    - Raw image blob from camera/file picker
 * @returns {number} Local queue entry ID
 * @throws {Error} if the queue is full
 */
export async function enqueue(documentType, imageBlob) {
  const pendingCount = await db.queue.where('status').equals('pending').count();
  if (pendingCount >= MAX_QUEUE_SIZE) {
    throw new Error(`Offline queue is full (${MAX_QUEUE_SIZE} items). Please sync pending uploads before adding more.`);
  }

  // Store as ArrayBuffer + type for reliable IndexedDB serialization
  const arrayBuffer = imageBlob instanceof Blob ? await imageBlob.arrayBuffer() : imageBlob;
  const mimeType = imageBlob.type || 'image/jpeg';

  const id = await db.queue.add({
    documentType,
    imageData: arrayBuffer,
    mimeType,
    status: 'pending',
    createdAt: new Date().toISOString(),
    error: null,
  });

  // Register Background Sync if supported
  if ('serviceWorker' in navigator && 'SyncManager' in window) {
    const registration = await navigator.serviceWorker.ready;
    registration.sync.register('ddhtlms-offline-upload').catch((err) => {
      console.warn('[offline-queue] Background Sync registration failed:', err.message);
    });
  }
  return id;
}

/**
 * Get the current pending queue count.
 */
export async function getQueueCount() {
  return db.queue.where('status').equals('pending').count();
}

/**
 * Get all queue entries.
 */
export async function getAllQueued() {
  return db.queue.toArray();
}

/**
 * Process all pending queue entries — upload and run HTR for each.
 * Called by Background Sync handler or manually on reconnect.
 */
export async function processQueue() {
  const pending = await db.queue.where('status').equals('pending').toArray();

  for (const entry of pending) {
    try {
      const formData = new FormData();
      // Reconstruct Blob from stored ArrayBuffer
      const blob = new Blob([entry.imageData], { type: entry.mimeType || 'image/jpeg' });
      const ext = (entry.mimeType || 'image/jpeg').split('/')[1] || 'jpg';
      formData.append('document', blob, `capture-${entry.id}.${ext}`);
      formData.append('documentType', entry.documentType);

      const { data } = await api.post('/htr/upload', formData);

      await db.queue.update(entry.id, {
        status: 'done',
        result: data,
        processedAt: new Date().toISOString(),
      });
    } catch (err) {
      await db.queue.update(entry.id, {
        status: 'failed',
        error: err.response?.data?.message || err.message,
      });
    }
  }
}

/**
 * Remove a completed or failed entry from the queue.
 */
export async function removeFromQueue(id) {
  await db.queue.delete(id);
}

/**
 * Clear all completed entries from the queue.
 */
export async function clearDoneEntries() {
  await db.queue.where('status').equals('done').delete();
}

export default db;
