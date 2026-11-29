import { createRouter, Link } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { previewPathRewrite } from "@/lib/preview-path-prefix";
import { routeTree } from "./routeTree.gen";

function AppNotFoundComponent() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-ink">
      <p className="text-sm font-semibold tracking-wide text-umber">404</p>
      <h1 className="text-2xl font-bold">الصفحة غير موجودة</h1>
      <p className="max-w-md text-sm text-muted">
        الرابط الذي تحاول الوصول إليه غير متاح أو تم نقله.
      </p>
      <Link
        to="/"
        className="mt-2 inline-flex items-center rounded-md bg-umber px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
      >
        العودة إلى الرئيسية
      </Link>
    </main>
  );
}

function reloadOnceWithGuard(key: string) {
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem(key) || 0);
    if (last && now - last < 15000) return;
    sessionStorage.setItem(key, String(now));
    window.location.reload();
  } catch {
    // Fall back gracefully if sessionStorage is unavailable.
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    reloadOnceWithGuard("app:chunk-reload-at");
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      window.location.reload();
    }
  });

  void (async () => {
    let clearedStaleSwOrCache = false;
    try {
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        if (registrations.length > 0) {
          const results = await Promise.all(registrations.map((reg) => reg.unregister()));
          if (results.some(Boolean)) clearedStaleSwOrCache = true;
        }
      }
      if ("caches" in window) {
        const cacheKeys = await window.caches.keys();
        if (cacheKeys.length > 0) {
          await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
          clearedStaleSwOrCache = true;
        }
      }
    } catch {
      // Ignore browser permission/private-mode restrictions on SW or CacheStorage
    }
    if (clearedStaleSwOrCache) {
      reloadOnceWithGuard("app:sw-cleanup-reload-at");
    }
  })();
}

export function getRouter() {
  return createRouter({
    routeTree,
    rewrite: previewPathRewrite(),
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: AppNotFoundComponent,
  });
}
