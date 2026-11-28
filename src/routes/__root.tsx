import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { seedBrand, seedSeo, seedWorks } from "@/data/archive";
import { AdminAuthProvider } from "@/lib/admin-auth";
import { AuthProvider } from "@/lib/auth/provider";
import { brandCssStyle, CmsProvider } from "@/lib/cms";
import { I18nProvider } from "@/lib/i18n";
import { loadHeadMeta, type HeadMetaPayload } from "@/server/publish";
import appCss from "../styles.css?url";

function pageLabelForPath(pathname: string, siteName: string): { titlePrefix?: string; descriptionSuffix?: string } {
  if (pathname === "/about") return { titlePrefix: "السيرة الذاتية" };
  if (pathname === "/works" || pathname.startsWith("/works/")) return { titlePrefix: "المؤلفات والكتب" };
  if (pathname === "/articles" || pathname.startsWith("/articles/")) return { titlePrefix: "المقالات والأرشيف" };
  if (pathname === "/gatherings") return { titlePrefix: "المؤتمرات والجوائز" };
  if (pathname === "/consult") return { titlePrefix: "استشارات أسرية وتأهيلية" };
  if (pathname === "/ask") return { titlePrefix: "اسأل الأرشيف" };
  if (pathname === "/studio") return { titlePrefix: `لوحة التحكم — ${siteName}` };
  if (pathname === "/login") return { titlePrefix: `تسجيل الدخول — ${siteName}` };
  return {};
}

function buildFallbackMeta(): HeadMetaPayload {
  return {
    origin: "",
    seo: seedSeo,
    brand: seedBrand,
    ogImageUrl: seedBrand.ogImage,
    faviconUrl: seedBrand.favicon,
    appleTouchIconUrl: seedBrand.appleTouchIcon,
    socialUrls: [],
    featuredWorks: seedWorks.slice(0, 6).map((w) => ({
      titleAr: w.title.ar,
      titleEn: w.title.en,
      year: w.year,
      slug: w.slug,
    })),
  };
}

export const Route = createRootRoute({
  loader: async () => {
    try {
      return await loadHeadMeta();
    } catch {
      return buildFallbackMeta();
    }
  },
  head: ({ loaderData, match, matches }) => {
    const data = loaderData ?? buildFallbackMeta();
    const { seo, brand, origin, ogImageUrl, faviconUrl, appleTouchIconUrl, socialUrls, featuredWorks } = data;
    const leafMatch = matches?.[matches.length - 1];
    const pathname = leafMatch?.pathname || match?.pathname || "/";
    const isAdminRoute = pathname.startsWith("/studio") || pathname.startsWith("/login");
    const siteName = brand.siteName.ar || "موسى نجيب موسى";
    const pageInfo = pageLabelForPath(pathname, siteName);

    const resolvedTitle =
      pathname === "/"
        ? seo.metaTitle.ar || siteName
        : pageInfo.titlePrefix
          ? (seo.titleTemplate.ar || "{page} — {site}")
              .replace("{page}", pageInfo.titlePrefix)
              .replace("{site}", siteName)
          : seo.metaTitle.ar || siteName;

    const description = seo.metaDescription.ar || brand.ogDescription.ar;
    const ogTitle = brand.ogTitle.ar.trim() || resolvedTitle;
    const ogDescription = brand.ogDescription.ar.trim() || description;
    const keywords = [...seo.keywords.ar, ...seo.keywords.en]
      .map((k) => k.trim())
      .filter(Boolean)
      .join(", ");
    const robots = isAdminRoute ? "noindex, nofollow" : seo.robots || "index, follow";
    const themeColor = brand.themeColor?.trim() || brand.colors.primary || "#6E3B2E";
    const canonical = origin ? `${origin}${pathname === "/" ? "/" : pathname}` : "";

    const meta: Array<Record<string, string | undefined>> = [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: resolvedTitle },
      { name: "description", content: description },
      { name: "robots", content: robots },
      { name: "googlebot", content: robots },
      { name: "theme-color", content: themeColor },
      { name: "x-cms-og", content: "1" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_EG" },
      { property: "og:site_name", content: siteName },
      { property: "og:title", content: ogTitle },
      { property: "og:description", content: ogDescription },
      { name: "twitter:card", content: brand.twitterCard || "summary_large_image" },
      { name: "twitter:title", content: ogTitle },
      { name: "twitter:description", content: ogDescription },
    ];

    if (keywords) {
      meta.push({ name: "keywords", content: keywords });
    }
    if (seo.googleSiteVerification?.trim() && !isAdminRoute) {
      meta.push({ name: "google-site-verification", content: seo.googleSiteVerification.trim() });
    }
    if (canonical) {
      meta.push({ property: "og:url", content: canonical });
    }
    if (ogImageUrl) {
      meta.push({ property: "og:image", content: ogImageUrl });
      meta.push({ property: "og:image:width", content: "1200" });
      meta.push({ property: "og:image:height", content: "630" });
      if (brand.ogImageAlt?.ar) {
        meta.push({ property: "og:image:alt", content: brand.ogImageAlt.ar });
      }
      meta.push({ name: "twitter:image", content: ogImageUrl });
    }

    const links: Array<Record<string, string | undefined>> = [
      { rel: "icon", href: faviconUrl || "/assets/aistudio/icon_76793ea4.jpg" },
      { rel: "shortcut icon", type: "image/x-icon", href: "/favicon.ico" },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Fraunces:opsz,wght@9..144,560;9..144,660&display=swap",
      },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: appleTouchIconUrl || faviconUrl || "/assets/aistudio/icon_76793ea4.jpg" },
    ];

    if (canonical && !isAdminRoute) {
      links.push({ rel: "canonical", href: canonical });
    }

    const scripts: Array<{ type: string; children: string }> = [];
    if (seo.schema.enabled && !isAdminRoute) {
      const personId = origin ? `${origin}/#person` : "#person";
      const siteId = origin ? `${origin}/#website` : "#website";
      const schemaGraph = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": siteId,
            name: siteName,
            description,
            inLanguage: ["ar", "en"],
            ...(origin ? { url: origin } : {}),
            ...(keywords ? { keywords } : {}),
            publisher: { "@id": personId },
          },
          {
            "@type": "Person",
            "@id": personId,
            name: seo.schema.personName.ar || siteName,
            alternateName: seo.schema.personName.en || brand.siteName.en,
            jobTitle: seo.schema.jobTitle.ar,
            description,
            knowsAbout: seo.schema.knowsAbout.ar,
            ...(origin ? { url: origin } : {}),
            ...(ogImageUrl ? { image: ogImageUrl } : {}),
            ...(socialUrls.length ? { sameAs: socialUrls } : {}),
            address: {
              "@type": "PostalAddress",
              addressLocality: seo.schema.locality.ar,
              addressCountry: seo.schema.country.ar,
            },
            ...(featuredWorks.length
              ? {
                  subjectOf: featuredWorks.map((w) => ({
                    "@type": "Book",
                    name: w.titleAr,
                    alternateName: w.titleEn,
                    datePublished: String(w.year),
                    ...(origin ? { url: `${origin}/works/${w.slug}` } : {}),
                  })),
                }
              : {}),
          },
        ],
      };
      scripts.push({
        type: "application/ld+json",
        children: JSON.stringify(schemaGraph),
      });
    }

    return { meta, links, scripts };
  },
  component: RootDocument,
});

function RootDocument() {
  const loaderData = Route.useLoaderData();
  const brand = loaderData?.brand ?? seedBrand;
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning style={brandCssStyle(brand)}>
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
  );
}
