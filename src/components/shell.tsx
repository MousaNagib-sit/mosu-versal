import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, Feather, Menu, Search, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

const nav = [
  { to: "/", ar: "البداية", en: "Home" },
  { to: "/about", ar: "السيرة", en: "Life" },
  { to: "/works", ar: "المؤلفات", en: "Works" },
  { to: "/articles", ar: "مقالات", en: "Essays" },
  { to: "/gatherings", ar: "مؤتمرات", en: "Gatherings" },
  { to: "/consult", ar: "استشارات", en: "Consult" },
  { to: "/ask", ar: "اسأل الأرشيف", en: "Ask" },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { tx, lang, setLang } = useI18n();
  const { archive } = useCms();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const works = archive.works
      .filter((work) => `${work.title.ar} ${work.title.en}`.toLowerCase().includes(q))
      .slice(0, 6)
      .map((work) => ({
        kind: "work" as const,
        slug: work.slug,
        title: work.title[lang],
        label: tx("كتاب", "Book"),
      }));
    const articles = archive.articles
      .filter((article) => `${article.title.ar} ${article.title.en}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((article) => ({
        kind: "article" as const,
        slug: article.slug,
        title: article.title[lang],
        label: tx("مادة", "Essay"),
      }));
    return [...works, ...articles];
  }, [archive, query, lang, tx]);

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-line bg-paper/80 px-5 py-7 lg:flex">
        <Link to="/" className="block">
          <span className="chip">{tx("أرشيف أدبي", "A literary archive")}</span>
          <span className="display mt-4 block text-2xl font-extrabold leading-tight">
            {tx("موسى نجيب موسى", "Moussa Naguib")}
          </span>
          <span className="mt-2 block text-sm text-muted">
            {tx("قاص · روائي · خدمة اجتماعية", "Fiction · social work")}
          </span>
        </Link>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {nav.map((item) => {
            const active = item.to === "/" ? path === "/" : path.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full px-4 py-2.5 text-sm font-bold ${
                  active ? "bg-umber text-foam" : "text-ink hover:bg-canvas"
                }`}
              >
                {lang === "ar" ? item.ar : item.en}
              </Link>
            );
          })}
        </nav>
        <Link to="/studio" className="pill pill-quiet mt-4 w-full">
          <Feather className="size-4" aria-hidden />
          {tx("استوديو التحرير", "Editorial studio")}
        </Link>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur-md">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <Link to="/" className="min-w-0 flex-1 lg:flex-none">
              <span className="block truncate text-base font-extrabold lg:hidden">
                {tx("موسى نجيب موسى", "Moussa Naguib")}
              </span>
              <span className="hidden text-sm font-bold text-muted lg:block">
                {tx("موقع الدكتور موسى نجيب موسى", "Dr. Moussa Naguib Moussa")}
              </span>
            </Link>
            <button type="button" className="pill pill-quiet" onClick={() => setOpen(true)}>
              <Search className="size-4" aria-hidden />
              {tx("فهرس", "Index")}
            </button>
            <button
              type="button"
              className="pill pill-sage"
              onClick={() => setLang(lang === "ar" ? "en" : "ar")}
            >
              {lang === "ar" ? "EN" : "عربي"}
            </button>
            <Link to="/studio" className="pill pill-quiet hidden sm:inline-flex lg:hidden">
              {tx("تحرير", "Edit")}
            </Link>
          </div>
          <nav className="hide-scroll flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden">
            {nav.map((item) => {
              const active = item.to === "/" ? path === "/" : path.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
                    active ? "bg-umber text-foam" : "bg-paper text-ink border border-line"
                  }`}
                >
                  {lang === "ar" ? item.ar : item.en}
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>

        <footer className="border-t border-line px-4 py-10 sm:px-6">
          <div className="mx-auto flex max-w-5xl flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="display text-2xl font-extrabold">{tx("موسى نجيب موسى", "Moussa Naguib Moussa")}</p>
                <p className="mt-1 max-w-md text-sm text-muted">
                  {tx(
                    "أرشيف تعريفي مبني على السير المنشورة. ليس ناطقاً رسمياً إلا حين ينشر المشرف من الاستوديو.",
                    "An introductory archive drawn from published biographies. It speaks for the studio only after a supervisor publishes.",
                  )}
                </p>
              </div>
              <Link to="/ask" className="pill pill-primary">
                <BookOpen className="size-4" aria-hidden />
                {tx("اسأل الأرشيف", "Ask the archive")}
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2">
              {archive.socials.map((item) => (
                <li key={item.id}>
                  <a className="pill pill-quiet" href={item.href} target="_blank" rel="noreferrer">
                    {item.title[lang]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </footer>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-16 sm:pt-24"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            className="card w-full max-w-lg p-5"
            role="dialog"
            aria-modal="true"
            aria-label={tx("فهرس سريع", "Quick index")}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-extrabold">{tx("تصفح سريع", "Quick browse")}</p>
              <button type="button" className="pill pill-quiet" onClick={() => setOpen(false)}>
                <X className="size-4" aria-hidden />
                {tx("إغلاق", "Close")}
              </button>
            </div>
            <label className="sr-only" htmlFor="index-q">
              {tx("بحث", "Search")}
            </label>
            <input
              id="index-q"
              className="field"
              value={query}
              autoFocus
              placeholder={tx("اسم كتاب أو مادة…", "A title…")}
              onChange={(event) => setQuery(event.target.value)}
            />
            <ul className="mt-4 flex max-h-80 flex-col gap-2 overflow-auto">
              {query.trim().length < 2 &&
                nav.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="flex items-center gap-2 rounded-3xl px-3 py-3 hover:bg-canvas"
                      onClick={() => setOpen(false)}
                    >
                      <Menu className="size-4 text-sage" aria-hidden />
                      <span className="font-bold">{lang === "ar" ? item.ar : item.en}</span>
                    </Link>
                  </li>
                ))}
              {hits.map((item) => (
                <li key={`${item.kind}-${item.slug}`}>
                  {item.kind === "work" ? (
                    <Link
                      to="/works/$slug"
                      params={{ slug: item.slug }}
                      className="block rounded-3xl px-3 py-3 hover:bg-canvas"
                      onClick={() => setOpen(false)}
                    >
                      <span className="chip">{item.label}</span>
                      <span className="mt-1 block font-bold">{item.title}</span>
                    </Link>
                  ) : (
                    <Link
                      to="/articles/$slug"
                      params={{ slug: item.slug }}
                      className="block rounded-3xl px-3 py-3 hover:bg-canvas"
                      onClick={() => setOpen(false)}
                    >
                      <span className="chip">{item.label}</span>
                      <span className="mt-1 block font-bold">{item.title}</span>
                    </Link>
                  )}
                </li>
              ))}
              {query.trim().length >= 2 && hits.length === 0 && (
                <li className="px-3 py-6 text-sm text-muted">{tx("لا نتائج في الأرشيف.", "Nothing in the archive.")}</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
