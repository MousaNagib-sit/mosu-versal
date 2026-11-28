import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import type { SiteOverride } from "@/data/archive";

function asOverride(value: unknown): SiteOverride | null {
  if (!value || typeof value !== "object") return null;
  return value as SiteOverride;
}

export const loadPublished = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sql = await getSql();
    const rows = await sql<{ payload: unknown }>`select payload from site_publish where id = 1`;
    const payload = rows[0]?.payload;
    if (typeof payload === "string") {
      try {
        return asOverride(JSON.parse(payload));
      } catch {
        return null;
      }
    }
    return asOverride(payload);
  } catch {
    return null;
  }
});

export const publishArchive = createServerFn({ method: "POST" })
  .validator((input: { data: SiteOverride; token: string }) => {
    const size = JSON.stringify(input?.data ?? {}).length;
    if (size > 2_500_000) throw new Error("المحتوى أكبر من الحد المسموح");
    if (!input?.token || typeof input.token !== "string") {
      throw new Error("غير مصرح");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-auth.server");
    const admin = verifyAdminToken(data.token);
    if (!admin) {
      return { ok: false as const, error: "unauthorized" as const };
    }
    const sql = await getSql();
    const payload = JSON.stringify(data.data);
    await sql`
      insert into site_publish (id, payload, updated_by)
      values (1, ${payload}::jsonb, ${admin.username})
      on conflict (id) do update
      set payload = excluded.payload,
          updated_by = excluded.updated_by,
          updated_at = now()
    `;
    return { ok: true as const };
  });

export const clearPublished = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => {
    if (!input?.token || typeof input.token !== "string") {
      throw new Error("غير مصرح");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-auth.server");
    const admin = verifyAdminToken(data.token);
    if (!admin) {
      return { ok: false as const, error: "unauthorized" as const };
    }
    const sql = await getSql();
    await sql`delete from site_publish where id = 1`;
    return { ok: true as const };
  });
