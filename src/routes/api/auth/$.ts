import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { env } from "@/lib/env.server";

async function handleAuthRequest(request: Request): Promise<Response> {
  const isWorkers =
    typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
  if (isWorkers && !env("DATABASE_URL")) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/get-session")) {
      return Response.json(null, { status: 200 });
    }
    return Response.json(
      { error: "Database is not configured for authentication in Cloudflare Workers." },
      { status: 503 },
    );
  }
  return auth.handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => handleAuthRequest(request),
      POST: ({ request }) => handleAuthRequest(request),
    },
  },
});
