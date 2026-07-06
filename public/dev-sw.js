// Kill-switch for the stale VitePWA dev service worker.
// The browser registered the old workbox SW at /dev-sw.js?dev-sw.
// When it checks for an update (on every page load) it fetches this file.
// skipWaiting() makes it activate immediately; activate unregisters it and
// reloads all tabs so the real Vite index.html is served with no SW in the way.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', async () => {
  const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  await self.registration.unregister();
  allClients.forEach((client) => client.navigate(client.url));
});
