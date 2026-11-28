import { createFileRoute } from "@tanstack/react-router";
import { mergeSeo, readPublishedServer } from "@/server/publish";

async function serveRobots(request: Request): Promise<Response> {
  const published = await readPublishedServer();
  const seo = mergeSeo(published?.seo);
  const url = new URL(request.url);
  const baseOrigin = seo.canonicalUrl.trim().replace(/\/+$/, "") || url.origin;
  const noIndex = seo.robots.startsWith("noindex");

  const lines = noIndex
    ? ["User-agent: *", "Disallow: /"]
    : [
        "User-agent: *",
        "Allow: /",
        "Disallow: /studio",
        "Disallow: /login",
        "Disallow: /api/",
        `Sitemap: ${baseOrigin}/sitemap.xml`,
      ];

  return new Response(lines.join("\n") + "\n", {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: ({ request }) => serveRobots(request),
    },
  },
});
