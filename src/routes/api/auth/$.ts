import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { isDatabaseReady } from "@/lib/db";

async function handleAuthRequest(request: Request): Promise<Response> {
  if (!(await isDatabaseReady())) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/get-session")) {
      return Response.json(null, { status: 200 });
    }
    return Response.json(
      { error: "DATABASE_URL is not configured for authentication in production." },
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
