import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { AdminAuthProvider } from "@/lib/admin-auth";
import { CmsProvider } from "@/lib/cms";
import { I18nProvider } from "@/lib/i18n";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "موسى نجيب موسى" },
      { name: "description", content: "أرشيف الدكتور موسى نجيب موسى: السيرة، المؤلفات، المقالات، والمؤتمرات." },
      { name: "theme-color", content: "#6E3B2E" },
    ],
    links: [
      { rel: "icon", type: "image/jpeg", href: "/assets/aistudio/icon_76793ea4.jpg" },
      { rel: "shortcut icon", type: "image/x-icon", href: "/favicon.ico" },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Fraunces:opsz,wght@9..144,560;9..144,660&display=swap",
      },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/assets/aistudio/icon_76793ea4.jpg" },
    ],
  }),
  component: () => (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <AdminAuthProvider>
            <I18nProvider>
              <CmsProvider>
                <Outlet />
              </CmsProvider>
            </I18nProvider>
          </AdminAuthProvider>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
