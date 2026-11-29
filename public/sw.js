// Cleanup-only worker. It is unregistered immediately and deletes CacheStorage,
// preventing legacy workers and cached app shells from controlling visitors.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      if (typeof caches !== "undefined") {
        await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
      }
      const registrations = await self.registration.scope;
      void registrations;
      await self.registration.unregister();
    } catch {
      // Cleanup must never fail activation.
    }
  })());
});
