import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_ADMIN_USER = "Nageebadmin";
const DEFAULT_PASS_SALT = "0b645269f24564f33f29749746c407ba";
const DEFAULT_PASS_HASH =
  "687f86ec0667428d5a1d82ffe17bce211b0971323bf728898cd6d1dd279de821ed4fb98b33daca418530393039662872e5a9e9f8e1a87852a7c4c1e7edcd0319";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;
const DEFAULT_ICON_PATH = "/public/assets/aistudio/icon_76793ea4.jpg";
const DEFAULT_SHARE_IMAGE = "/public/dr-mousa-share-card.jpg";
const DEFAULT_PRODUCTION_ORIGIN = "https://mosu-nagib.vercel.app";

const globalSecretRef = globalThis;
function getSessionSecret() {
  const configured = String(process.env.ADMIN_SESSION_SECRET || "").trim();
  if (configured) return configured;
  const blobToken = String(process.env.BLOB_READ_WRITE_TOKEN || "").trim();
  if (blobToken) {
    // Stable across serverless instances: derive the session secret from the
    // durable store's token (server-only, already provisioned), so an admin
    // token issued by one instance verifies on every other instance. Without
    // this, each instance generated its own random secret and saves were
    // intermittently rejected with 401, logging the admin out mid-publish.
    return createHmac("sha256", blobToken).update("mosu-nagib:admin-session:v1").digest("hex");
  }
  if (!globalSecretRef.__mnmAdminSessionSecret__) {
    globalSecretRef.__mnmAdminSessionSecret__ = randomBytes(32).toString("hex");
  }
  return globalSecretRef.__mnmAdminSessionSecret__;
}

function safeEqualText(a, b) {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function verifyCredentials(username, password) {
  const expectedUser = String(process.env.ADMIN_USERNAME || "").trim() || DEFAULT_ADMIN_USER;
  if (!safeEqualText(String(username || "").trim(), expectedUser)) return false;

  const envPassword = String(process.env.ADMIN_PASSWORD || "");
  if (envPassword) {
    return safeEqualText(String(password || ""), envPassword);
  }

  const derived = scryptSync(String(password || ""), DEFAULT_PASS_SALT, 64);
  const expected = Buffer.from(DEFAULT_PASS_HASH, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

function issueAdminToken(username) {
  const payload = Buffer.from(
    JSON.stringify({ sub: username, exp: Date.now() + TOKEN_TTL_MS }),
    "utf8"
  ).toString("base64url");
  const sig = createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;

  const expectedSig = createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  if (!safeEqualText(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof parsed.sub !== "string" || !parsed.sub) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return { username: parsed.sub };
  } catch {
    return null;
  }
}

function extractBearerToken(req) {
  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ")) return null;
  return authHeader.slice(7).trim();
}

function requireAdmin(req, res, next) {
  const token = extractBearerToken(req);
  const admin = verifyAdminToken(token);
  if (!admin) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }
  req.admin = admin;
  return next();
}

// ---- Persistence Layer ----
// Durable mode: Vercel Blob (private store) holds the single shared state
// file, so a publish survives cold starts, new serverless instances and
// redeploys. Without BLOB_READ_WRITE_TOKEN (local development) it falls back
// to the previous file behaviour (storage/site-state.json, then /tmp).
const PRIMARY_STATE_FILE = path.join(__dirname, "storage", "site-state.json");
const FALLBACK_STATE_FILE = "/tmp/mosu-site-state.json";
const SEED_STATE_FILE = path.join(__dirname, "state-seed.json");
const BLOB_STATE_PATH = "state/site-state.json";

function blobEnabled() {
  return Boolean(String(process.env.BLOB_READ_WRITE_TOKEN || "").trim());
}

function normalizeState(parsed) {
  const p = parsed && typeof parsed === "object" ? parsed : {};
  return {
    siteOverride: p.siteOverride && typeof p.siteOverride === "object" ? p.siteOverride : null,
    consultations: Array.isArray(p.consultations) ? p.consultations : [],
    media: p.media && typeof p.media === "object" && !Array.isArray(p.media) ? p.media : {},
    updatedAt: p.updatedAt || null,
    updatedBy: p.updatedBy || null,
  };
}

function readStateFile() {
  for (const file of [PRIMARY_STATE_FILE, FALLBACK_STATE_FILE]) {
    try {
      if (fs.existsSync(file)) {
        return normalizeState(JSON.parse(fs.readFileSync(file, "utf8")));
      }
    } catch {
      // try next path
    }
  }
  return normalizeState(null);
}

function writeStateFile(nextState) {
  const serialized = JSON.stringify(nextState, null, 2);
  for (const file of [PRIMARY_STATE_FILE, FALLBACK_STATE_FILE]) {
    try {
      const dir = path.dirname(file);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, serialized, "utf8");
      fs.renameSync(tmp, file);
      return true;
    } catch {
      // fallback to /tmp if workspace directory is read-only
    }
  }
  return false;
}

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

let blobSdkPromise = null;
function loadBlobSdk() {
  if (!blobEnabled()) return Promise.resolve(null);
  if (!blobSdkPromise) {
    blobSdkPromise = import("@vercel/blob")
      .then((m) => (m && typeof m.put === "function" && typeof m.get === "function" ? m : null))
      .catch(() => null);
  }
  return blobSdkPromise;
}

async function getBlobBuffer(pathname) {
  if (!blobEnabled()) return null;
  const sdk = await loadBlobSdk();
  if (!sdk) return null;
  try {
    const result = await sdk.get(pathname, { access: "private" });
    if (!result || !result.stream) return null;
    return await streamToBuffer(result.stream);
  } catch {
    return null;
  }
}

async function putBlobBuffer(pathname, buffer, contentType, cacheControlMaxAge) {
  if (!blobEnabled()) return false;
  const sdk = await loadBlobSdk();
  if (!sdk) return false;
  try {
    await sdk.put(pathname, buffer, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: contentType || "application/octet-stream",
      cacheControlMaxAge: typeof cacheControlMaxAge === "number" ? cacheControlMaxAge : 0,
    });
    return true;
  } catch {
    return false;
  }
}

let stateCache = null;
let stateLoadPromise = null;

async function loadStateFromSources() {
  if (blobEnabled()) {
    const buf = await getBlobBuffer(BLOB_STATE_PATH);
    if (buf) {
      try {
        return normalizeState(JSON.parse(buf.toString("utf8")));
      } catch {
        // fall through to seed / file
      }
    }
    // First run on durable storage: seed from the state captured from the
    // previous deployment (state-seed.json) and persist it to Blob.
    try {
      if (fs.existsSync(SEED_STATE_FILE)) {
        const seeded = normalizeState(JSON.parse(fs.readFileSync(SEED_STATE_FILE, "utf8")));
        if (seeded.siteOverride) {
          await putBlobBuffer(
            BLOB_STATE_PATH,
            Buffer.from(JSON.stringify(seeded, null, 2), "utf8"),
            "application/json",
            0
          );
          return seeded;
        }
      }
    } catch {
      // fall through
    }
  }
  return readStateFile();
}

function ensureStateLoaded() {
  if (stateCache) return Promise.resolve(stateCache);
  if (!stateLoadPromise) {
    stateLoadPromise = loadStateFromSources()
      .then((loaded) => {
        stateCache = loaded;
        return loaded;
      })
      .catch(() => {
        stateCache = readStateFile();
        return stateCache;
      });
  }
  return stateLoadPromise;
}

function readState() {
  return stateCache || readStateFile();
}

async function writeState(nextState) {
  stateCache = nextState;
  const fileOk = writeStateFile(nextState);
  if (blobEnabled()) {
    const blobOk = await putBlobBuffer(
      BLOB_STATE_PATH,
      Buffer.from(JSON.stringify(nextState, null, 2), "utf8"),
      "application/json",
      0
    );
    return blobOk || fileOk;
  }
  return fileOk;
}

// ---- Uploads Layer (storage/uploads with /tmp fallback) ----
const PRIMARY_UPLOADS_DIR = path.join(__dirname, "storage", "uploads");
const FALLBACK_UPLOADS_DIR = "/tmp/mosu-uploads";

function writeUploadAtomic(kind, safeFilename, buffer) {
  const safeKind = kind === "pdfs" ? "pdfs" : "images";
  for (const base of [PRIMARY_UPLOADS_DIR, FALLBACK_UPLOADS_DIR]) {
    try {
      const baseDir = path.resolve(base, safeKind);
      fs.mkdirSync(baseDir, { recursive: true });
      const target = path.resolve(baseDir, safeFilename);
      if (!target.startsWith(baseDir + path.sep)) return false;
      const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, buffer);
      fs.renameSync(tmp, target);
      return true;
    } catch {
      // fallback if read-only
    }
  }
  return false;
}

function findUploadedFile(kind, safeFilename) {
  const safeKind = kind === "pdfs" ? "pdfs" : "images";
  if (!/^[a-zA-Z0-9._-]+$/.test(safeFilename)) return null;
  for (const base of [PRIMARY_UPLOADS_DIR, FALLBACK_UPLOADS_DIR]) {
    const baseDir = path.resolve(base, safeKind);
    const resolved = path.resolve(baseDir, safeFilename);
    if (!resolved.startsWith(baseDir + path.sep)) continue;
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return resolved;
    }
  }
  return null;
}

// ---- Helpers for SEO / OG HTML Injection ----
function escapeHtmlAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safeJsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function isLocalOrInternalHost(host) {
  const clean = String(host || "").split(",")[0].trim().split(":")[0].toLowerCase();
  if (!clean || !clean.includes(".")) return true;
  return (
    clean === "localhost" ||
    clean === "127.0.0.1" ||
    clean === "0.0.0.0" ||
    clean.startsWith("127.") ||
    clean.startsWith("10.") ||
    clean.startsWith("192.168.")
  );
}

function resolveOrigin(req, canonicalUrl) {
  const custom = String(canonicalUrl || "").trim().replace(/\/+$/, "");
  if (custom && /^https?:\/\//i.test(custom)) {
    return custom.replace(/^http:\/\//i, "https://");
  }
  const reqHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  const reqProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
    .split(",")[0]
    .trim();
  if (reqHost && !isLocalOrInternalHost(reqHost)) {
    const proto = reqProto === "http" && reqHost.includes(":") ? "http" : "https";
    return `${proto}://${reqHost}`;
  }
  const prodHost = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.APP_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (prodHost) {
    return /^https?:\/\//i.test(prodHost) ? prodHost : `https://${prodHost}`;
  }
  return DEFAULT_PRODUCTION_ORIGIN;
}

function isSafeImageSrc(val) {
  const s = String(val || "").trim();
  if (!s) return false;
  if (s.startsWith("/")) return true;
  if (/^(uploads|public|assets)\//i.test(s)) return true;
  if (/^https?:\/\//i.test(s)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml);base64,/i.test(s)) return true;
  return false;
}

function decodeDataUrl(dataUrl) {
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!match) return null;
  return {
    mime: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

function toAbsoluteMediaUrl(src, origin, fallbackEndpoint) {
  const s = String(src || "").trim();
  if (!s) return `${origin}${DEFAULT_SHARE_IMAGE}`;
  if (s.startsWith("data:")) return `${origin}${fallbackEndpoint}`;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("/")) return `${origin}${s}`;
  return `${origin}/${s}`;
}

function buildHeadInjection(req, siteOverride) {
  const brand = siteOverride?.brand || {};
  const seo = siteOverride?.seo || {};
  const origin = resolveOrigin(req, seo.canonicalUrl);

  const title =
    seo?.metaTitle?.ar ||
    brand?.ogTitle?.ar ||
    "الدكتور موسى نجيب موسى | قاص وروائي وباحث في الخدمة الاجتماعية";
  const description =
    seo?.metaDescription?.ar ||
    brand?.ogDescription?.ar ||
    "الموقع والأرشيف الرسمي للدكتور موسى نجيب موسى: السيرة الذاتية، المؤلفات والكتب، المقالات، المؤتمرات، وحجز الاستشارات الأسرية والتأهيلية.";

  const keywordsAr = Array.isArray(seo?.keywords?.ar) ? seo.keywords.ar.join(", ") : "";
  const robots = seo?.robots || "index, follow";
  const canonical = seo?.canonicalUrl ? String(seo.canonicalUrl).trim() : origin;
  const googleVerify = seo?.googleSiteVerification ? String(seo.googleSiteVerification).trim() : "";

  const ogTitle = brand?.ogTitle?.ar || title;
  const ogDesc = brand?.ogDescription?.ar || description;
  const ogImgRaw = isSafeImageSrc(brand?.ogImage) ? brand.ogImage : DEFAULT_SHARE_IMAGE;
  const ogImageUrl = toAbsoluteMediaUrl(ogImgRaw, origin, "/api/og-image");
  const ogAlt = brand?.ogImageAlt?.ar || "الموقع الرسمي للدكتور موسى نجيب موسى";
  const siteName = brand?.siteName?.ar || "موسى نجيب موسى";
  const twitterCard = brand?.twitterCard === "summary" ? "summary" : "summary_large_image";
  const fbAppId = brand?.fbAppId ? String(brand.fbAppId).trim() : "";

  const faviconRaw = isSafeImageSrc(brand?.favicon) ? brand.favicon : DEFAULT_ICON_PATH;
  const faviconUrl = faviconRaw.startsWith("data:") ? "/api/site-icon" : faviconRaw;
  const appleRaw = isSafeImageSrc(brand?.appleTouchIcon) ? brand.appleTouchIcon : faviconRaw;
  const appleUrl = appleRaw.startsWith("data:") ? "/api/site-icon?kind=apple" : appleRaw;

  const schemaEnabled = seo?.schema?.enabled !== false;
  const schemaObj = schemaEnabled
    ? {
        "@context": "https://schema.org",
        "@type": "Person",
        name: seo?.schema?.personName?.ar || "الدكتور موسى نجيب موسى",
        alternateName: seo?.schema?.personName?.en || "Dr. Moussa Naguib Moussa",
        jobTitle:
          seo?.schema?.jobTitle?.ar ||
          "قاص وروائي وباحث في الخدمة الاجتماعية ومستشار أسري وتأهيلي",
        url: origin,
        image: ogImageUrl,
        homeLocation: {
          "@type": "Place",
          name: `${seo?.schema?.locality?.ar || "مطاي، المنيا"}، ${seo?.schema?.country?.ar || "مصر"}`,
        },
        knowsAbout: Array.isArray(seo?.schema?.knowsAbout?.ar)
          ? seo.schema.knowsAbout.ar
          : ["القصة القصيرة", "الرواية العربية", "أدب الطفل", "الخدمة الاجتماعية", "الاستشارات الأسرية"],
      }
    : null;

  const tags = [
    `<title>${escapeHtmlAttr(title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(description)}">`,
    keywordsAr ? `<meta name="keywords" content="${escapeHtmlAttr(keywordsAr)}">` : "",
    `<meta name="robots" content="${escapeHtmlAttr(robots)}">`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonical)}">`,
    googleVerify ? `<meta name="google-site-verification" content="${escapeHtmlAttr(googleVerify)}">` : "",
    `<link rel="icon" type="image/jpeg" href="${escapeHtmlAttr(faviconUrl)}">`,
    `<link rel="shortcut icon" href="${escapeHtmlAttr(faviconUrl)}">`,
    `<link rel="apple-touch-icon" href="${escapeHtmlAttr(appleUrl)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(siteName)}">`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonical)}">`,
    `<meta property="og:title" content="${escapeHtmlAttr(ogTitle)}">`,
    `<meta property="og:description" content="${escapeHtmlAttr(ogDesc)}">`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}">`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(ogAlt)}">`,
    fbAppId ? `<meta property="fb:app_id" content="${escapeHtmlAttr(fbAppId)}">` : "",
    `<meta name="twitter:card" content="${escapeHtmlAttr(twitterCard)}">`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(ogTitle)}">`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(ogDesc)}">`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}">`,
    schemaObj ? `<script type="application/ld+json">${safeJsonForHtml(schemaObj)}</script>` : "",
    `<script>window.__SITE_OVERRIDE__=${safeJsonForHtml(siteOverride || null)};</script>`,
  ]
    .filter(Boolean)
    .join("\n");

  return tags;
}

// ---- Express App ----
const app = express();
app.set("trust proxy", true);
const jsonDefault = express.json({ limit: "12mb" });
app.use((req, res, next) => {
  if (req.path.startsWith("/api/upload/")) return next();
  return jsonDefault(req, res, next);
});

// Static assets under /public and /assets
app.use("/public", express.static(path.join(__dirname, "public")));
app.use("/assets", express.static(path.join(__dirname, "public", "assets")));
app.use(express.static(path.join(__dirname, "public")));

// Hydrate the shared site state (durable Blob when configured) before any route reads it.
app.use(async (_req, _res, next) => {
  try {
    await ensureStateLoaded();
  } catch {
    // state falls back to file defaults inside readState()
  }
  next();
});

// ---- Auth API ----
app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
    return res.status(400).json({ ok: false, error: "missing_credentials" });
  }
  if (!verifyCredentials(username, password)) {
    return res.status(401).json({ ok: false, error: "invalid_credentials" });
  }
  const cleanUser = username.trim();
  const token = issueAdminToken(cleanUser);
  return res.json({ ok: true, token, username: cleanUser });
});

app.get("/api/auth/me", (req, res) => {
  const token = extractBearerToken(req);
  const admin = verifyAdminToken(token);
  if (!admin) {
    return res.status(401).json({ ok: false, authenticated: false });
  }
  return res.json({ ok: true, authenticated: true, username: admin.username });
});

// ---- Site CMS API ----
app.get("/api/site", (_req, res) => {
  const state = readState();
  res.json({
    ok: true,
    override: state.siteOverride,
    updatedAt: state.updatedAt,
    updatedBy: state.updatedBy,
    storage: blobEnabled() ? "blob" : "file",
    durable: blobEnabled(),
  });
});

async function handleSaveSite(req, res) {
  const payload = req.body?.data;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return res.status(400).json({ ok: false, error: "invalid_payload" });
  }
  const size = JSON.stringify(payload).length;
  if (size > 10_000_000) {
    return res.status(413).json({ ok: false, error: "payload_too_large" });
  }
  const state = readState();
  const nextState = {
    ...state,
    siteOverride: payload,
    updatedAt: new Date().toISOString(),
    updatedBy: req.admin.username,
  };
  if (!(await writeState(nextState))) {
    return res.status(500).json({ ok: false, error: "storage_write_failed" });
  }
  return res.json({ ok: true, updatedAt: nextState.updatedAt, updatedBy: nextState.updatedBy });
}

app.put("/api/site", requireAdmin, handleSaveSite);
app.post("/api/site", requireAdmin, handleSaveSite);

app.delete("/api/site", requireAdmin, async (_req, res) => {
  const state = readState();
  const nextState = {
    ...state,
    siteOverride: null,
    updatedAt: new Date().toISOString(),
    updatedBy: null,
  };
  await writeState(nextState);
  res.json({ ok: true });
});

// ---- Admin Media & PDF Upload API ----
const ALLOWED_IMAGE_MIMES = new Map([
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/avif", "avif"],
]);

app.post("/api/upload/image", express.json({ limit: "14mb" }), requireAdmin, async (req, res) => {
  const dataUrl = String(req.body?.dataUrl || "");
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return res.status(400).json({ ok: false, error: "invalid_image_data" });
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIMES.get(mime);
  if (!ext) {
    return res.status(400).json({ ok: false, error: "unsupported_image_type" });
  }
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > 8 * 1024 * 1024) {
    return res.status(413).json({ ok: false, error: "image_too_large" });
  }
  const safeName = `img-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const diskSaved = writeUploadAtomic("images", safeName, buffer);
  const blobSaved = await putBlobBuffer(`uploads/images/${safeName}`, buffer, mime, 31536000);

  // Also persist compressed media fallback in state so images survive container restarts & serverless invocations
  let stateSaved = false;
  if (buffer.length <= 2 * 1024 * 1024) {
    const state = readState();
    const media = { ...(state.media || {}), [safeName]: `data:${mime};base64,${match[2]}` };
    const keys = Object.keys(media);
    if (keys.length > 60) {
      for (const oldKey of keys.slice(0, keys.length - 60)) {
        delete media[oldKey];
      }
    }
    stateSaved = await writeState({ ...state, media });
  }

  if (!diskSaved && !blobSaved && !stateSaved) {
    return res.status(500).json({ ok: false, error: "upload_write_failed" });
  }
  return res.json({
    ok: true,
    url: `/uploads/images/${safeName}`,
    sizeKb: Math.max(1, Math.round(buffer.length / 1024)),
  });
});

app.post("/api/upload/pdf", express.json({ limit: "26mb" }), requireAdmin, async (req, res) => {
  const dataUrl = String(req.body?.dataUrl || "");
  const rawName = String(req.body?.filename || "book.pdf").trim();
  const match = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return res.status(400).json({ ok: false, error: "invalid_pdf_data" });
  }
  const buffer = Buffer.from(match[1], "base64");
  if (!buffer.length || buffer.length > 18 * 1024 * 1024) {
    return res.status(413).json({ ok: false, error: "pdf_too_large" });
  }
  // Verify %PDF- magic header
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return res.status(400).json({ ok: false, error: "invalid_pdf_signature" });
  }
  const slugBase = rawName
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "book";
  const safeName = `${slugBase}-${Date.now()}-${randomUUID().slice(0, 6)}.pdf`;
  const pdfDiskSaved = writeUploadAtomic("pdfs", safeName, buffer);
  const pdfBlobSaved = await putBlobBuffer(`uploads/pdfs/${safeName}`, buffer, "application/pdf", 31536000);
  if (!pdfDiskSaved && !pdfBlobSaved) {
    return res.status(500).json({ ok: false, error: "upload_write_failed" });
  }
  return res.json({
    ok: true,
    url: `/uploads/pdfs/${safeName}?download=1`,
    viewUrl: `/uploads/pdfs/${safeName}`,
    filename: rawName.slice(0, 120),
    sizeKb: Math.max(1, Math.round(buffer.length / 1024)),
  });
});

const SERVE_MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
};

app.get("/uploads/:kind/:file", async (req, res) => {
  const { kind, file } = req.params;
  if (kind !== "images" && kind !== "pdfs") {
    return res.status(404).end();
  }
  const resolved = findUploadedFile(kind, file);
  if (resolved) {
    const ext = path.extname(resolved).toLowerCase();
    const mime = SERVE_MIME_BY_EXT[ext] || "application/octet-stream";
    res.setHeader("Content-Type", mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (kind === "pdfs") {
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Disposition", `${disposition}; filename="${file}"`);
    }
    return res.sendFile(resolved);
  }
  const blobBuf = await getBlobBuffer(`uploads/${kind}/${file}`);
  if (blobBuf) {
    const ext = path.extname(file).toLowerCase();
    const mime = SERVE_MIME_BY_EXT[ext] || "application/octet-stream";
    res.setHeader("Content-Type", mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (kind === "pdfs") {
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Disposition", `${disposition}; filename="${file}"`);
    }
    return res.send(blobBuf);
  }
  if (kind === "images" && /^[a-zA-Z0-9._-]+$/.test(file)) {
    const state = readState();
    const decoded = decodeDataUrl(state.media?.[file]);
    if (decoded) {
      res.setHeader("Content-Type", decoded.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.send(decoded.buffer);
    }
  }
  return res.status(404).end();
});

// ---- Multi-Engine Site Translation API ----
async function translateWithGemini(texts, from, to) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  const fromName = from === "ar" ? "Arabic" : "English";
  const toName = to === "en" ? "English" : "Arabic";
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents:
      `Translate each item in the following JSON array from ${fromName} to ${toName}. ` +
      `Use a refined literary and academic tone appropriate for an author's literary archive and family consultation center. ` +
      `Preserve placeholders like {title}, numbers, and proper names accurately. ` +
      `Return ONLY a JSON array of strings of the exact same length and order:\n` +
      JSON.stringify(texts),
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
  });
  const raw = String(response.text || "").trim();
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed) && parsed.length === texts.length) {
    return parsed.map((v, idx) => (typeof v === "string" && v.trim() ? v.trim() : texts[idx]));
  }
  return null;
}

async function translateSingleHttp(text, from, to) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(gUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0].map((seg) => (Array.isArray(seg) && seg[0] ? String(seg[0]) : "")).join("").trim();
        if (joined) return { text: joined, engine: "google-translate" };
      }
    }
  } catch {
    // fall through to MyMemory
  } finally {
    clearTimeout(timer);
  }

  const mmController = new AbortController();
  const mmTimer = setTimeout(() => mmController.abort(), 8000);
  try {
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${from}|${to}`;
    const res = await fetch(mmUrl, { signal: mmController.signal });
    if (res.ok) {
      const data = await res.json();
      const out = String(data?.responseData?.translatedText || "").trim();
      if (out && !/^MYMEMORY WARNING/i.test(out)) {
        return { text: out, engine: "mymemory" };
      }
    }
  } catch {
    // keep source text
  } finally {
    clearTimeout(mmTimer);
  }
  return { text, engine: "fallback" };
}

async function translateBatchHttp(texts, from, to) {
  const results = new Array(texts.length);
  let usedEngine = "google-translate";
  const concurrency = 5;
  let cursor = 0;
  async function worker() {
    while (cursor < texts.length) {
      const idx = cursor++;
      const res = await translateSingleHttp(texts[idx], from, to);
      results[idx] = res.text;
      if (res.engine === "mymemory" && usedEngine === "google-translate") {
        usedEngine = "mymemory";
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, texts.length) }, () => worker()));
  return { translations: results, engine: usedEngine };
}

app.post("/api/translate", requireAdmin, async (req, res) => {
  const rawTexts = req.body?.texts;
  const from = req.body?.from === "en" ? "en" : "ar";
  const to = from === "ar" ? "en" : "ar";
  if (!Array.isArray(rawTexts) || rawTexts.length === 0 || rawTexts.length > 60) {
    return res.status(400).json({ ok: false, error: "invalid_texts_batch" });
  }

  const cleanTexts = rawTexts.map((v) => String(v ?? "").slice(0, 4000));
  const nonEmptyIndices = [];
  const nonEmptyTexts = [];
  cleanTexts.forEach((txt, i) => {
    if (txt.trim()) {
      nonEmptyIndices.push(i);
      nonEmptyTexts.push(txt);
    }
  });

  if (!nonEmptyTexts.length) {
    return res.json({ ok: true, translations: cleanTexts, engine: "none" });
  }

  let translatedNonEmpty = null;
  let engine = "google-translate";

  try {
    translatedNonEmpty = await translateWithGemini(nonEmptyTexts, from, to);
    if (translatedNonEmpty) engine = "gemini";
  } catch {
    translatedNonEmpty = null;
  }

  if (!translatedNonEmpty) {
    const httpRes = await translateBatchHttp(nonEmptyTexts, from, to);
    translatedNonEmpty = httpRes.translations;
    engine = httpRes.engine;
  }

  const finalOut = [...cleanTexts];
  nonEmptyIndices.forEach((origIdx, pos) => {
    finalOut[origIdx] = translatedNonEmpty[pos] || cleanTexts[origIdx];
  });

  return res.json({ ok: true, translations: finalOut, engine });
});

// ---- Consultations API ----
const ALLOWED_APPS = new Set(["WhatsApp", "Imo", "Botim", "Phone"]);

async function trySendResendEmail(to, booking) {
  const apiKey = String(process.env.RESEND_API_KEY || "").trim();
  const from = String(process.env.RESEND_FROM_EMAIL || "").trim() || "Consultations <onboarding@resend.dev>";
  if (!apiKey || !to) return false;

  const feeLine = booking.first_fee != null ? `${booking.first_fee} ${booking.currency || "EGP"}` : "يُحدد عند التواصل";
  const textBody = [
    `طلب حجز استشارة جديد (${booking.id})`,
    `الاسم: ${booking.name || "—"}`,
    `نوع الاستشارة: ${booking.service_title || "استشارة عامة"}`,
    `قيمة الاستشارة الأولى: ${feeLine}`,
    `الموعد المفضل للتواصل: ${booking.preferred_date || "—"} — ${booking.preferred_time || "—"}`,
    `البريد الإلكتروني: ${booking.email || "—"}`,
    `رقم الهاتف: ${booking.phone || "—"}`,
    `رقم واتساب: ${booking.whatsapp}`,
    `تطبيق المراسلة المفضل: ${booking.preferred_app}`,
    `الملاحظات:\n${booking.notes || "—"}`,
  ].join("\n");

  const payload = {
    from,
    to: [to],
    subject: `حجز استشارة: ${booking.service_title || "استشارة"} — ${booking.name || booking.whatsapp}`,
    text: textBody,
  };
  if (booking.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(booking.email)) {
    payload.reply_to = booking.email;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}

app.post("/api/consultations", async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim();
  const email = String(b.email || "").trim();
  const phone = String(b.phone || "").trim();
  const whatsapp = String(b.whatsapp || "").trim();
  const preferredApp = ALLOWED_APPS.has(b.preferredApp) ? b.preferredApp : "WhatsApp";
  const serviceSlug = String(b.serviceSlug || "").trim() || "general";
  const serviceTitle = String(b.serviceTitle || "").trim() || "استشارة عامة";
  const preferredDate = String(b.preferredDate || "").trim();
  const preferredTime = String(b.preferredTime || "").trim();
  const notes = String(b.notes || "").trim().slice(0, 2500);

  if (whatsapp.replace(/\D/g, "").length < 6) {
    return res.status(400).json({ ok: false, error: "invalid_whatsapp" });
  }

  const state = readState();
  // Resolve fee & recipient email authoritatively from server override when available
  const configuredServices = Array.isArray(state.siteOverride?.services) ? state.siteOverride.services : null;
  const matchedService = configuredServices?.find((s) => s.slug === serviceSlug);
  const resolvedFee =
    matchedService && typeof matchedService.fee === "number"
      ? matchedService.fee
      : typeof b.firstFee === "number" && b.firstFee >= 0
        ? Math.round(b.firstFee)
        : null;
  const resolvedCurrency =
    (matchedService && matchedService.currency) ||
    (typeof b.currency === "string" && b.currency.trim() ? b.currency.trim().slice(0, 16) : "EGP");
  const recipientEmail =
    (typeof state.siteOverride?.consultationEmail === "string" && state.siteOverride.consultationEmail.trim()) ||
    (typeof b.fallbackRecipientEmail === "string" && b.fallbackRecipientEmail.trim()) ||
    "";

  const id = `c-${randomUUID().slice(0, 8)}`;
  const booking = {
    id,
    name: name.slice(0, 140),
    email: email.slice(0, 180),
    phone: phone.slice(0, 40),
    whatsapp: whatsapp.slice(0, 40),
    preferred_app: preferredApp,
    service_slug: serviceSlug.slice(0, 100),
    service_title: serviceTitle.slice(0, 200),
    first_fee: resolvedFee,
    currency: resolvedCurrency,
    preferred_date: preferredDate.slice(0, 40),
    preferred_time: preferredTime.slice(0, 80),
    notes,
    recipient_email: recipientEmail,
    status: "new",
    created_at: new Date().toISOString(),
  };

  const nextState = {
    ...state,
    consultations: [booking, ...state.consultations].slice(0, 500),
  };
  if (!(await writeState(nextState))) {
    return res.status(500).json({ ok: false, error: "storage_write_failed" });
  }

  const emailSent = await trySendResendEmail(recipientEmail, booking);
  return res.json({
    ok: true,
    id: booking.id,
    firstFee: booking.first_fee,
    currency: booking.currency,
    recipientEmail,
    emailSent,
  });
});

app.get("/api/consultations", requireAdmin, (_req, res) => {
  const state = readState();
  res.json({ ok: true, rows: state.consultations });
});

app.patch("/api/consultations/:id", requireAdmin, async (req, res) => {
  const { id } = req.params;
  const status = req.body?.status === "reviewed" ? "reviewed" : "new";
  const state = readState();
  const idx = state.consultations.findIndex((c) => c.id === id);
  if (idx === -1) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }
  const updated = [...state.consultations];
  updated[idx] = { ...updated[idx], status };
  await writeState({ ...state, consultations: updated });
  return res.json({ ok: true });
});

app.delete("/api/consultations/:id", requireAdmin, async (req, res) => {
  const { id } = req.params;
  const state = readState();
  const filtered = state.consultations.filter((c) => c.id !== id);
  await writeState({ ...state, consultations: filtered });
  return res.json({ ok: true });
});

// ---- Dynamic Media Endpoints (for uploaded base64 OG / Icon images) ----
app.get("/api/og-image", (_req, res) => {
  const state = readState();
  const ogSrc = state.siteOverride?.brand?.ogImage;
  const decoded = decodeDataUrl(ogSrc);
  if (decoded) {
    res.setHeader("Content-Type", decoded.mime);
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.send(decoded.buffer);
  }
  const fallbackFile = path.join(__dirname, "public", "dr-mousa-share-card.jpg");
  if (fs.existsSync(fallbackFile)) {
    return res.sendFile(fallbackFile);
  }
  return res.status(404).end();
});

app.get("/api/site-icon", (req, res) => {
  const state = readState();
  const kind = req.query.kind === "apple" ? "appleTouchIcon" : "favicon";
  const iconSrc = state.siteOverride?.brand?.[kind] || state.siteOverride?.brand?.favicon;
  const decoded = decodeDataUrl(iconSrc);
  if (decoded) {
    res.setHeader("Content-Type", decoded.mime);
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.send(decoded.buffer);
  }
  const defaultIcon = path.join(__dirname, "public", "assets", "aistudio", "icon_76793ea4.jpg");
  if (fs.existsSync(defaultIcon)) {
    return res.sendFile(defaultIcon);
  }
  return res.status(404).end();
});

// ---- Dynamic SEO files ----
app.get("/robots.txt", (req, res) => {
  const state = readState();
  const origin = resolveOrigin(req, state.siteOverride?.seo?.canonicalUrl);
  const robots = state.siteOverride?.seo?.robots || "index, follow";
  const disallowAll = robots.startsWith("noindex");
  const lines = [
    "User-agent: *",
    disallowAll ? "Disallow: /" : "Allow: /",
    "Disallow: /studio",
    "Disallow: /login",
    "Disallow: /api/",
    `Sitemap: ${origin}/sitemap.xml`,
  ];
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.send(lines.join("\n"));
});

app.get("/sitemap.xml", (req, res) => {
  const state = readState();
  const origin = resolveOrigin(req, state.siteOverride?.seo?.canonicalUrl);
  const lastmod = (state.updatedAt || new Date().toISOString()).slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeHtmlAttr(origin)}/</loc>
    <lastmod>${escapeHtmlAttr(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.send(xml);
});

// ---- HTML Pages ----
app.get(["/", "/index.html"], (req, res) => {
  const state = readState();
  let html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const injection = buildHeadInjection(req, state.siteOverride);
  html = html.replace(/<!--\s*SEO_HEAD_START\s*-->[\s\S]*?<!--\s*SEO_HEAD_END\s*-->/, injection);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.send(html);
});

app.get(["/studio", "/studio.html", "/login", "/login.html"], (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(path.join(__dirname, "studio.html"));
});

const PUBLIC_ROOT_FILES = new Set(["/styles.css", "/app.js", "/data.js", "/studio.css", "/studio.js"]);
app.get(Array.from(PUBLIC_ROOT_FILES), (req, res) => {
  res.sendFile(path.join(__dirname, req.path.slice(1)));
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }
  const state = readState();
  let html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const injection = buildHeadInjection(req, state.siteOverride);
  html = html.replace(/<!--\s*SEO_HEAD_START\s*-->[\s\S]*?<!--\s*SEO_HEAD_END\s*-->/, injection);
  res.status(404).setHeader("Content-Type", "text/html; charset=utf-8").send(html);
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

if (process.env.VERCEL !== "1") {
  app.listen(PORT, HOST, () => {
    console.log(`Archive & CMS server listening on http://${HOST}:${PORT}`);
  });
}

export default app;
