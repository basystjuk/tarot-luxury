/**
 * Ellen Soul — retired service worker (2026-12-05).
 *
 * Browser notifications were removed on the owner's word: «сповіщення в
 * браузері не потрібні, їх можна повністю прибрати і з коду також».
 * Nothing on the site registers a service worker any more. A browser that
 * installed the old /sw.js for notifications keeps checking this address for
 * updates; this version takes over, drops the browser's push subscription and
 * unregisters itself, so nothing of it stays behind.
 *
 * Keep the file: a browser lets go of the old worker only when it finds this
 * version (a missing file leaves the old one in place).
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const subscription = await self.registration.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe();
    } catch {
      // No push support or nothing to drop.
    }
    await self.registration.unregister();
  })());
});
