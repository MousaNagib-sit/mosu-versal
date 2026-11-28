import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Check,
  ExternalLink,
  Globe,
  GripVertical,
  Lock,
  LogOut,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  categories,
  DEFAULT_THEME_COLORS,
  factSheet,
  GOOGLE_KEYWORD_SUGGESTIONS,
  seedBrand,
  seedSeo,
  THEME_PRESETS,
  type Article,
  type BrandIdentity,
  type Gathering,
  type SeoConfig,
  type Service,
  type ThemeColors,
  type Work,
  type WorkCategory,
} from "@/data/archive";
import { clearOrders, loadOrders, type PurchaseRequest } from "@/components/buy-request";
import { DEFAULT_FRAME, ImageFrameEditor, resizeImageFile } from "@/components/framed-image";
import { Shell } from "@/components/shell";
import { useAdminAuth } from "@/lib/admin-auth";
import { snapshotFrom, useCms, type ArchiveView } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";
import {
  deleteConsultation,
  listConsultations,
  updateConsultationStatus,
  type ConsultationBooking,
} from "@/server/consult";
import { clearPublished, publishArchive } from "@/server/publish";

export const Route = createFileRoute("/studio")({ component: StudioPage });

const sections = [
  "intro",
  "homeSections",
  "about",
  "works",
  "articles",
  "gatherings",
  "archive",
  "seo",
  "identity",
  "services",
  "linksOrders",
] as const;
type Section = (typeof sections)[number];

function StudioPage() {
  const { tx } = useI18n();
  const { isAuthenticated, username, login, logout } = useAdminAuth();
  const [userInput, setUserInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  async function onLogin(event: React.FormEvent) {
    event.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await login(userInput.trim(), passInput);
      if (!res.ok) {
        setAuthError(tx("اسم المستخدم أو كلمة المرور غير صحيحة.", "Invalid username or password."));
      } else {
        setPassInput("");
      }
    } catch {
      setAuthError(tx("تعذر تسجيل الدخول.", "Could not sign in."));
    } finally {
      setAuthBusy(false);
    }
  }

  return (
    <Shell>
      <p className="chip">{tx("للمشرف", "Supervisor")}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-4xl font-extrabold">{tx("لوحة التحكم واستوديو التحرير", "Control Panel & Editorial Studio")}</h1>
        {isAuthenticated && (
          <div className="flex items-center gap-3">
            <span className="chip">{username}</span>
            <button type="button" className="pill pill-quiet !min-h-9 !px-3 !text-xs" onClick={logout}>
              <LogOut className="size-3.5" aria-hidden />
              {tx("خروج", "Sign out")}
            </button>
          </div>
        )}
      </div>
      <p className="mt-3 max-w-2xl text-muted">
        {tx(
          "تحكم كامل في الهيرو، والأقسام، والسيرة، والصور وضبطها، والمؤلفات، والمقالات، والمؤتمرات، وقيمة الاستشارة الأولى، وبريد استقبال الحجوزات.",
          "Full control over the hero, sections, biography, image framing, works, essays, gatherings, first consultation fees, and consultation email.",
        )}
      </p>

      {!isAuthenticated ? (
        <form className="card mt-8 grid max-w-md gap-4 p-6" onSubmit={onLogin}>
          <h2 className="text-xl font-extrabold">{tx("تسجيل دخول المشرف", "Supervisor Sign-In")}</h2>
          <label className="grid gap-1.5 text-sm font-bold">
            {tx("اسم المستخدم", "Username")}
            <input
              required
              dir="ltr"
              autoComplete="username"
              className="field text-start"
              value={userInput}
              onChange={(event) => setUserInput(event.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-bold">
            {tx("كلمة المرور", "Password")}
            <input
              required
              type="password"
              dir="ltr"
              autoComplete="current-password"
              className="field text-start"
              value={passInput}
              onChange={(event) => setPassInput(event.target.value)}
            />
          </label>
          {authError && <p className="text-sm font-bold text-umber">{authError}</p>}
          <button type="submit" className="pill pill-primary w-fit" disabled={authBusy}>
            <Lock className="size-4" aria-hidden />
            {authBusy ? tx("جارٍ التحقق…", "Verifying…") : tx("دخول للوحة التحكم", "Sign in")}
          </button>
        </form>
      ) : (
        <Editor />
      )}
    </Shell>
  );
}

function defaultRouteForSection(section: Section): string {
  if (section === "about") return "/about";
  if (section === "works") return "/works";
  if (section === "articles") return "/articles";
  if (section === "gatherings") return "/gatherings";
  if (section === "services") return "/consult";
  if (section === "archive") return "/ask";
  return "/";
}

function Editor() {
  const { archive, saveLocal, resetLocal } = useCms();
  const { token } = useAdminAuth();
  const { tx, lang } = useI18n();
  const [section, setSection] = useState<Section>("intro");
  const [draft, setDraftState] = useState<ArchiveView>(archive);
  const [dirty, setDirty] = useState(false);
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewInitialPath, setPreviewInitialPath] = useState("/");
  const [previewRefreshSeq, setPreviewRefreshSeq] = useState(0);

  useEffect(() => {
    setDraftState(archive);
    setDirty(false);
  }, [archive]);

  const setDraft = useCallback((next: ArchiveView) => {
    setDraftState(next);
    setDirty(true);
  }, []);

  const labels: Record<Section, string> = {
    intro: tx("الهيرو والمقدمة", "Hero & Intro"),
    homeSections: tx("أقسام الرئيسية", "Home Sections"),
    about: tx("السيرة والصور", "Biography & Photos"),
    works: tx("المؤلفات", "Works"),
    articles: tx("المقالات", "Essays"),
    gatherings: tx("المؤتمرات", "Gatherings"),
    archive: tx("الأرشيف", "Archive"),
    seo: tx("SEO جوجل", "Google SEO"),
    identity: tx("الهوية", "Brand Identity"),
    services: tx("الاستشارات والحجوزات", "Consultations"),
    linksOrders: tx("الروابط والطلبات", "Links & Orders"),
  };

  function remember(next: ArchiveView, message: string) {
    setDraftState(next);
    saveLocal(snapshotFrom(next));
    setDirty(false);
    setPreviewRefreshSeq((s) => s + 1);
    setNote(message);
  }

  async function publish() {
    if (!token) return;
    setBusy(true);
    setNote("");
    try {
      const snap = snapshotFrom(draft);
      saveLocal(snap);
      setDirty(false);
      setPreviewRefreshSeq((s) => s + 1);
      const result = await publishArchive({ data: { data: snap, token } });
      setNote(
        result.ok
          ? tx("تم الحفظ والنشر للزوّار بنجاح.", "Saved and published for visitors.")
          : tx("انتهت صلاحية الجلسة. أعد تسجيل الدخول.", "Session expired. Sign in again."),
      );
    } catch (error) {
      setNote(error instanceof Error ? error.message : tx("تعذر النشر.", "Could not publish."));
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (!token) return;
    if (!confirm(tx("تُستعاد النسخة الأصلية للموقع؟", "Restore the original copy?"))) return;
    resetLocal();
    setDirty(false);
    setPreviewRefreshSeq((s) => s + 1);
    setBusy(true);
    try {
      await clearPublished({ data: { token } });
      setNote(tx("عادت النسخة الأصلية.", "The original copy is back."));
    } catch {
      setNote(tx("مُسحت النسخة المحلية. تعذر مسح المنشور.", "Local copy cleared. Could not remove published copy."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {sections.map((item) => (
          <button
            key={item}
            type="button"
            className={`${section === item ? "pill pill-primary" : "pill pill-quiet"} w-full !px-3 text-center !text-xs sm:!text-sm`}
            onClick={() => {
              setSection(item);
              setIndex(0);
            }}
          >
            {labels[item]}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="pill pill-quiet"
          onClick={() => remember(draft, tx("حُفظت التعديلات محلياً في هذا المتصفح.", "Saved in this browser."))}
        >
          {tx("حفظ محلي", "Save locally")}
        </button>
        <button type="button" className="pill pill-sage" disabled={busy} onClick={() => void publish()}>
          {tx("حفظ ونشر للزوّار", "Save & Publish")}
        </button>
        <button type="button" className="pill pill-quiet" disabled={busy} onClick={() => void restore()}>
          {tx("استعادة الأصل", "Restore original")}
        </button>
        <button
          type="button"
          className="pill pill-primary"
          onClick={() => {
            setPreviewInitialPath(defaultRouteForSection(section));
            setPreviewRefreshSeq((s) => s + 1);
            setPreviewOpen(true);
          }}
        >
          <Smartphone className="size-4" aria-hidden />
          {tx("معاينة الهاتف", "Mobile Preview")}
        </button>
      </div>
      {note && <p className="mt-3 text-sm font-bold text-umber">{note}</p>}

      {previewOpen && (
        <SitePreviewModal
          initialPath={previewInitialPath}
          externalRefreshSeq={previewRefreshSeq}
          hasUnsaved={dirty}
          onSaveAndRefresh={() =>
            remember(draft, tx("حُفظت التعديلات محلياً وتحدّثت المعاينة.", "Saved locally and preview refreshed."))
          }
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {section === "intro" && <IntroHeroEditor draft={draft} setDraft={setDraft} />}
      {section === "homeSections" && <HomeSectionsEditor draft={draft} setDraft={setDraft} />}
      {section === "about" && <AboutEditor draft={draft} setDraft={setDraft} />}

      {section === "works" && (
        <WorkEditor
          rows={draft.works}
          index={index}
          setIndex={setIndex}
          onChange={(works) => setDraft({ ...draft, works })}
          onAdd={() => {
            const work: Work = {
              slug: `work-${Date.now()}`,
              year: new Date().getFullYear(),
              category: "stories",
              title: { ar: "عنوان جديد", en: "New title" },
              publisher: { ar: "", en: "" },
              blurb: { ar: "", en: "" },
            };
            setDraft({ ...draft, works: [work, ...draft.works] });
            setIndex(0);
          }}
        />
      )}

      {section === "articles" && (
        <ArticleEditor
          rows={draft.articles}
          index={index}
          setIndex={setIndex}
          onChange={(articles) => setDraft({ ...draft, articles })}
          onAdd={() => {
            const article: Article = {
              slug: `article-${Date.now()}`,
              year: new Date().getFullYear(),
              kind: "archive",
              title: { ar: "مقال جديد", en: "New essay" },
              outlet: { ar: "مادة الأرشيف", en: "Archive essay" },
              excerpt: { ar: "", en: "" },
              body: [{ ar: "", en: "" }],
            };
            setDraft({ ...draft, articles: [article, ...draft.articles] });
            setIndex(0);
          }}
        />
      )}

      {section === "gatherings" && (
        <GatheringEditor
          draft={draft}
          setDraft={setDraft}
          index={index}
          setIndex={setIndex}
        />
      )}

      {section === "archive" && (
        <ArchiveTabEditor
          draft={draft}
          setDraft={setDraft}
          onGoSection={(nextSection) => {
            setSection(nextSection);
            setIndex(0);
          }}
        />
      )}

      {section === "seo" && <SeoTabEditor draft={draft} setDraft={setDraft} />}

      {section === "identity" && <IdentityTabEditor draft={draft} setDraft={setDraft} />}

      {section === "services" && (
        <ServiceAndBookingsEditor
          draft={draft}
          setDraft={setDraft}
          index={index}
          setIndex={setIndex}
        />
      )}

      {section === "linksOrders" && <LinksAndOrdersEditor draft={draft} setDraft={setDraft} />}

      <p className="mt-4 text-xs text-muted">{lang === "ar" ? "الحقول ثنائية اللغة." : "Fields are bilingual."}</p>
    </div>
  );
}

function IntroHeroEditor({
  draft,
  setDraft,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("مقدمة الصفحة الرئيسية", "Home Introduction")}</h2>
        <label className="grid gap-1.5 text-sm font-bold">
          {tx("المقدمة العربية", "Arabic introduction")}
          <textarea
            className="field min-h-24"
            value={draft.intro.ar}
            onChange={(event) => setDraft({ ...draft, intro: { ...draft.intro, ar: event.target.value } })}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">
          {tx("المقدمة الإنجليزية", "English introduction")}
          <textarea
            className="field min-h-24"
            value={draft.intro.en}
            onChange={(event) => setDraft({ ...draft, intro: { ...draft.intro, en: event.target.value } })}
          />
        </label>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{tx("النص المتوسّط على صورة الهيرو", "Bottom-Centered Hero Overlay Text")}</h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              checked={draft.heroOverlay.visible}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: { ...draft.heroOverlay, visible: event.target.checked },
                })
              }
            />
            {tx("إظهار النص على الهيرو", "Show text on hero")}
          </label>
        </div>

        <label className="grid gap-1.5 rounded-2xl border border-line bg-canvas/60 p-3.5 text-sm font-bold">
          <div className="flex items-center justify-between gap-2">
            <span>{tx("مستوى شفافية الخلفية", "Overlay background opacity")}</span>
            <span dir="ltr" className="text-xs text-umber">
              {draft.heroOverlay.opacity ?? 60}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={draft.heroOverlay.opacity ?? 60}
            onChange={(event) =>
              setDraft({
                ...draft,
                heroOverlay: {
                  ...draft.heroOverlay,
                  opacity: Number(event.target.value),
                },
              })
            }
          />
          <div className="flex justify-between text-[11px] font-normal text-muted">
            <span>{tx("0% شفاف تماماً", "0% fully transparent")}</span>
            <span>{tx("60% متوازن", "60% balanced")}</span>
            <span>{tx("100% معتم بالكامل", "100% solid")}</span>
          </div>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة المختصرة — عربي", "Badge — Arabic")}
            <input
              className="field"
              value={draft.heroOverlay.badge.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: {
                    ...draft.heroOverlay,
                    badge: { ...draft.heroOverlay.badge, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة المختصرة — إنجليزي", "Badge — English")}
            <input
              className="field"
              value={draft.heroOverlay.badge.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: {
                    ...draft.heroOverlay,
                    badge: { ...draft.heroOverlay.badge, en: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان على الهيرو — عربي", "Hero title — Arabic")}
            <input
              className="field"
              value={draft.heroOverlay.title.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: {
                    ...draft.heroOverlay,
                    title: { ...draft.heroOverlay.title, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان على الهيرو — إنجليزي", "Hero title — English")}
            <input
              className="field"
              value={draft.heroOverlay.title.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: {
                    ...draft.heroOverlay,
                    title: { ...draft.heroOverlay.title, en: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("النص الفرعي — عربي", "Subtitle — Arabic")}
            <input
              className="field"
              value={draft.heroOverlay.subtitle.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: {
                    ...draft.heroOverlay,
                    subtitle: { ...draft.heroOverlay.subtitle, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("النص الفرعي — إنجليزي", "Subtitle — English")}
            <input
              className="field"
              value={draft.heroOverlay.subtitle.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  heroOverlay: {
                    ...draft.heroOverlay,
                    subtitle: { ...draft.heroOverlay.subtitle, en: event.target.value },
                  },
                })
              }
            />
          </label>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("الصورة الرئيسية في الهيرو", "Primary Hero Portrait")}</h2>
        <ImageFrameEditor
          label={tx("صورة البداية", "Hero portrait")}
          src={draft.portrait}
          frame={draft.portraitFrame}
          aspectClass="aspect-[4/5]"
          onChangeSrc={(portrait) => setDraft({ ...draft, portrait })}
          onChangeFrame={(portraitFrame) => setDraft({ ...draft, portraitFrame })}
        />
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">{tx("صور شرائح الهيرو ونص كل صورة", "Hero Carousel Slides & Per-Photo Copy")}</h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "النص فوق الهيرو يتبدل تلقائياً مع كل صورة شريحة. اترك الحقل فارغاً لاستخدام النص الافتراضي أعلاه.",
                "The hero overlay text changes automatically with each slide. Leave blank to fall back to the default overlay copy above.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              setDraft({
                ...draft,
                heroSlides: [
                  ...draft.heroSlides,
                  {
                    src: "/portraits/portrait.jpg",
                    alt: { ar: "صورة جديدة", en: "New photo" },
                    frame: DEFAULT_FRAME,
                    badge: { ar: "", en: "" },
                    title: { ar: "", en: "" },
                    subtitle: { ar: "", en: "" },
                  },
                ],
              })
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tx("إضافة شريحة", "Add slide")}
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {draft.heroSlides.map((slide, idx) => {
            function patchSlide(partial: Partial<typeof slide>) {
              setDraft({
                ...draft,
                heroSlides: draft.heroSlides.map((s, i) => (i === idx ? { ...s, ...partial } : s)),
              });
            }
            return (
              <div key={idx} className="grid gap-3 rounded-3xl border border-line bg-paper p-4">
                <div className="flex items-center justify-between">
                  <span className="chip">{tx(`شريحة ${idx + 1}`, `Slide ${idx + 1}`)}</span>
                  {draft.heroSlides.length > 1 && (
                    <button
                      type="button"
                      className="pill pill-quiet !min-h-8 !px-2.5 !text-xs"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          heroSlides: draft.heroSlides.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  )}
                </div>
                <ImageFrameEditor
                  label={tx("الصورة", "Image")}
                  src={slide.src}
                  frame={slide.frame}
                  aspectClass="aspect-[4/5]"
                  onChangeSrc={(src) => patchSlide({ src })}
                  onChangeFrame={(frame) => patchSlide({ frame })}
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-bold">
                    {tx("وصف الصورة (عربي)", "Caption (Arabic)")}
                    <input
                      className="field !py-2 !text-sm"
                      value={slide.alt.ar}
                      onChange={(event) => patchSlide({ alt: { ...slide.alt, ar: event.target.value } })}
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-bold">
                    {tx("وصف الصورة (إنجليزي)", "Caption (English)")}
                    <input
                      className="field !py-2 !text-sm"
                      value={slide.alt.en}
                      onChange={(event) => patchSlide({ alt: { ...slide.alt, en: event.target.value } })}
                    />
                  </label>
                </div>

                <div className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3">
                  <p className="text-xs font-extrabold text-umber">
                    {tx("النص الظاهر فوق هذه الصورة", "Overlay Text on This Slide")}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs font-bold">
                      {tx("الشارة — عربي", "Badge — AR")}
                      <input
                        className="field !py-2 !text-sm"
                        value={slide.badge?.ar ?? ""}
                        onChange={(event) =>
                          patchSlide({ badge: { ar: event.target.value, en: slide.badge?.en ?? "" } })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold">
                      {tx("الشارة — إنجليزي", "Badge — EN")}
                      <input
                        className="field !py-2 !text-sm"
                        value={slide.badge?.en ?? ""}
                        onChange={(event) =>
                          patchSlide({ badge: { ar: slide.badge?.ar ?? "", en: event.target.value } })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold">
                      {tx("العنوان — عربي", "Title — AR")}
                      <input
                        className="field !py-2 !text-sm"
                        value={slide.title?.ar ?? ""}
                        onChange={(event) =>
                          patchSlide({ title: { ar: event.target.value, en: slide.title?.en ?? "" } })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold">
                      {tx("العنوان — إنجليزي", "Title — EN")}
                      <input
                        className="field !py-2 !text-sm"
                        value={slide.title?.en ?? ""}
                        onChange={(event) =>
                          patchSlide({ title: { ar: slide.title?.ar ?? "", en: event.target.value } })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold">
                      {tx("النص الفرعي — عربي", "Subtitle — AR")}
                      <input
                        className="field !py-2 !text-sm"
                        value={slide.subtitle?.ar ?? ""}
                        onChange={(event) =>
                          patchSlide({ subtitle: { ar: event.target.value, en: slide.subtitle?.en ?? "" } })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold">
                      {tx("النص الفرعي — إنجليزي", "Subtitle — EN")}
                      <input
                        className="field !py-2 !text-sm"
                        value={slide.subtitle?.en ?? ""}
                        onChange={(event) =>
                          patchSlide({ subtitle: { ar: slide.subtitle?.ar ?? "", en: event.target.value } })
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function HomeSectionsEditor({
  draft,
  setDraft,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("بطاقات الإحصائيات الثلاث", "Home Highlight Cards")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {draft.homeStats.map((stat, idx) => (
            <div key={idx} className="grid gap-2 rounded-2xl border border-line bg-canvas/70 p-3">
              <label className="grid gap-1 text-xs font-bold">
                {tx("الرقم / العنوان — عربي", "Value — Arabic")}
                <input
                  className="field !py-2 !text-sm"
                  value={stat.n.ar}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      homeStats: draft.homeStats.map((s, i) =>
                        i === idx ? { ...s, n: { ...s.n, ar: event.target.value } } : s,
                      ),
                    })
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                {tx("الرقم / العنوان — إنجليزي", "Value — English")}
                <input
                  className="field !py-2 !text-sm"
                  value={stat.n.en}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      homeStats: draft.homeStats.map((s, i) =>
                        i === idx ? { ...s, n: { ...s.n, en: event.target.value } } : s,
                      ),
                    })
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                {tx("الوصف — عربي", "Label — Arabic")}
                <input
                  className="field !py-2 !text-sm"
                  value={stat.l.ar}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      homeStats: draft.homeStats.map((s, i) =>
                        i === idx ? { ...s, l: { ...s.l, ar: event.target.value } } : s,
                      ),
                    })
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                {tx("الوصف — إنجليزي", "Label — English")}
                <input
                  className="field !py-2 !text-sm"
                  value={stat.l.en}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      homeStats: draft.homeStats.map((s, i) =>
                        i === idx ? { ...s, l: { ...s.l, en: event.target.value } } : s,
                      ),
                    })
                  }
                />
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("قسم «في المكتب / بين التمثال والورق»", "“In the study” Section")}</h2>
        <ImageFrameEditor
          label={tx("صورة المكتب", "Study photograph")}
          src={draft.officeSection.image ?? ""}
          frame={draft.officeSection.imageFrame}
          aspectClass="aspect-[16/10]"
          onChangeSrc={(image) =>
            setDraft({ ...draft, officeSection: { ...draft.officeSection, image } })
          }
          onChangeFrame={(imageFrame) =>
            setDraft({ ...draft, officeSection: { ...draft.officeSection, imageFrame } })
          }
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة — عربي", "Eyebrow — Arabic")}
            <input
              className="field"
              value={draft.officeSection.eyebrow.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  officeSection: {
                    ...draft.officeSection,
                    eyebrow: { ...draft.officeSection.eyebrow, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة — إنجليزي", "Eyebrow — English")}
            <input
              className="field"
              value={draft.officeSection.eyebrow.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  officeSection: {
                    ...draft.officeSection,
                    eyebrow: { ...draft.officeSection.eyebrow, en: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان — عربي", "Title — Arabic")}
            <input
              className="field"
              value={draft.officeSection.title.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  officeSection: {
                    ...draft.officeSection,
                    title: { ...draft.officeSection.title, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان — إنجليزي", "Title — English")}
            <input
              className="field"
              value={draft.officeSection.title.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  officeSection: {
                    ...draft.officeSection,
                    title: { ...draft.officeSection.title, en: event.target.value },
                  },
                })
              }
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("النص — عربي", "Body — Arabic")}
          <textarea
            className="field min-h-24"
            value={draft.officeSection.body.ar}
            onChange={(event) =>
              setDraft({
                ...draft,
                officeSection: {
                  ...draft.officeSection,
                  body: { ...draft.officeSection.body, ar: event.target.value },
                },
              })
            }
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("النص — إنجليزي", "Body — English")}
          <textarea
            className="field min-h-24"
            value={draft.officeSection.body.en}
            onChange={(event) =>
              setDraft({
                ...draft,
                officeSection: {
                  ...draft.officeSection,
                  body: { ...draft.officeSection.body, en: event.target.value },
                },
              })
            }
          />
        </label>
      </div>

      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("بطاقة المركز في الرئيسية", "Home Center Card")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة — عربي", "Eyebrow — Arabic")}
            <input
              className="field"
              value={draft.centerSection.eyebrow.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  centerSection: {
                    ...draft.centerSection,
                    eyebrow: { ...draft.centerSection.eyebrow, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة — إنجليزي", "Eyebrow — English")}
            <input
              className="field"
              value={draft.centerSection.eyebrow.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  centerSection: {
                    ...draft.centerSection,
                    eyebrow: { ...draft.centerSection.eyebrow, en: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان — عربي", "Title — Arabic")}
            <input
              className="field"
              value={draft.centerSection.title.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  centerSection: {
                    ...draft.centerSection,
                    title: { ...draft.centerSection.title, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان — إنجليزي", "Title — English")}
            <input
              className="field"
              value={draft.centerSection.title.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  centerSection: {
                    ...draft.centerSection,
                    title: { ...draft.centerSection.title, en: event.target.value },
                  },
                })
              }
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("الوصف — عربي", "Body — Arabic")}
          <textarea
            className="field min-h-24"
            value={draft.centerSection.body.ar}
            onChange={(event) =>
              setDraft({
                ...draft,
                centerSection: {
                  ...draft.centerSection,
                  body: { ...draft.centerSection.body, ar: event.target.value },
                },
              })
            }
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("الوصف — إنجليزي", "Body — English")}
          <textarea
            className="field min-h-24"
            value={draft.centerSection.body.en}
            onChange={(event) =>
              setDraft({
                ...draft,
                centerSection: {
                  ...draft.centerSection,
                  body: { ...draft.centerSection.body, en: event.target.value },
                },
              })
            }
          />
        </label>
      </div>
    </div>
  );
}

function AboutEditor({
  draft,
  setDraft,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("بيانات صفحة السيرة", "Biography Page Copy")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("الاسم الكامل — عربي", "Full name — Arabic")}
            <input
              className="field"
              value={draft.aboutTitle.ar}
              onChange={(event) => setDraft({ ...draft, aboutTitle: { ...draft.aboutTitle, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الاسم الكامل — إنجليزي", "Full name — English")}
            <input
              className="field"
              value={draft.aboutTitle.en}
              onChange={(event) => setDraft({ ...draft, aboutTitle: { ...draft.aboutTitle, en: event.target.value } })}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("النبذة — عربي", "Biography — Arabic")}
          <textarea
            className="field min-h-24"
            value={draft.aboutBio.ar}
            onChange={(event) => setDraft({ ...draft, aboutBio: { ...draft.aboutBio, ar: event.target.value } })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("النبذة — إنجليزي", "Biography — English")}
          <textarea
            className="field min-h-24"
            value={draft.aboutBio.en}
            onChange={(event) => setDraft({ ...draft, aboutBio: { ...draft.aboutBio, en: event.target.value } })}
          />
        </label>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">{tx("صور صفحة السيرة", "Biography Gallery Photos")}</h2>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              setDraft({
                ...draft,
                aboutPhotos: [
                  ...draft.aboutPhotos,
                  { src: "/portraits/office.jpg", alt: { ar: "صورة", en: "Photo" }, frame: DEFAULT_FRAME },
                ],
              })
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tx("إضافة صورة", "Add photo")}
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {draft.aboutPhotos.map((photo, idx) => (
            <div key={idx} className="grid gap-3 rounded-3xl border border-line bg-paper p-4">
              <div className="flex items-center justify-between">
                <span className="chip">{tx(`صورة ${idx + 1}`, `Photo ${idx + 1}`)}</span>
                <button
                  type="button"
                  className="pill pill-quiet !min-h-8 !px-2.5 !text-xs"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      aboutPhotos: draft.aboutPhotos.filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
              <ImageFrameEditor
                label={tx("الصورة", "Photo")}
                src={photo.src}
                frame={photo.frame}
                aspectClass="aspect-[4/3]"
                onChangeSrc={(src) =>
                  setDraft({
                    ...draft,
                    aboutPhotos: draft.aboutPhotos.map((p, i) => (i === idx ? { ...p, src } : p)),
                  })
                }
                onChangeFrame={(frame) =>
                  setDraft({
                    ...draft,
                    aboutPhotos: draft.aboutPhotos.map((p, i) => (i === idx ? { ...p, frame } : p)),
                  })
                }
              />
              <label className="grid gap-1 text-xs font-bold">
                {tx("التعليق — عربي", "Caption — Arabic")}
                <input
                  className="field !py-2 !text-sm"
                  value={photo.alt.ar}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      aboutPhotos: draft.aboutPhotos.map((p, i) =>
                        i === idx ? { ...p, alt: { ...p.alt, ar: event.target.value } } : p,
                      ),
                    })
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                {tx("التعليق — إنجليزي", "Caption — English")}
                <input
                  className="field !py-2 !text-sm"
                  value={photo.alt.en}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      aboutPhotos: draft.aboutPhotos.map((p, i) =>
                        i === idx ? { ...p, alt: { ...p.alt, en: event.target.value } } : p,
                      ),
                    })
                  }
                />
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">{tx("مواقع العمل", "Roles")}</h2>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              setDraft({
                ...draft,
                roles: [...draft.roles, { ar: "منصب جديد", en: "New role" }],
              })
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tx("إضافة موقع عمل", "Add role")}
          </button>
        </div>
        <div className="grid gap-3">
          {draft.roles.map((role, idx) => (
            <div key={idx} className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3 sm:grid-cols-[1fr_1fr_auto]">
              <input
                className="field !py-2 !text-sm"
                value={role.ar}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    roles: draft.roles.map((r, i) => (i === idx ? { ...r, ar: event.target.value } : r)),
                  })
                }
              />
              <input
                className="field !py-2 !text-sm"
                value={role.en}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    roles: draft.roles.map((r, i) => (i === idx ? { ...r, en: event.target.value } : r)),
                  })
                }
              />
              <button
                type="button"
                className="pill pill-quiet !min-h-9 !px-3"
                onClick={() => setDraft({ ...draft, roles: draft.roles.filter((_, i) => i !== idx) })}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Picker({
  titles,
  index,
  setIndex,
  onAdd,
}: {
  titles: string[];
  index: number;
  setIndex: (n: number) => void;
  onAdd?: () => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      {onAdd && (
        <button type="button" className="pill pill-quiet" onClick={onAdd}>
          <Plus className="size-4" aria-hidden />
          {tx("إضافة", "Add")}
        </button>
      )}
      <div className="hide-scroll flex gap-2 overflow-x-auto lg:max-h-[38rem] lg:flex-col lg:overflow-y-auto">
        {titles.map((title, i) => (
          <button
            key={`${title}-${i}`}
            type="button"
            className={i === index ? "pill pill-sage shrink-0 !justify-start text-start" : "pill pill-quiet shrink-0 !justify-start text-start"}
            onClick={() => setIndex(i)}
          >
            <span className="truncate">{title || tx("بدون عنوان", "Untitled")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function WorkEditor({
  rows,
  index,
  setIndex,
  onChange,
  onAdd,
}: {
  rows: Work[];
  index: number;
  setIndex: (n: number) => void;
  onChange: (rows: Work[]) => void;
  onAdd: () => void;
}) {
  const { tx, lang } = useI18n();
  const [dragSlug, setDragSlug] = useState<string | null>(null);
  const [dropZone, setDropZone] = useState<"home" | "other" | null>(null);
  const [dropTargetSlug, setDropTargetSlug] = useState<string | null>(null);

  const row = rows[index] ?? rows[0];
  if (!row) return null;

  const activeIndex = rows.findIndex((item) => item.slug === row.slug);
  const homeWorks = rows.filter((item) => Boolean(item.featured)).slice(0, 4);
  const homeSlugSet = new Set(homeWorks.map((item) => item.slug));
  const otherWorks = rows.filter((item) => !homeSlugSet.has(item.slug));

  function patch(partial: Partial<Work>) {
    onChange(rows.map((item, i) => (i === activeIndex ? { ...item, ...partial } : item)));
  }

  function moveWork(sourceSlug: string, targetGroup: "home" | "other", targetSlug?: string) {
    if (!sourceSlug || sourceSlug === targetSlug) return;
    const bySlug = new Map(rows.map((w) => [w.slug, w]));
    if (!bySlug.has(sourceSlug)) return;

    const currentHome = homeWorks.map((w) => w.slug);
    const currentOther = otherWorks.map((w) => w.slug);

    if (targetGroup === "home") {
      const fromHome = currentHome.includes(sourceSlug);
      if (fromHome) {
        const filtered = currentHome.filter((slug) => slug !== sourceSlug);
        if (targetSlug && filtered.includes(targetSlug)) {
          const pos = filtered.indexOf(targetSlug);
          filtered.splice(pos, 0, sourceSlug);
        } else {
          filtered.push(sourceSlug);
        }
        currentHome.splice(0, currentHome.length, ...filtered);
      } else {
        const otherFiltered = currentOther.filter((slug) => slug !== sourceSlug);
        currentOther.splice(0, currentOther.length, ...otherFiltered);

        if (targetSlug && currentHome.includes(targetSlug)) {
          const targetPos = currentHome.indexOf(targetSlug);
          if (currentHome.length >= 4) {
            currentHome.splice(targetPos, 1, sourceSlug);
            currentOther.unshift(targetSlug);
          } else {
            currentHome.splice(targetPos, 0, sourceSlug);
          }
        } else {
          if (currentHome.length >= 4) {
            const demoted = currentHome.pop();
            if (demoted) currentOther.unshift(demoted);
          }
          currentHome.push(sourceSlug);
        }
      }
    } else {
      const homeFiltered = currentHome.filter((slug) => slug !== sourceSlug);
      const otherFiltered = currentOther.filter((slug) => slug !== sourceSlug);
      if (targetSlug && otherFiltered.includes(targetSlug)) {
        const pos = otherFiltered.indexOf(targetSlug);
        otherFiltered.splice(pos, 0, sourceSlug);
      } else {
        otherFiltered.unshift(sourceSlug);
      }
      currentHome.splice(0, currentHome.length, ...homeFiltered);
      currentOther.splice(0, currentOther.length, ...otherFiltered);
    }

    const nextRows: Work[] = [
      ...currentHome.map((slug) => ({ ...bySlug.get(slug)!, featured: true })),
      ...currentOther.map((slug) => ({ ...bySlug.get(slug)!, featured: false })),
    ];

    onChange(nextRows);
    const nextIdx = nextRows.findIndex((item) => item.slug === sourceSlug);
    if (nextIdx >= 0) setIndex(nextIdx);
  }

  function clearDrag() {
    setDragSlug(null);
    setDropZone(null);
    setDropTargetSlug(null);
  }

  function renderWorkTile(item: Work, group: "home" | "other") {
    const isSelected = item.slug === row.slug;
    const isDragging = dragSlug === item.slug;
    const isTarget = dropTargetSlug === item.slug && dragSlug !== item.slug;
    const itemIdx = rows.findIndex((w) => w.slug === item.slug);
    return (
      <div
        key={item.slug}
        draggable
        onDragStart={(event) => {
          setDragSlug(item.slug);
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", item.slug);
        }}
        onDragEnd={clearDrag}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setDropZone(group);
          setDropTargetSlug(item.slug);
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const source = dragSlug || event.dataTransfer.getData("text/plain");
          if (source) moveWork(source, group, item.slug);
          clearDrag();
        }}
        className={`group flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm transition ${
          isSelected
            ? "border-sage bg-sage text-white shadow-sm"
            : "border-line bg-paper text-ink hover:border-umber/40"
        } ${isDragging ? "opacity-45" : ""} ${isTarget ? "ring-2 ring-umber" : ""}`}
      >
        <GripVertical
          className={`size-4 shrink-0 cursor-grab active:cursor-grabbing ${isSelected ? "text-white/80" : "text-muted"}`}
          aria-hidden
        />
        <button
          type="button"
          className="min-w-0 flex-1 text-start"
          onClick={() => {
            if (itemIdx >= 0) setIndex(itemIdx);
          }}
        >
          <p className="truncate font-bold">{item.title[lang] || tx("بدون عنوان", "Untitled")}</p>
          <p className={`text-[11px] ${isSelected ? "text-white/80" : "text-muted"}`}>{item.year}</p>
        </button>
        <button
          type="button"
          title={
            group === "home"
              ? tx("نقل إلى باقي المؤلفات", "Move to remaining works")
              : tx("إضافة إلى كتب في الرئيسية", "Move to home books")
          }
          className={`shrink-0 rounded-xl p-1.5 transition ${
            isSelected ? "hover:bg-white/15 text-white" : "text-muted hover:bg-canvas hover:text-ink"
          }`}
          onClick={(event) => {
            event.stopPropagation();
            moveWork(item.slug, group === "home" ? "other" : "home");
          }}
        >
          <ArrowLeftRight className="size-3.5" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[20rem_1fr]">
      <div className="grid content-start gap-4">
        <button type="button" className="pill pill-quiet w-full" onClick={onAdd}>
          <Plus className="size-4" aria-hidden />
          {tx("إضافة مؤلَّف جديد", "Add new work")}
        </button>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDropZone("home");
            setDropTargetSlug(null);
          }}
          onDragLeave={() => {
            setDropZone((prev) => (prev === "home" ? null : prev));
          }}
          onDrop={(event) => {
            event.preventDefault();
            const source = dragSlug || event.dataTransfer.getData("text/plain");
            if (source) moveWork(source, "home");
            clearDrag();
          }}
          className={`card grid gap-2.5 p-3.5 transition ${
            dropZone === "home" ? "border-umber bg-umber/5 ring-2 ring-umber/30" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-umber">{tx("كتب في الرئيسية", "Books on Home")}</h3>
            <span className="chip !py-0.5 !text-[11px]" dir="ltr">
              {homeWorks.length} / 4
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            {tx(
              "اسحب وأفلت الكتب هنا أو بدّلها مع القسم الآخر لعرض حتى 4 كتب في الصفحة الرئيسية.",
              "Drag & drop up to 4 books here to display them on the home page.",
            )}
          </p>
          <div className="grid gap-2">
            {homeWorks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
                {tx("اسحب كتاباً إلى هنا", "Drop a book here")}
              </div>
            ) : (
              homeWorks.map((item) => renderWorkTile(item, "home"))
            )}
          </div>
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDropZone("other");
            setDropTargetSlug(null);
          }}
          onDragLeave={() => {
            setDropZone((prev) => (prev === "other" ? null : prev));
          }}
          onDrop={(event) => {
            event.preventDefault();
            const source = dragSlug || event.dataTransfer.getData("text/plain");
            if (source) moveWork(source, "other");
            clearDrag();
          }}
          className={`card grid gap-2.5 p-3.5 transition ${
            dropZone === "other" ? "border-sage bg-sage/5 ring-2 ring-sage/30" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold">{tx("باقي المؤلفات", "Remaining Works")}</h3>
            <span className="chip !py-0.5 !text-[11px]" dir="ltr">
              {otherWorks.length}
            </span>
          </div>
          <div className="hide-scroll grid max-h-[28rem] gap-2 overflow-y-auto pe-0.5">
            {otherWorks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
                {tx("اسحب كتاباً لإزالته من الرئيسية", "Drop a book to remove from home")}
              </div>
            ) : (
              otherWorks.map((item) => renderWorkTile(item, "other"))
            )}
          </div>
        </div>
      </div>

      <div className="card grid content-start gap-4 p-5">
        <label className="grid gap-1 text-sm font-bold">
          {tx("العنوان العربي", "Arabic title")}
          <input
            className="field"
            value={row.title.ar}
            onChange={(event) => patch({ title: { ...row.title, ar: event.target.value } })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("العنوان الإنجليزي", "English title")}
          <input
            className="field"
            value={row.title.en}
            onChange={(event) => patch({ title: { ...row.title, en: event.target.value } })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("السنة", "Year")}
            <input
              className="field"
              type="number"
              value={row.year}
              onChange={(event) => patch({ year: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("التصنيف", "Shelf")}
            <select
              className="field"
              value={row.category}
              onChange={(event) => patch({ category: event.target.value as WorkCategory })}
            >
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title[lang]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("الناشر — عربي", "Publisher — Arabic")}
          <input
            className="field"
            value={row.publisher.ar}
            onChange={(event) => patch({ publisher: { ...row.publisher, ar: event.target.value } })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("الناشر — إنجليزي", "Publisher — English")}
          <input
            className="field"
            value={row.publisher.en}
            onChange={(event) => patch({ publisher: { ...row.publisher, en: event.target.value } })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("تعريف عربي", "Arabic note")}
          <textarea
            className="field min-h-24"
            value={row.blurb.ar}
            onChange={(event) => patch({ blurb: { ...row.blurb, ar: event.target.value } })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("تعريف إنجليزي", "English note")}
          <textarea
            className="field min-h-24"
            value={row.blurb.en}
            onChange={(event) => patch({ blurb: { ...row.blurb, en: event.target.value } })}
          />
        </label>

        <ImageFrameEditor
          label={tx("صورة غلاف الكتاب", "Book cover image")}
          src={row.cover ?? ""}
          frame={row.coverFrame ?? { x: 50, y: 50, scale: 1, fit: "contain" }}
          aspectClass="aspect-[3/4]"
          onChangeSrc={(cover) => patch({ cover: cover || undefined })}
          onChangeFrame={(coverFrame) => patch({ coverFrame })}
        />

        <label className="grid gap-1 text-sm font-bold">
          {tx("رابط التحميل (نسخة رقمية)", "Download URL (digital copy)")}
          <input
            className="field"
            placeholder="https://…/book.pdf"
            value={row.downloadUrl ?? ""}
            onChange={(event) => patch({ downloadUrl: event.target.value || undefined })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("السعر", "Price")}
            <input
              className="field"
              type="number"
              min={0}
              step={1}
              placeholder="0"
              value={row.price ?? ""}
              onChange={(event) => {
                const v = event.target.value;
                patch({ price: v === "" ? undefined : Number(v) });
              }}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العملة", "Currency")}
            <input
              className="field"
              placeholder="EGP"
              value={row.currency ?? ""}
              onChange={(event) => patch({ currency: event.target.value || undefined })}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("رابط الناشر / شراء خارجي", "Publisher / external buy URL")}
          <input
            className="field"
            value={row.buyUrl ?? ""}
            onChange={(event) => patch({ buyUrl: event.target.value || undefined })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("رابط خارجي إضافي", "Extra external link")}
          <input
            className="field"
            value={row.href ?? ""}
            onChange={(event) => patch({ href: event.target.value || undefined })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={homeSlugSet.has(row.slug)}
            onChange={(event) => moveWork(row.slug, event.target.checked ? "home" : "other")}
          />
          {tx("ضمن قسم «كتب في الرئيسية» (4 كتب كحد أقصى)", "In “Books on Home” (up to 4 books)")}
        </label>
        <button
          type="button"
          className="pill pill-quiet w-fit"
          onClick={() => {
            onChange(rows.filter((item) => item.slug !== row.slug));
            setIndex(0);
          }}
        >
          <Trash2 className="size-4" aria-hidden />
          {tx("حذف هذا العنوان", "Remove this title")}
        </button>
      </div>
    </div>
  );
}

function ArticleEditor({
  rows,
  index,
  setIndex,
  onChange,
  onAdd,
}: {
  rows: Article[];
  index: number;
  setIndex: (n: number) => void;
  onChange: (rows: Article[]) => void;
  onAdd: () => void;
}) {
  const { tx, lang } = useI18n();
  const row = rows[index];
  if (!row) return null;
  function patch(partial: Partial<Article>) {
    onChange(rows.map((item, i) => (i === index ? { ...item, ...partial } : item)));
  }
  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-[16rem_1fr]">
      <Picker titles={rows.map((item) => item.title[lang])} index={index} setIndex={setIndex} onAdd={onAdd} />
      <div className="card grid gap-3 p-5">
        <label className="grid gap-1 text-sm font-bold">
          {tx("العنوان العربي", "Arabic title")}
          <input
            className="field"
            value={row.title.ar}
            onChange={(event) => patch({ title: { ...row.title, ar: event.target.value } })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("العنوان الإنجليزي", "English title")}
          <input
            className="field"
            value={row.title.en}
            onChange={(event) => patch({ title: { ...row.title, en: event.target.value } })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("السنة", "Year")}
            <input
              type="number"
              className="field"
              value={row.year}
              onChange={(event) => patch({ year: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("النوع", "Kind")}
            <select
              className="field"
              value={row.kind}
              onChange={(event) => patch({ kind: event.target.value as Article["kind"] })}
            >
              <option value="archive">{tx("مادة الأرشيف", "Archive essay")}</option>
              <option value="venue">{tx("منشور خارجي", "Published")}</option>
            </select>
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("المتن العربي — فقرة لكل سطر فارغ", "Arabic body — blank line between paragraphs")}
          <textarea
            className="field min-h-40"
            value={row.body.map((part) => part.ar).join("\n\n")}
            onChange={(event) => {
              const ar = event.target.value.split(/\n\n/);
              patch({
                body: ar.map((paragraph, i) => ({ ar: paragraph, en: row.body[i]?.en ?? "" })),
              });
            }}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("المتن الإنجليزي", "English body")}
          <textarea
            className="field min-h-40"
            value={row.body.map((part) => part.en).join("\n\n")}
            onChange={(event) => {
              const en = event.target.value.split(/\n\n/);
              patch({
                body: en.map((paragraph, i) => ({ en: paragraph, ar: row.body[i]?.ar ?? "" })),
              });
            }}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("رابط المصدر الخارجي", "External source URL")}
          <input
            className="field"
            placeholder="https://…"
            value={row.href ?? ""}
            onChange={(event) => patch({ href: event.target.value || undefined })}
          />
        </label>
        <button
          type="button"
          className="pill pill-quiet w-fit"
          onClick={() => {
            onChange(rows.filter((_, i) => i !== index));
            setIndex(0);
          }}
        >
          <Trash2 className="size-4" aria-hidden />
          {tx("حذف المقال", "Remove essay")}
        </button>
      </div>
    </div>
  );
}

function GatheringEditor({
  draft,
  setDraft,
  index,
  setIndex,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
  index: number;
  setIndex: (n: number) => void;
}) {
  const { tx, lang } = useI18n();
  const rows = draft.gatherings;
  const row = rows[index];

  function patch(partial: Partial<Gathering>) {
    setDraft({
      ...draft,
      gatherings: rows.map((item, i) => (i === index ? { ...item, ...partial } : item)),
    });
  }

  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">{tx("الصورة الجانبية لصفحة المؤتمرات", "Gatherings Page Side Image")}</h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              checked={draft.showGatheringsSideImage}
              onChange={(event) => setDraft({ ...draft, showGatheringsSideImage: event.target.checked })}
            />
            {tx("إظهار الصورة الجانبية", "Show side image")}
          </label>
        </div>
        {draft.showGatheringsSideImage && (
          <ImageFrameEditor
            label={tx("الصورة الجانبية", "Side image")}
            src={draft.gatheringsSideImage}
            frame={draft.gatheringsSideImageFrame}
            aspectClass="aspect-[4/5]"
            onChangeSrc={(gatheringsSideImage) => setDraft({ ...draft, gatheringsSideImage })}
            onChangeFrame={(gatheringsSideImageFrame) => setDraft({ ...draft, gatheringsSideImageFrame })}
          />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Picker
          titles={rows.map((item) => item.title[lang])}
          index={index}
          setIndex={setIndex}
          onAdd={() => {
            const next: Gathering = {
              slug: `gathering-${Date.now()}`,
              year: new Date().getFullYear(),
              title: { ar: "مؤتمر أو جائزة جديدة", en: "New gathering or prize" },
              place: { ar: "", en: "" },
              summary: { ar: "", en: "" },
              showImage: true,
            };
            setDraft({ ...draft, gatherings: [next, ...rows] });
            setIndex(0);
          }}
        />
        {row && (
          <div className="card grid gap-4 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-bold">
                {tx("السنة", "Year")}
                <input
                  type="number"
                  className="field"
                  value={row.year}
                  onChange={(event) => patch({ year: Number(event.target.value) })}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("الجهة / المكان — عربي", "Place — Arabic")}
                <input
                  className="field"
                  value={row.place.ar}
                  onChange={(event) => patch({ place: { ...row.place, ar: event.target.value } })}
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-bold">
              {tx("الجهة / المكان — إنجليزي", "Place — English")}
              <input
                className="field"
                value={row.place.en}
                onChange={(event) => patch({ place: { ...row.place, en: event.target.value } })}
              />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("العنوان العربي", "Arabic title")}
              <input
                className="field"
                value={row.title.ar}
                onChange={(event) => patch({ title: { ...row.title, ar: event.target.value } })}
              />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("العنوان الإنجليزي", "English title")}
              <input
                className="field"
                value={row.title.en}
                onChange={(event) => patch({ title: { ...row.title, en: event.target.value } })}
              />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("الملخص العربي", "Arabic summary")}
              <textarea
                className="field min-h-24"
                value={row.summary.ar}
                onChange={(event) => patch({ summary: { ...row.summary, ar: event.target.value } })}
              />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("الملخص الإنجليزي", "English summary")}
              <textarea
                className="field min-h-24"
                value={row.summary.en}
                onChange={(event) => patch({ summary: { ...row.summary, en: event.target.value } })}
              />
            </label>

            <div className="rounded-3xl border border-line bg-canvas/50 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-extrabold">{tx("صورة مستقلة لهذا المؤتمر", "Independent Gathering Image")}</p>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
                  <input
                    type="checkbox"
                    checked={row.showImage !== false}
                    onChange={(event) => patch({ showImage: event.target.checked })}
                  />
                  {tx("إظهار الصورة في صفحة المؤتمرات", "Show image on page")}
                </label>
              </div>
              {row.showImage !== false && (
                <ImageFrameEditor
                  label={tx("صورة المؤتمر", "Gathering image")}
                  src={row.image ?? ""}
                  frame={row.imageFrame}
                  aspectClass="aspect-[4/3]"
                  onChangeSrc={(image) => patch({ image: image || undefined })}
                  onChangeFrame={(imageFrame) => patch({ imageFrame })}
                />
              )}
            </div>

            <button
              type="button"
              className="pill pill-quiet w-fit"
              onClick={() => {
                setDraft({ ...draft, gatherings: rows.filter((_, i) => i !== index) });
                setIndex(0);
              }}
            >
              <Trash2 className="size-4" aria-hidden />
              {tx("حذف المؤتمر", "Remove gathering")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ArchiveTabEditor({
  draft,
  setDraft,
  onGoSection,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
  onGoSection: (section: Section) => void;
}) {
  const { tx } = useI18n();
  const archiveArticleCount = draft.articles.filter((item) => item.kind === "archive").length;

  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">{tx("ملخص الأرشيف والوصول السريع", "Archive Summary & Quick Links")}</h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "إدارة جميع مكونات الأرشيف: صفحة «اسأل الأرشيف»، وقاعدة الحقائق الموثقة، والمؤهلات العلمية، والجوائز المختارة.",
                "Manage all archive resources: the Ask the Archive page, documented facts, academic degrees, and selected awards.",
              )}
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button type="button" className="rounded-2xl border border-line bg-canvas/60 p-3 text-start hover:border-umber/40" onClick={() => onGoSection("works")}>
            <p className="text-2xl font-extrabold text-umber">{draft.works.length}</p>
            <p className="mt-1 text-xs font-bold">{tx("مؤلفات في الأرشيف", "Works in archive")}</p>
          </button>
          <button type="button" className="rounded-2xl border border-line bg-canvas/60 p-3 text-start hover:border-umber/40" onClick={() => onGoSection("articles")}>
            <p className="text-2xl font-extrabold text-umber">{archiveArticleCount}</p>
            <p className="mt-1 text-xs font-bold">{tx("مواد ونصوص أرشيفية", "Archive essays")}</p>
          </button>
          <button type="button" className="rounded-2xl border border-line bg-canvas/60 p-3 text-start hover:border-umber/40" onClick={() => onGoSection("gatherings")}>
            <p className="text-2xl font-extrabold text-umber">{draft.gatherings.length}</p>
            <p className="mt-1 text-xs font-bold">{tx("مؤتمرات وندوات", "Gatherings & prizes")}</p>
          </button>
          <div className="rounded-2xl border border-line bg-canvas/60 p-3">
            <p className="text-2xl font-extrabold text-sage">{draft.awards.length}</p>
            <p className="mt-1 text-xs font-bold">{tx("جوائز موثقة", "Documented awards")}</p>
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("إعدادات صفحة «اسأل الأرشيف»", "“Ask the Archive” Page Settings")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة — عربي", "Badge — Arabic")}
            <input
              className="field"
              value={draft.askSection.badge.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  askSection: {
                    ...draft.askSection,
                    badge: { ...draft.askSection.badge, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة — إنجليزي", "Badge — English")}
            <input
              className="field"
              value={draft.askSection.badge.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  askSection: {
                    ...draft.askSection,
                    badge: { ...draft.askSection.badge, en: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان الرئيسي — عربي", "Title — Arabic")}
            <input
              className="field"
              value={draft.askSection.title.ar}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  askSection: {
                    ...draft.askSection,
                    title: { ...draft.askSection.title, ar: event.target.value },
                  },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("العنوان الرئيسي — إنجليزي", "Title — English")}
            <input
              className="field"
              value={draft.askSection.title.en}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  askSection: {
                    ...draft.askSection,
                    title: { ...draft.askSection.title, en: event.target.value },
                  },
                })
              }
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold">
          {tx("النص التوضيحي — عربي", "Subtitle — Arabic")}
          <textarea
            className="field min-h-20"
            value={draft.askSection.subtitle.ar}
            onChange={(event) =>
              setDraft({
                ...draft,
                askSection: {
                  ...draft.askSection,
                  subtitle: { ...draft.askSection.subtitle, ar: event.target.value },
                },
              })
            }
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {tx("النص التوضيحي — إنجليزي", "Subtitle — English")}
          <textarea
            className="field min-h-20"
            value={draft.askSection.subtitle.en}
            onChange={(event) =>
              setDraft({
                ...draft,
                askSection: {
                  ...draft.askSection,
                  subtitle: { ...draft.askSection.subtitle, en: event.target.value },
                },
              })
            }
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold">{tx("الأسئلة المقترحة — عربي", "Suggested Prompts — Arabic")}</p>
              <button
                type="button"
                className="pill pill-quiet !min-h-8 !px-2.5 !text-xs"
                onClick={() =>
                  setDraft({
                    ...draft,
                    askSection: {
                      ...draft.askSection,
                      prompts: {
                        ...draft.askSection.prompts,
                        ar: [...draft.askSection.prompts.ar, "سؤال جديد"],
                      },
                    },
                  })
                }
              >
                <Plus className="size-3.5" aria-hidden />
                {tx("إضافة", "Add")}
              </button>
            </div>
            {draft.askSection.prompts.ar.map((prompt, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  className="field !py-2 !text-sm"
                  value={prompt}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      askSection: {
                        ...draft.askSection,
                        prompts: {
                          ...draft.askSection.prompts,
                          ar: draft.askSection.prompts.ar.map((p, i) => (i === idx ? event.target.value : p)),
                        },
                      },
                    })
                  }
                />
                <button
                  type="button"
                  className="pill pill-quiet !min-h-9 !px-2.5"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      askSection: {
                        ...draft.askSection,
                        prompts: {
                          ...draft.askSection.prompts,
                          ar: draft.askSection.prompts.ar.filter((_, i) => i !== idx),
                        },
                      },
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>

          <div className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold">{tx("الأسئلة المقترحة — إنجليزي", "Suggested Prompts — English")}</p>
              <button
                type="button"
                className="pill pill-quiet !min-h-8 !px-2.5 !text-xs"
                onClick={() =>
                  setDraft({
                    ...draft,
                    askSection: {
                      ...draft.askSection,
                      prompts: {
                        ...draft.askSection.prompts,
                        en: [...draft.askSection.prompts.en, "New prompt"],
                      },
                    },
                  })
                }
              >
                <Plus className="size-3.5" aria-hidden />
                {tx("إضافة", "Add")}
              </button>
            </div>
            {draft.askSection.prompts.en.map((prompt, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  className="field !py-2 !text-sm"
                  value={prompt}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      askSection: {
                        ...draft.askSection,
                        prompts: {
                          ...draft.askSection.prompts,
                          en: draft.askSection.prompts.en.map((p, i) => (i === idx ? event.target.value : p)),
                        },
                      },
                    })
                  }
                />
                <button
                  type="button"
                  className="pill pill-quiet !min-h-9 !px-2.5"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      askSection: {
                        ...draft.askSection,
                        prompts: {
                          ...draft.askSection.prompts,
                          en: draft.askSection.prompts.en.filter((_, i) => i !== idx),
                        },
                      },
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">{tx("سجل الحقائق الموثقة للأرشيف", "Documented Archive Fact Sheet")}</h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "هذا السجل الموثّق يُستخدم مرجعاً للإجابة عن أسئلة الزوار في صفحة «اسأل الأرشيف».",
                "This verified record is used as the reference when answering questions in “Ask the Archive”.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() => setDraft({ ...draft, archiveFacts: factSheet(draft.works) })}
          >
            <RefreshCw className="size-3.5" aria-hidden />
            {tx("تحديث من قائمة المؤلفات الحالية", "Sync from current works")}
          </button>
        </div>
        <textarea
          className="field min-h-48 text-sm leading-relaxed"
          value={draft.archiveFacts}
          onChange={(event) => setDraft({ ...draft, archiveFacts: event.target.value })}
        />
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">{tx("المؤهلات العلمية في الأرشيف", "Academic Degrees")}</h2>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              setDraft({
                ...draft,
                education: [
                  ...draft.education,
                  {
                    year: String(new Date().getFullYear()),
                    title: { ar: "درجة علمية جديدة", en: "New degree" },
                    detail: { ar: "", en: "" },
                  },
                ],
              })
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tx("إضافة مؤهل", "Add degree")}
          </button>
        </div>
        <div className="grid gap-3">
          {draft.education.map((item, idx) => (
            <div key={idx} className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3.5">
              <div className="grid gap-2 sm:grid-cols-[8rem_1fr_1fr_auto]">
                <input
                  className="field !py-2 !text-sm"
                  placeholder={tx("السنة", "Year")}
                  value={item.year}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((ed, i) => (i === idx ? { ...ed, year: event.target.value } : ed)),
                    })
                  }
                />
                <input
                  className="field !py-2 !text-sm"
                  placeholder={tx("المؤهل — عربي", "Degree — AR")}
                  value={item.title.ar}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((ed, i) =>
                        i === idx ? { ...ed, title: { ...ed.title, ar: event.target.value } } : ed,
                      ),
                    })
                  }
                />
                <input
                  className="field !py-2 !text-sm"
                  placeholder={tx("المؤهل — إنجليزي", "Degree — EN")}
                  value={item.title.en}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((ed, i) =>
                        i === idx ? { ...ed, title: { ...ed.title, en: event.target.value } } : ed,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="pill pill-quiet !min-h-9 !px-3"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      education: draft.education.filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="field !py-2 !text-sm"
                  placeholder={tx("التفاصيل — عربي", "Detail — AR")}
                  value={item.detail.ar}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((ed, i) =>
                        i === idx ? { ...ed, detail: { ...ed.detail, ar: event.target.value } } : ed,
                      ),
                    })
                  }
                />
                <input
                  className="field !py-2 !text-sm"
                  placeholder={tx("التفاصيل — إنجليزي", "Detail — EN")}
                  value={item.detail.en}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((ed, i) =>
                        i === idx ? { ...ed, detail: { ...ed.detail, en: event.target.value } } : ed,
                      ),
                    })
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">{tx("الجوائز المختارة في الأرشيف", "Selected Awards")}</h2>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              setDraft({
                ...draft,
                awards: [
                  ...draft.awards,
                  { year: new Date().getFullYear(), title: { ar: "جائزة جديدة", en: "New award" } },
                ],
              })
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tx("إضافة جائزة", "Add award")}
          </button>
        </div>
        <div className="grid gap-3">
          {draft.awards.map((item, idx) => (
            <div key={idx} className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3 sm:grid-cols-[7rem_1fr_1fr_auto]">
              <input
                type="number"
                className="field !py-2 !text-sm"
                value={item.year}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    awards: draft.awards.map((aw, i) => (i === idx ? { ...aw, year: Number(event.target.value) } : aw)),
                  })
                }
              />
              <input
                className="field !py-2 !text-sm"
                placeholder={tx("اسم الجائزة — عربي", "Award — AR")}
                value={item.title.ar}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    awards: draft.awards.map((aw, i) =>
                      i === idx ? { ...aw, title: { ...aw.title, ar: event.target.value } } : aw,
                    ),
                  })
                }
              />
              <input
                className="field !py-2 !text-sm"
                placeholder={tx("اسم الجائزة — إنجليزي", "Award — EN")}
                value={item.title.en}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    awards: draft.awards.map((aw, i) =>
                      i === idx ? { ...aw, title: { ...aw.title, en: event.target.value } } : aw,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="pill pill-quiet !min-h-9 !px-3"
                onClick={() =>
                  setDraft({
                    ...draft,
                    awards: draft.awards.filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ServiceAndBookingsEditor({
  draft,
  setDraft,
  index,
  setIndex,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
  index: number;
  setIndex: (n: number) => void;
}) {
  const { tx, lang } = useI18n();
  const { token } = useAdminAuth();
  const rows = draft.services;
  const row = rows[index];
  const [bookings, setBookings] = useState<ConsultationBooking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoadingBookings(true);
    try {
      const res = await listConsultations({ data: { token } });
      if (res.ok) setBookings(res.rows);
    } finally {
      setLoadingBookings(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  function patch(partial: Partial<Service>) {
    setDraft({
      ...draft,
      services: rows.map((item, i) => (i === index ? { ...item, ...partial } : item)),
    });
  }

  return (
    <div className="mt-5 grid gap-6">
      <div className="card grid gap-3 p-5">
        <h2 className="text-lg font-extrabold">{tx("إعدادات بريد الاستشارات", "Consultation Email Settings")}</h2>
        <label className="grid gap-1.5 text-sm font-bold">
          {tx("البريد الإلكتروني المعتمد لاستقبال رسائل وطلبات الاستشارة", "Recipient email for consultation bookings")}
          <input
            type="email"
            dir="ltr"
            className="field text-start"
            placeholder="doctor@example.com"
            value={draft.consultationEmail}
            onChange={(event) => setDraft({ ...draft, consultationEmail: event.target.value })}
          />
        </label>
        <p className="text-xs text-muted">
          {tx(
            "احفظ وانشر لتفعيل استقبال الطلبات على هذا البريد وتحديث قيمة الاستشارة الأولى لدى الزوّار.",
            "Save and publish so visitors send consultation requests to this email and see updated fees.",
          )}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Picker
          titles={rows.map((item) => item.title[lang])}
          index={index}
          setIndex={setIndex}
          onAdd={() => {
            const next: Service = {
              slug: `service-${Date.now()}`,
              title: { ar: "استشارة جديدة", en: "New consultation" },
              summary: { ar: "", en: "" },
              firstConsultationFee: 300,
              currency: "EGP",
            };
            setDraft({ ...draft, services: [...rows, next] });
            setIndex(rows.length);
          }}
        />
        {row && (
          <div className="card grid gap-3 p-5">
            <label className="grid gap-1 text-sm font-bold">
              {tx("نوع الاستشارة — عربي", "Service — Arabic")}
              <input
                className="field"
                value={row.title.ar}
                onChange={(event) => patch({ title: { ...row.title, ar: event.target.value } })}
              />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("نوع الاستشارة — إنجليزي", "Service — English")}
              <input
                className="field"
                value={row.title.en}
                onChange={(event) => patch({ title: { ...row.title, en: event.target.value } })}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-bold">
                {tx("قيمة الاستشارة الأولى", "First consultation fee")}
                <input
                  type="number"
                  min={0}
                  step={10}
                  className="field"
                  value={row.firstConsultationFee ?? ""}
                  onChange={(event) => {
                    const val = event.target.value;
                    patch({ firstConsultationFee: val === "" ? undefined : Number(val) });
                  }}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("العملة", "Currency")}
                <input
                  className="field"
                  placeholder="EGP"
                  value={row.currency ?? "EGP"}
                  onChange={(event) => patch({ currency: event.target.value || "EGP" })}
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-bold">
              {tx("الوصف العربي", "Arabic description")}
              <textarea
                className="field min-h-24"
                value={row.summary.ar}
                onChange={(event) => patch({ summary: { ...row.summary, ar: event.target.value } })}
              />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("الوصف الإنجليزي", "English description")}
              <textarea
                className="field min-h-24"
                value={row.summary.en}
                onChange={(event) => patch({ summary: { ...row.summary, en: event.target.value } })}
              />
            </label>
            {rows.length > 1 && (
              <button
                type="button"
                className="pill pill-quiet w-fit"
                onClick={() => {
                  setDraft({ ...draft, services: rows.filter((_, i) => i !== index) });
                  setIndex(0);
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                {tx("حذف هذا المجال", "Remove service")}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">{tx("طلبات حجز الاستشارات الواردة", "Incoming Consultation Bookings")}</h2>
          <button type="button" className="pill pill-quiet !min-h-9 !px-3 !text-xs" onClick={() => void loadBookings()}>
            <RefreshCw className={`size-3.5 ${loadingBookings ? "animate-spin" : ""}`} aria-hidden />
            {tx("تحديث", "Refresh")}
          </button>
        </div>
        {bookings.length === 0 ? (
          <p className="text-sm text-muted">{tx("لا توجد حجوزات مسجلة بعد.", "No consultation bookings yet.")}</p>
        ) : (
          <ul className="grid gap-3">
            {bookings.map((b) => (
              <li key={b.id} className="rounded-3xl border border-line bg-canvas/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip">{b.service_title}</span>
                      <span className="chip">{b.preferred_app}</span>
                      {b.first_fee != null && (
                        <span className="text-xs font-extrabold text-umber">
                          {tx("قيمة الاستشارة الأولى:", "First fee:")} {b.first_fee} {b.currency ?? "EGP"}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 font-extrabold">{b.name}</p>
                    <p className="mt-1 text-xs text-muted">
                      {tx("الموعد:", "Appointment:")} {b.preferred_date} · {b.preferred_time}
                    </p>
                    <p className="mt-1 text-xs text-muted" dir="ltr">
                      {b.email} · Tel: {b.phone} · WhatsApp: {b.whatsapp}
                    </p>
                    {b.notes && <p className="mt-2 text-sm">{b.notes}</p>}
                    {b.recipient_email && (
                      <p className="mt-1 text-xs text-sage">
                        {tx("موجه إلى:", "To:")} {b.recipient_email}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={b.status === "reviewed" ? "pill pill-sage !min-h-8 !px-3 !text-xs" : "pill pill-quiet !min-h-8 !px-3 !text-xs"}
                      onClick={() => {
                        if (!token) return;
                        const nextStatus = b.status === "reviewed" ? "new" : "reviewed";
                        void updateConsultationStatus({ data: { token, id: b.id, status: nextStatus } }).then(() =>
                          void loadBookings(),
                        );
                      }}
                    >
                      <Check className="size-3.5" aria-hidden />
                      {b.status === "reviewed" ? tx("تمت المراجعة", "Reviewed") : tx("تحديد كمقروء", "Mark reviewed")}
                    </button>
                    <button
                      type="button"
                      className="pill pill-quiet !min-h-8 !px-3 !text-xs"
                      onClick={() => {
                        if (!token) return;
                        void deleteConsultation({ data: { token, id: b.id } }).then(() => void loadBookings());
                      }}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function LinksAndOrdersEditor({
  draft,
  setDraft,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
}) {
  const { tx } = useI18n();
  const [orders, setOrders] = useState<PurchaseRequest[]>([]);

  useEffect(() => {
    setOrders(loadOrders());
  }, []);

  return (
    <div className="mt-5 grid gap-6">
      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">{tx("روابط التواصل في التذييل", "Footer Social Links")}</h2>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              setDraft({
                ...draft,
                socials: [
                  ...draft.socials,
                  { id: `link-${Date.now()}`, title: { ar: "رابط جديد", en: "New link" }, href: "https://" },
                ],
              })
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tx("إضافة رابط", "Add link")}
          </button>
        </div>
        <div className="grid gap-3">
          {draft.socials.map((item, idx) => (
            <div key={item.id} className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3 sm:grid-cols-[1fr_1fr_1.5fr_auto]">
              <input
                className="field !py-2 !text-sm"
                placeholder={tx("الاسم عربي", "Arabic label")}
                value={item.title.ar}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    socials: draft.socials.map((s, i) =>
                      i === idx ? { ...s, title: { ...s.title, ar: event.target.value } } : s,
                    ),
                  })
                }
              />
              <input
                className="field !py-2 !text-sm"
                placeholder={tx("الاسم إنجليزي", "English label")}
                value={item.title.en}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    socials: draft.socials.map((s, i) =>
                      i === idx ? { ...s, title: { ...s.title, en: event.target.value } } : s,
                    ),
                  })
                }
              />
              <input
                dir="ltr"
                className="field !py-2 !text-sm text-start"
                placeholder="https://…"
                value={item.href}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    socials: draft.socials.map((s, i) => (i === idx ? { ...s, href: event.target.value } : s)),
                  })
                }
              />
              <button
                type="button"
                className="pill pill-quiet !min-h-9 !px-3"
                onClick={() =>
                  setDraft({
                    ...draft,
                    socials: draft.socials.filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">{tx("طلبات شراء الكتب (محلية)", "Book Purchase Requests")}</h2>
          <div className="flex gap-2">
            <button type="button" className="pill pill-quiet !min-h-9 !px-3 !text-xs" onClick={() => setOrders(loadOrders())}>
              {tx("تحديث", "Refresh")}
            </button>
            <button
              type="button"
              className="pill pill-quiet !min-h-9 !px-3 !text-xs"
              onClick={() => {
                clearOrders();
                setOrders([]);
              }}
            >
              {tx("مسح الكل", "Clear all")}
            </button>
          </div>
        </div>
        {orders.length === 0 ? (
          <p className="text-sm text-muted">{tx("لا توجد طلبات بعد.", "No requests yet.")}</p>
        ) : (
          <ul className="grid gap-3">
            {orders.map((o) => (
              <li key={o.id} className="rounded-3xl border border-line bg-canvas/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold">{o.workTitle}</p>
                    <p className="mt-1 text-sm">
                      <span className="font-bold">{o.name}</span>
                      {" · "}
                      <span className="text-muted">{o.contact}</span>
                    </p>
                    {o.note && <p className="mt-2 text-sm text-muted">{o.note}</p>}
                  </div>
                  <div className="text-end text-sm">
                    {o.price != null && (
                      <p className="font-bold text-umber">
                        {o.price} {o.currency ?? "EGP"}
                      </p>
                    )}
                    <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SeoTabEditor({
  draft,
  setDraft,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
}) {
  const { tx, lang } = useI18n();
  const [kwInputAr, setKwInputAr] = useState("");
  const [kwInputEn, setKwInputEn] = useState("");
  const [topicInputAr, setTopicInputAr] = useState("");
  const [topicInputEn, setTopicInputEn] = useState("");

  const seo = draft.seo;
  const siteUrlDisplay =
    seo.canonicalUrl.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "https://example.com");

  function patchSeo(partial: Partial<SeoConfig>) {
    setDraft({ ...draft, seo: { ...seo, ...partial } });
  }

  function addKeywords(targetLang: "ar" | "en", raw: string) {
    const tokens = raw
      .split(/[,،\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!tokens.length) return;
    const existing = seo.keywords[targetLang];
    const merged = [...existing];
    for (const token of tokens) {
      if (!merged.includes(token)) merged.push(token);
    }
    patchSeo({
      keywords: { ...seo.keywords, [targetLang]: merged },
    });
  }

  function removeKeyword(targetLang: "ar" | "en", word: string) {
    patchSeo({
      keywords: {
        ...seo.keywords,
        [targetLang]: seo.keywords[targetLang].filter((item) => item !== word),
      },
    });
  }

  function addKnowsAbout(targetLang: "ar" | "en", raw: string) {
    const tokens = raw
      .split(/[,،\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!tokens.length) return;
    const existing = seo.schema.knowsAbout[targetLang];
    const merged = [...existing];
    for (const token of tokens) {
      if (!merged.includes(token)) merged.push(token);
    }
    patchSeo({
      schema: {
        ...seo.schema,
        knowsAbout: { ...seo.schema.knowsAbout, [targetLang]: merged },
      },
    });
  }

  const previewTitle = (lang === "ar" ? seo.metaTitle.ar : seo.metaTitle.en) || draft.brand.siteName[lang];
  const previewDesc =
    (lang === "ar" ? seo.metaDescription.ar : seo.metaDescription.en) || draft.brand.ogDescription[lang];
  const titleLen = seo.metaTitle.ar.trim().length;
  const descLen = seo.metaDescription.ar.trim().length;
  const titleStatus =
    titleLen >= 30 && titleLen <= 60
      ? tx("طول مثالي لجوجل", "Optimal length for Google")
      : titleLen < 30
        ? tx("قصير نسبياً (المستحسن 30–60 حرفاً)", "Short (30–60 chars recommended)")
        : tx("طويل وقد يُقتطع في جوجل (المستحسن 30–60 حرفاً)", "May truncate on Google (30–60 recommended)");
  const descStatus =
    descLen >= 120 && descLen <= 165
      ? tx("طول مثالي لجوجل", "Optimal length for Google")
      : descLen < 120
        ? tx("قصير نسبياً (المستحسن 120–160 حرفاً)", "Short (120–160 chars recommended)")
        : tx("طويل وقد يُقتطع في جوجل (المستحسن 120–160 حرفاً)", "May truncate on Google (120–160 recommended)");

  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Search className="size-5 text-umber" aria-hidden />
              {tx("معاينة ظهور الموقع في نتائج بحث جوجل", "Google Search Result Preview (SERP)")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "هذا التبويب خاص بالمشرف فقط ولا يظهر للزوار. التعديلات تحقن مباشرة في وسوم الصفحة، خريطة الموقع، والبيانات المنظمة لجوجل.",
                "Supervisor-only SEO console. Settings populate SSR meta tags, sitemap.xml, robots.txt, and Google Schema.org JSON-LD.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() => patchSeo(seedSeo)}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {tx("استعادة إعدادات SEO الافتراضية", "Reset SEO defaults")}
          </button>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 text-ink shadow-sm">
          <div className="flex items-center gap-2.5 text-xs">
            <img
              src={draft.brand.favicon || "/assets/aistudio/icon_76793ea4.jpg"}
              alt=""
              className="size-6 rounded-full border border-line object-cover"
            />
            <div className="min-w-0">
              <p className="truncate font-bold text-[#202124]">{draft.brand.siteName[lang]}</p>
              <p className="truncate text-[11px] text-[#4d5156]" dir="ltr">
                {siteUrlDisplay}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-lg font-bold leading-snug text-[#1a0dab]">{previewTitle}</p>
          <p className="mt-1 text-sm leading-relaxed text-[#4d5156]">{previewDesc}</p>
          {seo.keywords[lang].length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line/60 pt-2.5">
              {seo.keywords[lang].slice(0, 6).map((kw) => (
                <span key={kw} className="rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-bold text-umber">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("عنوان البحث والوصف التعريفي (Google Snippets)", "Search Title & Meta Description")}</h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            <div className="flex items-center justify-between gap-2">
              <span>{tx("عنوان الصفحة الرئيسية في جوجل — عربي", "Google Title — Arabic")}</span>
              <span className="text-[11px] text-umber" dir="ltr">
                {titleLen} chars
              </span>
            </div>
            <input
              className="field"
              value={seo.metaTitle.ar}
              onChange={(event) => patchSeo({ metaTitle: { ...seo.metaTitle, ar: event.target.value } })}
            />
            <span className="text-[11px] font-normal text-muted">{titleStatus}</span>
          </label>

          <label className="grid gap-1 text-sm font-bold">
            <span>{tx("عنوان الصفحة الرئيسية في جوجل — إنجليزي", "Google Title — English")}</span>
            <input
              className="field"
              value={seo.metaTitle.en}
              onChange={(event) => patchSeo({ metaTitle: { ...seo.metaTitle, en: event.target.value } })}
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("قالب عناوين الصفحات الداخلية — عربي", "Subpage Title Template — AR")}
            <input
              className="field"
              placeholder="{page} — {site}"
              value={seo.titleTemplate.ar}
              onChange={(event) => patchSeo({ titleTemplate: { ...seo.titleTemplate, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("قالب عناوين الصفحات الداخلية — إنجليزي", "Subpage Title Template — EN")}
            <input
              className="field"
              placeholder="{page} — {site}"
              value={seo.titleTemplate.en}
              onChange={(event) => patchSeo({ titleTemplate: { ...seo.titleTemplate, en: event.target.value } })}
            />
          </label>
        </div>

        <label className="grid gap-1 text-sm font-bold">
          <div className="flex items-center justify-between gap-2">
            <span>{tx("الوصف التعريفي في جوجل — عربي", "Meta Description — Arabic")}</span>
            <span className="text-[11px] text-umber" dir="ltr">
              {descLen} chars
            </span>
          </div>
          <textarea
            className="field min-h-20"
            value={seo.metaDescription.ar}
            onChange={(event) =>
              patchSeo({ metaDescription: { ...seo.metaDescription, ar: event.target.value } })
            }
          />
          <span className="text-[11px] font-normal text-muted">{descStatus}</span>
        </label>

        <label className="grid gap-1 text-sm font-bold">
          {tx("الوصف التعريفي في جوجل — إنجليزي", "Meta Description — English")}
          <textarea
            className="field min-h-20"
            value={seo.metaDescription.en}
            onChange={(event) =>
              patchSeo({ metaDescription: { ...seo.metaDescription, en: event.target.value } })
            }
          />
        </label>
      </div>

      <div className="card grid gap-4 p-5">
        <div>
          <h2 className="text-xl font-extrabold">{tx("الكلمات والجمل المفتاحية لتصدر جوجل", "Target Keywords & Search Phrases")}</h2>
          <p className="mt-1 text-xs text-muted">
            {tx(
              "أدخل الكلمات والجمل التي يبحث بها الجمهور في جوجل (افصل بين أكثر من جملة بفاصلة أو أضفها واحدة تلو الأخرى).",
              "Add target keywords and long-tail Google search phrases (comma-separated or one by one).",
            )}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="grid content-start gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
            <p className="text-sm font-extrabold">{tx("الكلمات والجمل المفتاحية — عربي", "Arabic Keywords & Phrases")}</p>
            <div className="flex gap-2">
              <input
                className="field !py-2 !text-sm"
                placeholder={tx("اكتب كلمة أو جملة بحثية…", "Enter Arabic keyword or phrase…")}
                value={kwInputAr}
                onChange={(event) => setKwInputAr(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addKeywords("ar", kwInputAr);
                    setKwInputAr("");
                  }
                }}
              />
              <button
                type="button"
                className="pill pill-primary !min-h-10 shrink-0 !px-4 !text-xs"
                onClick={() => {
                  addKeywords("ar", kwInputAr);
                  setKwInputAr("");
                }}
              >
                <Plus className="size-3.5" aria-hidden />
                {tx("إضافة", "Add")}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {seo.keywords.ar.map((kw) => (
                <span key={kw} className="chip gap-1.5 !py-1">
                  <span>{kw}</span>
                  <button
                    type="button"
                    className="text-muted hover:text-ink"
                    onClick={() => removeKeyword("ar", kw)}
                    aria-label={tx(`حذف ${kw}`, `Remove ${kw}`)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="border-t border-line pt-3">
              <p className="mb-2 text-xs font-bold text-muted">{tx("اقتراحات جوجل السريعة:", "Quick Google suggestions:")}</p>
              <div className="flex flex-wrap gap-1.5">
                {GOOGLE_KEYWORD_SUGGESTIONS.ar
                  .filter((s) => !seo.keywords.ar.includes(s))
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="rounded-full border border-dashed border-umber/40 px-2.5 py-1 text-[11px] font-bold text-umber hover:bg-umber/5"
                      onClick={() => addKeywords("ar", suggestion)}
                    >
                      + {suggestion}
                    </button>
                  ))}
              </div>
            </div>
          </div>

          <div className="grid content-start gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
            <p className="text-sm font-extrabold">{tx("الكلمات والجمل المفتاحية — إنجليزي", "English Keywords & Phrases")}</p>
            <div className="flex gap-2">
              <input
                dir="ltr"
                className="field !py-2 !text-sm text-start"
                placeholder="Type English keyword or phrase…"
                value={kwInputEn}
                onChange={(event) => setKwInputEn(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addKeywords("en", kwInputEn);
                    setKwInputEn("");
                  }
                }}
              />
              <button
                type="button"
                className="pill pill-primary !min-h-10 shrink-0 !px-4 !text-xs"
                onClick={() => {
                  addKeywords("en", kwInputEn);
                  setKwInputEn("");
                }}
              >
                <Plus className="size-3.5" aria-hidden />
                {tx("إضافة", "Add")}
              </button>
            </div>
            <div className="flex flex-wrap gap-2" dir="ltr">
              {seo.keywords.en.map((kw) => (
                <span key={kw} className="chip gap-1.5 !py-1">
                  <span>{kw}</span>
                  <button
                    type="button"
                    className="text-muted hover:text-ink"
                    onClick={() => removeKeyword("en", kw)}
                    aria-label={`Remove ${kw}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="border-t border-line pt-3">
              <p className="mb-2 text-xs font-bold text-muted">{tx("اقتراحات إنجليزية:", "English suggestions:")}</p>
              <div className="flex flex-wrap gap-1.5" dir="ltr">
                {GOOGLE_KEYWORD_SUGGESTIONS.en
                  .filter((s) => !seo.keywords.en.includes(s))
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="rounded-full border border-dashed border-umber/40 px-2.5 py-1 text-[11px] font-bold text-umber hover:bg-umber/5"
                      onClick={() => addKeywords("en", suggestion)}
                    >
                      + {suggestion}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <h2 className="text-xl font-extrabold">{tx("الفهرسة، التحقق من جوجل، وخريطة الموقع", "Google Indexing, Search Console & Sitemap")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("سياسة الزحف والفهرسة (Robots)", "Robots Crawling Policy")}
            <select
              className="field"
              value={seo.robots}
              onChange={(event) => patchSeo({ robots: event.target.value as SeoConfig["robots"] })}
            >
              <option value="index, follow">{tx("فهرسة وتتبع الروابط (index, follow) — موصى به", "index, follow (Recommended)")}</option>
              <option value="index, nofollow">{tx("فهرسة دون تتبع الروابط (index, nofollow)", "index, nofollow")}</option>
              <option value="noindex, follow">{tx("منع الفهرسة مع تتبع الروابط (noindex, follow)", "noindex, follow")}</option>
              <option value="noindex, nofollow">{tx("إخفاء الموقع عن محركات البحث (noindex, nofollow)", "noindex, nofollow")}</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("النطاق الرسمي الموثّق (Canonical Base URL)", "Canonical Base URL")}
            <input
              dir="ltr"
              className="field text-start"
              placeholder="https://drmoussa.com"
              value={seo.canonicalUrl}
              onChange={(event) => patchSeo({ canonicalUrl: event.target.value })}
            />
          </label>
        </div>

        <label className="grid gap-1 text-sm font-bold">
          {tx("رمز التحقق في Google Search Console (meta google-site-verification)", "Google Search Console Verification Code")}
          <input
            dir="ltr"
            className="field text-start"
            placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            value={seo.googleSiteVerification}
            onChange={(event) => patchSeo({ googleSiteVerification: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
          <div>
            <p className="text-sm font-extrabold">{tx("ملفات الزحف التلقائية لمحرك بحث جوجل", "Automatic Google Crawler Endpoints")}</p>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "يتم تحديث خريطة الموقع تلقائياً بجميع صفحات الكتب والمقالات، وتُستثنى لوحة التحكم وصفحة الدخول من الفهرسة.",
                "sitemap.xml automatically includes all works and articles, while /studio and /login stay noindex.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="pill pill-quiet !min-h-9 !px-3 !text-xs">
              <ExternalLink className="size-3.5" aria-hidden />
              sitemap.xml
            </a>
            <a href="/robots.txt" target="_blank" rel="noreferrer" className="pill pill-quiet !min-h-9 !px-3 !text-xs">
              <ExternalLink className="size-3.5" aria-hidden />
              robots.txt
            </a>
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">{tx("البيانات المنظمة لجوجل (Schema.org JSON-LD)", "Google Structured Data (Rich Results)")}</h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "تساعد جوجل على فهم هوية الكاتب، مؤهلاته، مؤلفاته، وروابطه الرسمية لبناء بطاقة المعرفة.",
                "Helps Google build a Knowledge Graph entity for the author, books, and official links.",
              )}
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              checked={seo.schema.enabled}
              onChange={(event) => patchSeo({ schema: { ...seo.schema, enabled: event.target.checked } })}
            />
            {tx("تفعيل Schema.org", "Enable JSON-LD")}
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("الاسم الكامل في Schema — عربي", "Person Name — AR")}
            <input
              className="field"
              value={seo.schema.personName.ar}
              onChange={(event) =>
                patchSeo({
                  schema: { ...seo.schema, personName: { ...seo.schema.personName, ar: event.target.value } },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الاسم الكامل في Schema — إنجليزي", "Person Name — EN")}
            <input
              className="field"
              value={seo.schema.personName.en}
              onChange={(event) =>
                patchSeo({
                  schema: { ...seo.schema, personName: { ...seo.schema.personName, en: event.target.value } },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الصفة المهنية — عربي", "Job Title — AR")}
            <input
              className="field"
              value={seo.schema.jobTitle.ar}
              onChange={(event) =>
                patchSeo({
                  schema: { ...seo.schema, jobTitle: { ...seo.schema.jobTitle, ar: event.target.value } },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الصفة المهنية — إنجليزي", "Job Title — EN")}
            <input
              className="field"
              value={seo.schema.jobTitle.en}
              onChange={(event) =>
                patchSeo({
                  schema: { ...seo.schema, jobTitle: { ...seo.schema.jobTitle, en: event.target.value } },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("المدينة / المحافظة — عربي", "Locality — AR")}
            <input
              className="field"
              value={seo.schema.locality.ar}
              onChange={(event) =>
                patchSeo({
                  schema: { ...seo.schema, locality: { ...seo.schema.locality, ar: event.target.value } },
                })
              }
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الدولة — عربي", "Country — AR")}
            <input
              className="field"
              value={seo.schema.country.ar}
              onChange={(event) =>
                patchSeo({
                  schema: { ...seo.schema, country: { ...seo.schema.country, ar: event.target.value } },
                })
              }
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3.5">
            <p className="text-xs font-extrabold">{tx("مجالات التخصص في جوجل (knowsAbout) — عربي", "Expertise Topics — AR")}</p>
            <div className="flex gap-2">
              <input
                className="field !py-2 !text-sm"
                placeholder={tx("تخصص جديد…", "New topic…")}
                value={topicInputAr}
                onChange={(event) => setTopicInputAr(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addKnowsAbout("ar", topicInputAr);
                    setTopicInputAr("");
                  }
                }}
              />
              <button
                type="button"
                className="pill pill-quiet !min-h-9 shrink-0 !px-3 !text-xs"
                onClick={() => {
                  addKnowsAbout("ar", topicInputAr);
                  setTopicInputAr("");
                }}
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {seo.schema.knowsAbout.ar.map((topic) => (
                <span key={topic} className="chip gap-1 !py-0.5 !text-xs">
                  <span>{topic}</span>
                  <button
                    type="button"
                    onClick={() =>
                      patchSeo({
                        schema: {
                          ...seo.schema,
                          knowsAbout: {
                            ...seo.schema.knowsAbout,
                            ar: seo.schema.knowsAbout.ar.filter((item) => item !== topic),
                          },
                        },
                      })
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-2 rounded-2xl border border-line bg-canvas/60 p-3.5">
            <p className="text-xs font-extrabold">{tx("مجالات التخصص في جوجل (knowsAbout) — إنجليزي", "Expertise Topics — EN")}</p>
            <div className="flex gap-2">
              <input
                dir="ltr"
                className="field !py-2 !text-sm text-start"
                placeholder="New topic…"
                value={topicInputEn}
                onChange={(event) => setTopicInputEn(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addKnowsAbout("en", topicInputEn);
                    setTopicInputEn("");
                  }
                }}
              />
              <button
                type="button"
                className="pill pill-quiet !min-h-9 shrink-0 !px-3 !text-xs"
                onClick={() => {
                  addKnowsAbout("en", topicInputEn);
                  setTopicInputEn("");
                }}
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5" dir="ltr">
              {seo.schema.knowsAbout.en.map((topic) => (
                <span key={topic} className="chip gap-1 !py-0.5 !text-xs">
                  <span>{topic}</span>
                  <button
                    type="button"
                    onClick={() =>
                      patchSeo({
                        schema: {
                          ...seo.schema,
                          knowsAbout: {
                            ...seo.schema.knowsAbout,
                            en: seo.schema.knowsAbout.en.filter((item) => item !== topic),
                          },
                        },
                      })
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function IdentityTabEditor({
  draft,
  setDraft,
}: {
  draft: ArchiveView;
  setDraft: (next: ArchiveView) => void;
}) {
  const { tx, lang } = useI18n();
  const brand = draft.brand;

  function patchBrand(partial: Partial<BrandIdentity>) {
    setDraft({ ...draft, brand: { ...brand, ...partial } });
  }

  function patchColors(partial: Partial<ThemeColors>) {
    setDraft({
      ...draft,
      brand: {
        ...brand,
        colors: { ...brand.colors, ...partial },
      },
    });
  }

  const colorFields: { key: keyof ThemeColors; ar: string; en: string }[] = [
    { key: "primary", ar: "اللون الرئيسي (الأزرار والتمييز)", en: "Primary Accent" },
    { key: "secondary", ar: "اللون الثانوي", en: "Secondary Accent" },
    { key: "canvas", ar: "لون خلفية الموقع", en: "Canvas Background" },
    { key: "paper", ar: "لون خلفية البطاقات", en: "Card Surface" },
    { key: "ink", ar: "لون النص الأساسي", en: "Primary Ink" },
    { key: "muted", ar: "لون النص الفرعي", en: "Muted Text" },
    { key: "line", ar: "لون الحدود والفواصل", en: "Borders & Lines" },
  ];

  const shareHost =
    draft.seo.canonicalUrl.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "") ||
    (typeof window !== "undefined" ? window.location.host : "drmoussa.com");

  return (
    <div className="mt-5 grid gap-5">
      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Globe className="size-5 text-umber" aria-hidden />
              {tx("اسم الموقع والهوية النصية", "Site Name & Brand Text")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "يظهر في القائمة الجانبية، الشريط العلوي، التذييل، وفي بطاقات التواصل الاجتماعي.",
                "Shown across the sidebar, header, footer, and social share metadata.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() => patchBrand(seedBrand)}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {tx("استعادة الهوية الأصلية", "Reset identity")}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("اسم الموقع — عربي", "Site Name — Arabic")}
            <input
              className="field"
              value={brand.siteName.ar}
              onChange={(event) => patchBrand({ siteName: { ...brand.siteName, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("اسم الموقع — إنجليزي", "Site Name — English")}
            <input
              className="field"
              value={brand.siteName.en}
              onChange={(event) => patchBrand({ siteName: { ...brand.siteName, en: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة العلوية — عربي", "Top Badge — Arabic")}
            <input
              className="field"
              value={brand.siteBadge.ar}
              onChange={(event) => patchBrand({ siteBadge: { ...brand.siteBadge, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الشارة العلوية — إنجليزي", "Top Badge — English")}
            <input
              className="field"
              value={brand.siteBadge.en}
              onChange={(event) => patchBrand({ siteBadge: { ...brand.siteBadge, en: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الوصف المختصر أسفل الاسم — عربي", "Tagline — Arabic")}
            <input
              className="field"
              value={brand.siteTagline.ar}
              onChange={(event) => patchBrand({ siteTagline: { ...brand.siteTagline, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("الوصف المختصر أسفل الاسم — إنجليزي", "Tagline — English")}
            <input
              className="field"
              value={brand.siteTagline.en}
              onChange={(event) => patchBrand({ siteTagline: { ...brand.siteTagline, en: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("عنوان الشريط العلوي — عربي", "Top Bar Title — Arabic")}
            <input
              className="field"
              value={brand.headerLabel.ar}
              onChange={(event) => patchBrand({ headerLabel: { ...brand.headerLabel, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("عنوان الشريط العلوي — إنجليزي", "Top Bar Title — English")}
            <input
              className="field"
              value={brand.headerLabel.en}
              onChange={(event) => patchBrand({ headerLabel: { ...brand.headerLabel, en: event.target.value } })}
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            {tx("النص التعريفي في التذييل — عربي", "Footer Note — Arabic")}
            <textarea
              className="field min-h-20"
              value={brand.footerNote.ar}
              onChange={(event) => patchBrand({ footerNote: { ...brand.footerNote, ar: event.target.value } })}
            />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            {tx("النص التعريفي في التذييل — إنجليزي", "Footer Note — English")}
            <textarea
              className="field min-h-20"
              value={brand.footerNote.en}
              onChange={(event) => patchBrand({ footerNote: { ...brand.footerNote, en: event.target.value } })}
            />
          </label>
        </div>

        <div className="rounded-2xl border border-line bg-canvas/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold">{tx("شعار اختياري بجانب اسم الموقع", "Optional Header Brand Logo")}</p>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={Boolean(brand.showLogoInHeader)}
                onChange={(event) => patchBrand({ showLogoInHeader: event.target.checked })}
              />
              {tx("إظهار الشعار في القائمة", "Show logo in header")}
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {brand.logoUrl ? (
              <img
                src={brand.logoUrl}
                alt={brand.siteName[lang]}
                className="size-12 rounded-full border border-line object-cover"
              />
            ) : (
              <div className="flex size-12 items-center justify-center rounded-full border border-dashed border-line text-xs text-muted">
                Logo
              </div>
            )}
            <label className="pill pill-quiet !min-h-9 !cursor-pointer !px-3 !text-xs">
              <Upload className="size-3.5" aria-hidden />
              {tx("رفع شعار", "Upload logo")}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void resizeImageFile(file, 256)
                    .then((logoUrl) => patchBrand({ logoUrl, showLogoInHeader: true }))
                    .catch(() => undefined);
                }}
              />
            </label>
            <input
              dir="ltr"
              className="field !w-64 !py-2 !text-sm text-start"
              placeholder="/assets/aistudio/icon_76793ea4.jpg"
              value={brand.logoUrl?.startsWith("data:") ? "" : brand.logoUrl ?? ""}
              onChange={(event) => patchBrand({ logoUrl: event.target.value })}
            />
            {brand.logoUrl && (
              <button
                type="button"
                className="pill pill-quiet !min-h-9 !px-3 !text-xs"
                onClick={() => patchBrand({ logoUrl: "", showLogoInHeader: false })}
              >
                {tx("إزالة", "Clear")}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Share2 className="size-5 text-umber" aria-hidden />
              {tx("«الصورة المعبرة» عند مشاركة الرابط (Open Graph)", "Social Share Preview Image (Open Graph)")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "هذه هي الصورة والعنوان اللذان تقوم منصات التواصل (فيسبوك، واتساب، إكس، تيليجرام، لينكدإن) بعمل Fetch لهما عند وضع رابط الموقع. الأبعاد المثالية 1200×630.",
                "Fetched automatically by Facebook, WhatsApp, X, Telegram & LinkedIn when anyone shares the site link (ideal 1200×630).",
              )}
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="grid gap-3">
            <div className="grid gap-3 rounded-3xl border border-line bg-canvas/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">{tx("الصورة المعبرة للمشاركة (og:image)", "Social Share Image (og:image)")}</p>
                <label className="pill pill-primary !min-h-9 !cursor-pointer !px-3 !text-xs">
                  <Upload className="size-3.5" aria-hidden />
                  {tx("رفع صورة عالية الدقة", "Upload OG Image")}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      void resizeImageFile(file, 1200)
                        .then((ogImage) => patchBrand({ ogImage }))
                        .catch(() => undefined);
                    }}
                  />
                </label>
              </div>
              {brand.ogImage && (
                <div className="overflow-hidden rounded-2xl border border-line bg-paper aspect-[1200/630]">
                  <img
                    src={brand.ogImage}
                    alt={brand.ogImageAlt[lang]}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <label className="grid gap-1 text-xs font-bold text-muted">
                {tx("رابط الصورة المعبرة (أو اختر من صور الموقع بالأسفل)", "OG Image URL (or quick-pick below)")}
                <input
                  dir="ltr"
                  className="field !py-2 !text-sm text-start"
                  placeholder="/dr-mousa-share-card.jpg"
                  value={brand.ogImage.startsWith("data:") ? "" : brand.ogImage}
                  onChange={(event) => patchBrand({ ogImage: event.target.value })}
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { path: "/dr-mousa-share-card.jpg", label: tx("بطاقة المشاركة المعتمدة (1200×630)", "Official Share Card (1200×630)") },
                  { path: "/assets/aistudio/_____________________7faa40db_2K_5bb63d33.png", label: tx("الصورة المرفقة الأصلية", "Attached Original") },
                  { path: "/portraits/portrait.jpg", label: tx("البورتريه الرئيسي", "Portrait") },
                  { path: "/portraits/office.jpg", label: tx("في المكتب", "Study") },
                  { path: "/portraits/conference.jpg", label: tx("المؤتمرات", "Conference") },
                ].map((opt) => (
                  <button
                    key={opt.path}
                    type="button"
                    className={
                      brand.ogImage === opt.path
                        ? "pill pill-sage !min-h-8 !px-3 !text-xs"
                        : "pill pill-quiet !min-h-8 !px-3 !text-xs"
                    }
                    onClick={() => patchBrand({ ogImage: opt.path })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-bold">
                {tx("عنوان بطاقة المشاركة — عربي", "Share Title — AR")}
                <input
                  className="field"
                  value={brand.ogTitle.ar}
                  onChange={(event) => patchBrand({ ogTitle: { ...brand.ogTitle, ar: event.target.value } })}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("عنوان بطاقة المشاركة — إنجليزي", "Share Title — EN")}
                <input
                  className="field"
                  value={brand.ogTitle.en}
                  onChange={(event) => patchBrand({ ogTitle: { ...brand.ogTitle, en: event.target.value } })}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("وصف بطاقة المشاركة — عربي", "Share Description — AR")}
                <textarea
                  className="field min-h-20"
                  value={brand.ogDescription.ar}
                  onChange={(event) =>
                    patchBrand({ ogDescription: { ...brand.ogDescription, ar: event.target.value } })
                  }
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("وصف بطاقة المشاركة — إنجليزي", "Share Description — EN")}
                <textarea
                  className="field min-h-20"
                  value={brand.ogDescription.en}
                  onChange={(event) =>
                    patchBrand({ ogDescription: { ...brand.ogDescription, en: event.target.value } })
                  }
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("النص البديل للصورة المعبرة — عربي", "OG Image Alt — AR")}
                <input
                  className="field"
                  value={brand.ogImageAlt.ar}
                  onChange={(event) =>
                    patchBrand({ ogImageAlt: { ...brand.ogImageAlt, ar: event.target.value } })
                  }
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                {tx("نمط بطاقة منصة إكس (X / Twitter Card)", "Twitter / X Card Format")}
                <select
                  className="field"
                  value={brand.twitterCard}
                  onChange={(event) =>
                    patchBrand({ twitterCard: event.target.value as BrandIdentity["twitterCard"] })
                  }
                >
                  <option value="summary_large_image">{tx("بطاقة بصورة كبيرة (summary_large_image)", "Large Image Card")}</option>
                  <option value="summary">{tx("بطاقة مصغّرة (summary)", "Compact Summary Card")}</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                {tx("معرّف تطبيق فيسبوك (fb:app_id — اختياري)", "Facebook App ID (fb:app_id — Optional)")}
                <input
                  dir="ltr"
                  inputMode="numeric"
                  className="field text-start"
                  placeholder={tx("اتركه فارغاً إذا لم يكن لديك معرّف تطبيق فيسبوك", "Leave empty if you do not have a Facebook App ID")}
                  value={brand.fbAppId ?? ""}
                  onChange={(event) => patchBrand({ fbAppId: event.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="grid content-start gap-2 rounded-3xl border border-line bg-canvas/60 p-4">
            <p className="text-xs font-extrabold text-umber">
              {tx("معاينة شكل الرابط عند مشاركته في فيسبوك / واتساب / إكس", "Live Social Link Preview")}
            </p>
            <div className="overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-sm">
              <div className="aspect-[1200/630] bg-canvas">
                {brand.ogImage ? (
                  <img
                    src={brand.ogImage}
                    alt={brand.ogImageAlt[lang]}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="border-t border-line bg-[#f7f7f7] p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#606770]" dir="ltr">
                  {shareHost}
                </p>
                <p className="mt-1 line-clamp-2 text-sm font-extrabold text-[#1c1e21]">
                  {brand.ogTitle[lang] || draft.seo.metaTitle[lang]}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-[#606770]">
                  {brand.ogDescription[lang] || draft.seo.metaDescription[lang]}
                </p>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              {tx(
                "بعد الضغط على «حفظ ونشر للزوّار»، تقوم المنصات بعمل Fetch مباشر للصورة المعبرة عبر مسار السيرفر القياسي.",
                "After saving & publishing, social platforms fetch this exact image directly from SSR metadata.",
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">{tx("أيقونة الموقع (Favicon & App Icon)", "Site Icon (Favicon & Apple Touch Icon)")}</h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "تظهر في تبويب المتصفح، المفضلة، شاشات الهواتف، وبجوار اسم الموقع في نتائج بحث جوجل.",
                "Displayed in browser tabs, bookmarks, home screen shortcuts, and Google search results.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() =>
              patchBrand({
                favicon: "/assets/aistudio/icon_76793ea4.jpg",
                appleTouchIcon: "/assets/aistudio/icon_76793ea4.jpg",
              })
            }
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {tx("استعادة الأيقونة الافتراضية", "Restore default icon")}
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
            <div className="flex items-center gap-3">
              <img
                src={brand.favicon || "/assets/aistudio/icon_76793ea4.jpg"}
                alt="Favicon preview"
                className="size-14 rounded-2xl border border-line object-cover shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">{tx("أيقونة تبويب المتصفح", "Browser Tab Icon")}</p>
                <div className="mt-1 inline-flex max-w-full items-center gap-2 rounded-t-xl border border-line bg-white px-3 py-1 text-xs text-ink">
                  <img
                    src={brand.favicon || "/assets/aistudio/icon_76793ea4.jpg"}
                    alt=""
                    className="size-3.5 rounded-sm object-cover"
                  />
                  <span className="truncate font-bold">{brand.siteName[lang]}</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="pill pill-quiet !min-h-9 !cursor-pointer !px-3 !text-xs">
                <Upload className="size-3.5" aria-hidden />
                {tx("رفع أيقونة جديدة", "Upload favicon")}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void resizeImageFile(file, 256)
                      .then((favicon) => patchBrand({ favicon, appleTouchIcon: favicon }))
                      .catch(() => undefined);
                  }}
                />
              </label>
              <input
                dir="ltr"
                className="field !py-2 !text-sm text-start"
                placeholder="/assets/aistudio/icon_76793ea4.jpg"
                value={brand.favicon.startsWith("data:") ? "" : brand.favicon}
                onChange={(event) => patchBrand({ favicon: event.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
            <div className="flex items-center gap-3">
              <img
                src={brand.appleTouchIcon || brand.favicon || "/assets/aistudio/icon_76793ea4.jpg"}
                alt="Apple Touch Icon"
                className="size-14 rounded-[1rem] border border-line object-cover shadow-sm"
              />
              <div>
                <p className="text-sm font-extrabold">{tx("أيقونة الهاتف (Apple Touch / PWA)", "Mobile Shortcut Icon")}</p>
                <p className="text-xs text-muted">{tx("تُستخدم عند إضافة الموقع للشاشة الرئيسية", "Used when saved to phone home screen")}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="pill pill-quiet !min-h-9 !cursor-pointer !px-3 !text-xs">
                <Upload className="size-3.5" aria-hidden />
                {tx("رفع أيقونة الهاتف", "Upload mobile icon")}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void resizeImageFile(file, 512)
                      .then((appleTouchIcon) => patchBrand({ appleTouchIcon }))
                      .catch(() => undefined);
                  }}
                />
              </label>
              <input
                dir="ltr"
                className="field !py-2 !text-sm text-start"
                placeholder="/assets/aistudio/icon_76793ea4.jpg"
                value={brand.appleTouchIcon.startsWith("data:") ? "" : brand.appleTouchIcon}
                onChange={(event) => patchBrand({ appleTouchIcon: event.target.value })}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Palette className="size-5 text-umber" aria-hidden />
              {tx("السمات اللونية ونمط التصميم", "Color Themes & Surface Style")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {tx(
                "اختر لوحة ألوان جاهزة بضغطة واحدة أو خصّص كل لون بدقة. تنطبق الألوان فوراً على كامل صفحات الموقع.",
                "Pick a curated palette in one click or fine-tune each CSS token across all pages.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="pill pill-quiet !min-h-9 !px-3 !text-xs"
            onClick={() => patchBrand({ colors: DEFAULT_THEME_COLORS, themeColor: DEFAULT_THEME_COLORS.primary, cardRadius: "rounded" })}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {tx("استعادة الألوان الافتراضية", "Reset default colors")}
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {THEME_PRESETS.map((preset) => {
            const active =
              preset.colors.primary.toLowerCase() === brand.colors.primary.toLowerCase() &&
              preset.colors.canvas.toLowerCase() === brand.colors.canvas.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  patchBrand({
                    colors: preset.colors,
                    themeColor: preset.colors.primary,
                  })
                }
                className={`grid gap-2 rounded-2xl border p-3 text-start transition ${
                  active ? "border-umber bg-umber/5 ring-2 ring-umber/30" : "border-line bg-paper hover:border-umber/40"
                }`}
              >
                <div className="flex gap-1.5">
                  <span className="size-5 rounded-full border border-black/10" style={{ backgroundColor: preset.colors.primary }} />
                  <span className="size-5 rounded-full border border-black/10" style={{ backgroundColor: preset.colors.secondary }} />
                  <span className="size-5 rounded-full border border-black/10" style={{ backgroundColor: preset.colors.canvas }} />
                  <span className="size-5 rounded-full border border-black/10" style={{ backgroundColor: preset.colors.paper }} />
                </div>
                <p className="text-xs font-extrabold">{preset.title[lang]}</p>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {colorFields.map((item) => (
            <label key={item.key} className="grid gap-1.5 rounded-2xl border border-line bg-canvas/60 p-3 text-xs font-bold">
              <span>{tx(item.ar, item.en)}</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={brand.colors[item.key]}
                  onChange={(event) => patchColors({ [item.key]: event.target.value })}
                  className="h-9 w-11 cursor-pointer rounded-xl border border-line bg-transparent p-0.5"
                />
                <input
                  dir="ltr"
                  className="field !py-1.5 !text-xs text-start font-mono"
                  value={brand.colors[item.key]}
                  onChange={(event) => patchColors({ [item.key]: event.target.value })}
                />
              </div>
            </label>
          ))}

          <label className="grid gap-1.5 rounded-2xl border border-line bg-canvas/60 p-3 text-xs font-bold">
            <span>{tx("لون شريط المتصفح (theme-color)", "Browser Theme Color")}</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={brand.themeColor || brand.colors.primary}
                onChange={(event) => patchBrand({ themeColor: event.target.value })}
                className="h-9 w-11 cursor-pointer rounded-xl border border-line bg-transparent p-0.5"
              />
              <input
                dir="ltr"
                className="field !py-1.5 !text-xs text-start font-mono"
                value={brand.themeColor || brand.colors.primary}
                onChange={(event) => patchBrand({ themeColor: event.target.value })}
              />
            </div>
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
          <div className="grid content-start gap-2 rounded-2xl border border-line bg-canvas/60 p-4">
            <p className="text-sm font-extrabold">{tx("انحناء البطاقات والحواف", "Card Corner Style")}</p>
            {(
              [
                { id: "rounded", ar: "ناعم مستدير (الافتراضي)", en: "Soft Rounded (Default)" },
                { id: "classic", ar: "كلاسيكي متوازن", en: "Classic Balanced" },
                { id: "sharp", ar: "رسمي حاد الحواف", en: "Editorial Crisp" },
              ] as const
            ).map((opt) => (
              <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="radio"
                  name="card-radius"
                  checked={brand.cardRadius === opt.id}
                  onChange={() => patchBrand({ cardRadius: opt.id })}
                />
                {tx(opt.ar, opt.en)}
              </label>
            ))}
          </div>

          <div
            className="grid gap-3 border p-5 transition"
            style={{
              backgroundColor: brand.colors.canvas,
              borderColor: brand.colors.line,
              color: brand.colors.ink,
              borderRadius:
                brand.cardRadius === "sharp" ? "0.5rem" : brand.cardRadius === "classic" ? "1.1rem" : "1.75rem",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="rounded-full border px-3 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: brand.colors.paper,
                  borderColor: brand.colors.line,
                  color: brand.colors.primary,
                }}
              >
                {brand.siteBadge[lang]}
              </span>
              <span className="text-xs font-bold" style={{ color: brand.colors.muted }}>
                {tx("معاينة فورية للسمة", "Live Theme Preview")}
              </span>
            </div>
            <div
              className="border p-4"
              style={{
                backgroundColor: brand.colors.paper,
                borderColor: brand.colors.line,
                borderRadius:
                  brand.cardRadius === "sharp" ? "0.4rem" : brand.cardRadius === "classic" ? "0.85rem" : "1.25rem",
              }}
            >
              <p className="text-lg font-extrabold">{brand.siteName[lang]}</p>
              <p className="mt-1 text-xs" style={{ color: brand.colors.muted }}>
                {brand.siteTagline[lang]}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span
                  className="rounded-full px-4 py-1.5 text-xs font-bold"
                  style={{ backgroundColor: brand.colors.primary, color: brand.colors.paper }}
                >
                  {tx("زر رئيسي", "Primary CTA")}
                </span>
                <span
                  className="rounded-full px-4 py-1.5 text-xs font-bold"
                  style={{ backgroundColor: brand.colors.secondary, color: brand.colors.paper }}
                >
                  {tx("زر ثانوي", "Secondary CTA")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const PREVIEW_ROUTES = [
  { path: "/", ar: "الرئيسية", en: "Home" },
  { path: "/about", ar: "السيرة", en: "Biography" },
  { path: "/works", ar: "المؤلفات", en: "Works" },
  { path: "/articles", ar: "المقالات", en: "Essays" },
  { path: "/gatherings", ar: "المؤتمرات", en: "Gatherings" },
  { path: "/consult", ar: "الاستشارات", en: "Consultations" },
  { path: "/ask", ar: "اسأل الأرشيف", en: "Ask Archive" },
] as const;

function SitePreviewModal({
  initialPath,
  externalRefreshSeq,
  hasUnsaved,
  onSaveAndRefresh,
  onClose,
}: {
  initialPath: string;
  externalRefreshSeq: number;
  hasUnsaved: boolean;
  onSaveAndRefresh: () => void;
  onClose: () => void;
}) {
  const { tx } = useI18n();
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [routePath, setRoutePath] = useState(initialPath || "/");
  const [reloadCount, setReloadCount] = useState(externalRefreshSeq);
  const [loading, setLoading] = useState(true);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 1024, height: 760 });

  useEffect(() => {
    setRoutePath(initialPath || "/");
  }, [initialPath]);

  useEffect(() => {
    setReloadCount(externalRefreshSeq);
    setLoading(true);
  }, [externalRefreshSeq]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function refreshPreview() {
    setLoading(true);
    setReloadCount((n) => n + 1);
  }

  function handleIframeLoad() {
    setLoading(false);
    try {
      const nextPath = iframeRef.current?.contentWindow?.location.pathname;
      if (nextPath && nextPath !== routePath) {
        setRoutePath(nextPath);
      }
    } catch {
      // ignore if cross-origin
    }
  }

  const viewportWidth = device === "mobile" ? 390 : 1280;
  const viewportHeight = device === "mobile" ? 844 : 760;
  const outerWidth = device === "mobile" ? 414 : 1284;
  const outerHeight = device === "mobile" ? 912 : 804;

  const availW = Math.max(280, stageSize.width - 24);
  const availH = Math.max(320, stageSize.height - 24);
  const scale = Math.min(1, availW / outerWidth, availH / outerHeight);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-ink/75 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tx("معاينة الموقع المباشرة", "Live Site Preview")}
      onClick={onClose}
    >
      <div
        className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/85 px-3 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-line bg-paper p-0.5">
              <button
                type="button"
                className={
                  device === "mobile"
                    ? "inline-flex items-center gap-1.5 rounded-full bg-umber px-3 py-1.5 text-xs font-extrabold text-foam"
                    : "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-ink hover:bg-canvas"
                }
                onClick={() => setDevice("mobile")}
              >
                <Smartphone className="size-3.5" aria-hidden />
                {tx("الهاتف (390×844)", "Mobile (390×844)")}
              </button>
              <button
                type="button"
                className={
                  device === "desktop"
                    ? "inline-flex items-center gap-1.5 rounded-full bg-umber px-3 py-1.5 text-xs font-extrabold text-foam"
                    : "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-ink hover:bg-canvas"
                }
                onClick={() => setDevice("desktop")}
              >
                <Monitor className="size-3.5" aria-hidden />
                {tx("الكمبيوتر (1280×760)", "Desktop (1280×760)")}
              </button>
            </div>

            <button
              type="button"
              className="pill pill-quiet !min-h-8 !px-3 !text-xs"
              onClick={refreshPreview}
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />
              {tx("تحديث المعاينة", "Refresh preview")}
            </button>

            {hasUnsaved && (
              <button
                type="button"
                className="pill pill-sage !min-h-8 !px-3 !text-xs"
                onClick={onSaveAndRefresh}
              >
                {tx("حفظ محلي وتحديث المعاينة", "Save locally & refresh")}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="pill pill-quiet !min-h-8 !px-3 !text-xs"
              onClick={onClose}
            >
              <X className="size-3.5" aria-hidden />
              {tx("إغلاق", "Close")}
            </button>
          </div>
        </div>

        <div className="hide-scroll flex items-center gap-1.5 overflow-x-auto border-b border-line bg-paper px-3 py-2 sm:px-5">
          {PREVIEW_ROUTES.map((item) => {
            const active =
              item.path === "/" ? routePath === "/" : routePath.startsWith(item.path);
            return (
              <button
                key={item.path}
                type="button"
                className={
                  active
                    ? "shrink-0 rounded-full bg-sage px-3 py-1 text-xs font-extrabold text-foam"
                    : "shrink-0 rounded-full border border-line bg-canvas/70 px-3 py-1 text-xs font-bold text-ink hover:bg-canvas"
                }
                onClick={() => {
                  setLoading(true);
                  setRoutePath(item.path);
                }}
              >
                {tx(item.ar, item.en)}
              </button>
            );
          })}
          {hasUnsaved && (
            <span className="ms-auto shrink-0 rounded-full border border-umber/30 bg-umber/10 px-2.5 py-0.5 text-[11px] font-bold text-umber">
              {tx("توجد تعديلات غير محفوظة بعد", "Unsaved edits in studio")}
            </span>
          )}
        </div>

        <div
          ref={stageRef}
          className="relative flex flex-1 items-center justify-center overflow-hidden bg-canvas/85 p-3"
        >
          <div
            dir="ltr"
            style={{
              width: Math.round(outerWidth * scale),
              height: Math.round(outerHeight * scale),
            }}
            className="relative shrink-0"
          >
            {device === "mobile" ? (
              <div
                style={{
                  width: outerWidth,
                  height: outerHeight,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
                className="flex flex-col overflow-hidden rounded-[3rem] border-[12px] border-[#1f1b18] bg-[#1f1b18] shadow-2xl"
              >
                <div className="flex h-7 shrink-0 items-center justify-between bg-[#1f1b18] px-6 text-[11px] font-bold text-[#f3eee6]">
                  <span>9:41</span>
                  <span className="h-3.5 w-24 rounded-full bg-black" />
                  <span>5G</span>
                </div>
                <div
                  style={{ width: viewportWidth, height: viewportHeight }}
                  className="relative shrink-0 overflow-hidden rounded-[2rem] bg-canvas"
                >
                  <iframe
                    ref={iframeRef}
                    key={`preview-${reloadCount}`}
                    src={routePath}
                    title={tx("معاينة الهاتف للموقع", "Mobile Site Preview")}
                    onLoad={handleIframeLoad}
                    style={{ width: viewportWidth, height: viewportHeight }}
                    className="block border-0 bg-canvas"
                  />
                </div>
                <div className="flex h-4 shrink-0 items-center justify-center bg-[#1f1b18]">
                  <span className="h-1 w-28 rounded-full bg-[#f3eee6]/45" />
                </div>
              </div>
            ) : (
              <div
                style={{
                  width: outerWidth,
                  height: outerHeight,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
                className="flex flex-col overflow-hidden rounded-2xl border-2 border-[#1f1b18]/20 bg-paper shadow-2xl"
              >
                <div className="flex h-10 shrink-0 items-center justify-between border-b border-line bg-canvas px-4">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-[#e06c5d]" />
                    <span className="size-2.5 rounded-full bg-[#e5b55c]" />
                    <span className="size-2.5 rounded-full bg-[#5cb874]" />
                  </div>
                  <div className="rounded-full border border-line bg-paper px-4 py-0.5 text-xs font-semibold text-muted">
                    {routePath}
                  </div>
                  <span className="text-[11px] font-bold text-muted">1280×760</span>
                </div>
                <div
                  style={{ width: viewportWidth, height: viewportHeight }}
                  className="relative overflow-hidden bg-canvas"
                >
                  <iframe
                    ref={iframeRef}
                    key={`preview-${reloadCount}`}
                    src={routePath}
                    title={tx("معاينة الكمبيوتر للموقع", "Desktop Site Preview")}
                    onLoad={handleIframeLoad}
                    style={{ width: viewportWidth, height: viewportHeight }}
                    className="block border-0 bg-canvas"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


