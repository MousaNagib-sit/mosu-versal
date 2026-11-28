import { createFileRoute } from "@tanstack/react-router";
import { seedArticles, seedWorks } from "@/data/archive";
import { mergeSeo, readPublishedServer } from "@/server/publish";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

async function serveSitemap(request: Request): Promise<Response> {
  const published = await readPublishedServer();
  const seo = mergeSeo(published?.seo);
  const url = new URL(request.url);
  const baseOrigin = seo.canonicalUrl.trim().replace(/\/+$/, "") || url.origin;

  const works = published?.works?.length ? published.works : seedWorks;
  const articles = published?.articles?.length ? published.articles : seedArticles;

  const staticPaths = [
    { path: "/", priority: "1.0", changefreq: "weekly" },
    { path: "/about", priority: "0.9", changefreq: "monthly" },
    { path: "/works", priority: "0.9", changefreq: "weekly" },
    { path: "/articles", priority: "0.8", changefreq: "weekly" },
    { path: "/gatherings", priority: "0.8", changefreq: "monthly" },
    { path: "/consult", priority: "0.9", changefreq: "weekly" },
    { path: "/ask", priority: "0.7", changefreq: "monthly" },
  ];

  const entries = [
    ...staticPaths.map((p) => ({
      loc: `${baseOrigin}${p.path}`,
      priority: p.priority,
      changefreq: p.changefreq,
    })),
    ...works.map((w) => ({
      loc: `${baseOrigin}/works/${encodeURIComponent(w.slug)}`,
      priority: w.featured ? "0.85" : "0.7",
      changefreq: "monthly",
    })),
    ...articles.map((a) => ({
      loc: `${baseOrigin}/articles/${encodeURIComponent(a.slug)}`,
      priority: "0.7",
      changefreq: "monthly",
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;

  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: ({ request }) => serveSitemap(request),
    },
  },
});
