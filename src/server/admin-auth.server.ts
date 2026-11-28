import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env.server";

export const DEFAULT_ADMIN_USER = "Nageebadmin";
const DEFAULT_PASS_SALT = "0b645269f24564f33f29749746c407ba";
const DEFAULT_PASS_HASH =
  "687f86ec0667428d5a1d82ffe17bce211b0971323bf728898cd6d1dd279de821ed4fb98b33daca418530393039662872e5a9e9f8e1a87852a7c4c1e7edcd0319";

const globalSecretRef = globalThis as typeof globalThis & {
  __mnmAdminSessionSecret__?: string;
};

function getSessionSecret(): string {
  const configured = env("ADMIN_SESSION_SECRET");
  if (configured) return configured;
  globalSecretRef.__mnmAdminSessionSecret__ ??= randomBytes(32).toString("hex");
  return globalSecretRef.__mnmAdminSessionSecret__;
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function verifyCredentials(username: string, password: string): boolean {
  const expectedUser = env("ADMIN_USERNAME") || DEFAULT_ADMIN_USER;
  if (!safeEqualText(username.trim(), expectedUser)) return false;

  const envPassword = env("ADMIN_PASSWORD");
  if (envPassword) {
    return safeEqualText(password, envPassword);
  }

  const derived = scryptSync(password, DEFAULT_PASS_SALT, 64);
  const expected = Buffer.from(DEFAULT_PASS_HASH, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

export function issueAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: username, exp: Date.now() + TOKEN_TTL_MS }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token?: string | null): { username: string } | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;

  const expectedSig = createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  if (!safeEqualText(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.sub !== "string" || !parsed.sub) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return { username: parsed.sub };
  } catch {
    return null;
  }
}
