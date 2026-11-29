#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";
import { pendingMigrations } from "./migration-plan.mjs";

const databaseUrl =
  process.env.DATABASE_URL?.trim() ||
  process.env.POSTGRES_URL?.trim() ||
  process.env.POSTGRES_PRISMA_URL?.trim() ||
  process.env.NEON_DATABASE_URL?.trim() ||
  process.env.STORAGE_POSTGRES_URL?.trim();

if (!databaseUrl) {
  if (process.env.VERCEL) {
    console.error("[migrate] DATABASE_URL is missing. Configure it in Vercel for Production, Preview, and Development environments, then redeploy.");
    process.exit(1);
  }
  console.log("[migrate] No DATABASE_URL — local/PGLite preview only.");
  process.exit(0);
}

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

async function main() {
  let entries;
  try {
    entries = await readdir(migrationsDir);
  } catch {
    console.log("[migrate] No migrations directory — nothing to do.");
    return;
  }

  if (pendingMigrations(entries, []).length === 0) {
    console.log("[migrate] No migrations — nothing to do.");
    return;
  }

  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const client = await pool.connect();
  try {
    await client.query("CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
    const applied = (await client.query("SELECT name FROM _migrations")).rows.map((row) => row.name);
    let count = 0;
    for (const { name } of pendingMigrations(entries, applied)) {
      const sql = await readFile(join(migrationsDir, name), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO _migrations (name) VALUES ($1)", [name]);
        await client.query("COMMIT");
        count += 1;
        console.log(`[migrate] applied ${name}`);
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      }
    }
    console.log(count ? `[migrate] Done — ${count} migration(s) applied.` : "[migrate] Up to date.");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[migrate] Failed:", error?.message || error);
  for (const key of ["code", "detail", "hint", "position", "where"]) {
    if (error?.[key] != null) console.error(`  ${key}: ${error[key]}`);
  }
  process.exit(1);
});
