import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  applyOverride,
  awards,
  education,
  factSheet,
  portraits,
  roles,
  seedAboutBio,
  seedAboutTitle,
  seedArticles,
  seedAskSection,
  seedBrand,
  seedCenterSection,
  seedConsultationEmail,
  seedGatherings,
  seedGatheringsSideImage,
  seedHeroOverlay,
  seedHomeStats,
  seedIntro,
  seedOfficeSection,
  seedSeo,
  seedServices,
  seedWorks,
  socials,
  type ArchiveBase,
  type BrandIdentity,
  type SiteOverride,
} from "@/data/archive";
import { loadPublished } from "@/server/publish";

const KEY = "mnm-archive-v2";

export type ArchiveView = ArchiveBase;

type CmsValue = {
  archive: ArchiveView;
  ready: boolean;
  saveLocal: (next: SiteOverride) => void;
  resetLocal: () => void;
  draft: SiteOverride | null;
};

const CmsContext = createContext<CmsValue | null>(null);

const base: ArchiveView = {
  intro: seedIntro,
  portrait: portraits[0].src,
  portraitFrame: portraits[0].frame,
  heroSlides: portraits,
  heroOverlay: seedHeroOverlay,
  homeStats: seedHomeStats,
  officeSection: seedOfficeSection,
  centerSection: seedCenterSection,
  aboutTitle: seedAboutTitle,
  aboutBio: seedAboutBio,
  aboutPhotos: portraits.slice(1),
  education,
  roles,
  awards,
  gatheringsSideImage: seedGatheringsSideImage,
  gatheringsSideImageFrame: { x: 50, y: 20, scale: 1, fit: "cover" },
  showGatheringsSideImage: true,
  consultationEmail: seedConsultationEmail,
  socials,
  works: seedWorks,
  articles: seedArticles,
  gatherings: seedGatherings,
  services: seedServices,
  askSection: seedAskSection,
  archiveFacts: factSheet(seedWorks),
  seo: seedSeo,
  brand: seedBrand,
};

export function brandCssVars(brand: BrandIdentity): Record<string, string> {
  const c = brand.colors;
  const radius =
    brand.cardRadius === "sharp" ? "0.5rem" : brand.cardRadius === "classic" ? "1.1rem" : "1.75rem";
  return {
    "--color-umber": c.primary,
    "--color-sage": c.secondary,
    "--color-canvas": c.canvas,
    "--color-paper": c.paper,
    "--color-foam": c.paper,
    "--color-ink": c.ink,
    "--color-muted": c.muted,
    "--color-line": c.line,
    "--radius-card": radius,
  };
}

export function brandCssStyle(brand: BrandIdentity): CSSProperties {
  return brandCssVars(brand) as CSSProperties;
}

function readLocal(): SiteOverride | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SiteOverride;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function CmsProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<SiteOverride | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const local = readLocal();
    if (local) {
      setDraft(local);
      setReady(true);
    } else {
      let cancelled = false;
      loadPublished()
        .then((remote) => {
          if (!cancelled && remote) setDraft(remote);
        })
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) setReady(true);
        });
      const onStorageOnly = (event: StorageEvent) => {
        if (event.key === KEY) {
          setDraft(readLocal());
        }
      };
      window.addEventListener("storage", onStorageOnly);
      return () => {
        cancelled = true;
        window.removeEventListener("storage", onStorageOnly);
      };
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY) {
        setDraft(readLocal());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const archive = useMemo(() => applyOverride(base, draft), [draft]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const vars = brandCssVars(archive.brand);
    const rootStyle = document.documentElement.style;
    for (const [k, v] of Object.entries(vars)) {
      rootStyle.setProperty(k, v);
    }

    const themeColor = archive.brand.themeColor?.trim() || archive.brand.colors.primary;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && themeColor) {
      themeMeta.setAttribute("content", themeColor);
    }

    if (archive.brand.favicon) {
      const iconLinks = document.querySelectorAll('link[rel="icon"]');
      iconLinks.forEach((link) => {
        link.setAttribute("href", archive.brand.favicon);
      });
    }
    if (archive.brand.appleTouchIcon || archive.brand.favicon) {
      const appleLink = document.querySelector('link[rel="apple-touch-icon"]');
      if (appleLink) {
        appleLink.setAttribute("href", archive.brand.appleTouchIcon || archive.brand.favicon);
      }
    }
  }, [archive.brand]);

  const value = useMemo<CmsValue>(
    () => ({
      archive,
      ready,
      draft,
      saveLocal: (next) => {
        setDraft(next);
        localStorage.setItem(KEY, JSON.stringify(next));
      },
      resetLocal: () => {
        setDraft(null);
        localStorage.removeItem(KEY);
      },
    }),
    [archive, draft, ready],
  );

  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export function useCms() {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error("useCms outside provider");
  return ctx;
}

export function snapshotFrom(view: ArchiveView): SiteOverride {
  return {
    intro: view.intro,
    portrait: view.portrait,
    portraitFrame: view.portraitFrame,
    heroSlides: view.heroSlides,
    heroOverlay: view.heroOverlay,
    homeStats: view.homeStats,
    officeSection: view.officeSection,
    centerSection: view.centerSection,
    aboutTitle: view.aboutTitle,
    aboutBio: view.aboutBio,
    aboutPhotos: view.aboutPhotos,
    education: view.education,
    roles: view.roles,
    awards: view.awards,
    gatheringsSideImage: view.gatheringsSideImage,
    gatheringsSideImageFrame: view.gatheringsSideImageFrame,
    showGatheringsSideImage: view.showGatheringsSideImage,
    consultationEmail: view.consultationEmail,
    socials: view.socials,
    works: view.works,
    articles: view.articles,
    gatherings: view.gatherings,
    services: view.services,
    askSection: view.askSection,
    archiveFacts: view.archiveFacts,
    seo: view.seo,
    brand: view.brand,
  };
}
