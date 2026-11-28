import { createServerFn } from "@tanstack/react-start";
import {
  seedBrand,
  seedSeo,
  seedWorks,
  socials as seedSocials,
  type BrandIdentity,
  type SeoConfig,
  type SiteOverride,
} from "@/data/archive";
import { getSql } from "@/lib/db";

function asOverride(value: unknown): SiteOverride | null {
  if (!value || typeof value !== "object") return null;
  return value as SiteOverride;
}

export async function readPublishedServer(): Promise<SiteOverride | null> {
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
}

export function mergeSeo(override?: Partial<SeoConfig> | null): SeoConfig {
  if (!override) return seedSeo;
  return {
    ...seedSeo,
    ...override,
    keywords: override.keywords
      ? {
          ar: override.keywords.ar ?? seedSeo.keywords.ar,
          en: override.keywords.en ?? seedSeo.keywords.en,
        }
      : seedSeo.keywords,
    schema: override.schema
      ? {
          ...seedSeo.schema,
          ...override.schema,
          knowsAbout: override.schema.knowsAbout
            ? {
                ar: override.schema.knowsAbout.ar ?? seedSeo.schema.knowsAbout.ar,
                en: override.schema.knowsAbout.en ?? seedSeo.schema.knowsAbout.en,
              }
            : seedSeo.schema.knowsAbout,
        }
      : seedSeo.schema,
  };
}

export function mergeBrand(override?: Partial<BrandIdentity> | null): BrandIdentity {
  if (!override) return seedBrand;
  return {
    ...seedBrand,
    ...override,
    colors: override.colors
      ? { ...seedBrand.colors, ...override.colors }
      : seedBrand.colors,
  };
}

function resolveOriginFromEnvOrRequest(
  canonicalUrl?: string,
  reqProto?: string,
  reqHost?: string,
): string {
  const custom = String(canonicalUrl ?? "").trim().replace(/\/+$/, "");
  if (custom && /^https?:\/\//i.test(custom)) return custom;

  const appUrl = String(process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
  if (appUrl && /^https?:\/\//i.test(appUrl)) return appUrl;

  const publicHost = String(
    process.env.VITE_PUBLIC_HOSTNAME ??
      process.env.VERCEL_PROJECT_PRODUCTION_URL ??
      process.env.VERCEL_URL ??
      "",
  )
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  if (publicHost) return `https://${publicHost}`;

  if (reqHost) {
    const proto = reqProto === "http" ? "http" : "https";
    return `${proto}://${reqHost}`;
  }
  return "";
}

function toPublicMediaUrl(value: string, origin: string, dataEndpointPath: string): string {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:")) {
    return origin ? `${origin}${dataEndpointPath}` : dataEndpointPath;
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) {
    return origin ? `${origin}${trimmed}` : trimmed;
  }
  return origin ? `${origin}/${trimmed}` : `/${trimmed}`;
}

export type HeadMetaPayload = {
  origin: string;
  seo: SeoConfig;
  brand: BrandIdentity;
  ogImageUrl: string;
  faviconUrl: string;
  appleTouchIconUrl: string;
  socialUrls: string[];
  featuredWorks: { titleAr: string; titleEn: string; year: number; slug: string }[];
};

export const loadPublished = createServerFn({ method: "GET" }).handler(async () => {
  return readPublishedServer();
});

export const loadHeadMeta = createServerFn({ method: "GET" }).handler(
  async (): Promise<HeadMetaPayload> => {
    const published = await readPublishedServer();
    const seo = mergeSeo(published?.seo);
    const brand = mergeBrand(published?.brand);

    let reqProto = "";
    let reqHost = "";
    try {
      const { getRequestHost, getRequestProtocol } = await import("@tanstack/react-start/server");
      reqHost = getRequestHost() ?? "";
      reqProto = getRequestProtocol() ?? "";
    } catch {
      // Client/static fallback
    }

    const origin = resolveOriginFromEnvOrRequest(seo.canonicalUrl, reqProto, reqHost);
    const ogImageUrl = toPublicMediaUrl(brand.ogImage || "/og.jpg", origin, "/api/og-image");
    const faviconUrl = brand.favicon.startsWith("data:")
      ? "/api/site-icon"
      : brand.favicon || "/assets/aistudio/icon_76793ea4.jpg";
    const appleSource = brand.appleTouchIcon || brand.favicon;
    const appleTouchIconUrl = appleSource.startsWith("data:")
      ? "/api/site-icon?kind=apple"
      : appleSource || "/assets/aistudio/icon_76793ea4.jpg";

    const socialUrls = (published?.socials?.length ? published.socials : seedSocials)
      .map((s) => s.href)
      .filter((href) => /^https?:\/\//i.test(href));

    const works = published?.works?.length ? published.works : seedWorks;
    const featuredWorks = works.slice(0, 6).map((w) => ({
      titleAr: w.title.ar,
      titleEn: w.title.en,
      year: w.year,
      slug: w.slug,
    }));

    return {
      origin,
      seo,
      brand: {
        ...brand,
        // Never ship raw multi-KB base64 inside __root loader payload when served via endpoint
        ogImage: brand.ogImage.startsWith("data:") ? "/api/og-image" : brand.ogImage,
        favicon: faviconUrl,
        appleTouchIcon: appleTouchIconUrl,
      },
      ogImageUrl,
      faviconUrl,
      appleTouchIconUrl,
      socialUrls,
      featuredWorks,
    };
  },
);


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
