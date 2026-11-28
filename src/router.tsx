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

export function getRouter() {
  return createRouter({
    routeTree,
    rewrite: previewPathRewrite(),
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: AppNotFoundComponent,
  });
}
