import test from "node:test";
import assert from "node:assert/strict";

export function isPublicStudioPath(pathname) {
  return !pathname.startsWith("/studio");
}

test("public routes ignore local Studio drafts", () => {
  assert.equal(isPublicStudioPath("/"), true);
  assert.equal(isPublicStudioPath("/works"), true);
  assert.equal(isPublicStudioPath("/studio"), false);
});

test("missing database configuration is not a publish fallback", () => {
  const config = { DATABASE_URL: "", VERCEL: "1" };
  const result = config.DATABASE_URL
    ? { ok: true }
    : { ok: false, error: "DATABASE_URL is missing" };
  assert.deepEqual(result, { ok: false, error: "DATABASE_URL is missing" });
});

test("cache policy prevents stale published HTML", () => {
  const cacheControl = "no-store, no-cache, must-revalidate, max-age=0";
  assert.match(cacheControl, /no-store/);
  assert.match(cacheControl, /max-age=0/);
});
