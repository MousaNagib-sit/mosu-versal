import { createFileRoute } from "@tanstack/react-router";
import { normalizeShareImagePath } from "@/data/archive";
import { mergeBrand, readPublishedServer } from "@/server/publish";

function parseDataUrl(value: string): { mime: string; body: ArrayBuffer } | null {
  const match = value.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!match) return null;
  const mime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  const body = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return { mime, body };
}

async function serveOgImage(request: Request): Promise<Response> {
  const published = await readPublishedServer();
  const brand = mergeBrand(published?.brand);
  const src = normalizeShareImagePath(brand.ogImage);

  const parsed = parseDataUrl(src);
  if (parsed) {
    return new Response(parsed.body, {
      status: 200,
      headers: {
        "content-type": parsed.mime,
        "cache-control": "public, max-age=300",
      },
    });
  }

  const target = /^https?:\/\//i.test(src)
    ? src
    : new URL(src.startsWith("/") ? src : `/${src}`, request.url).toString();

  return Response.redirect(target, 302);
}

export const Route = createFileRoute("/api/og-image")({
  server: {
    handlers: {
      GET: ({ request }) => serveOgImage(request),
    },
  },
});
