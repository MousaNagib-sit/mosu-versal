import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import { categories, categoryTitle, type Work, type WorkCategory } from "@/data/archive";
import { BookCover } from "@/components/book-cover";
import { BuyRequestModal } from "@/components/buy-request";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/works")({ component: WorksPage });

function WorksPage() {
  const { archive } = useCms();
  const { t, tx, lang } = useI18n();
  const [cat, setCat] = useState<WorkCategory | "all">("all");
  const [buyWork, setBuyWork] = useState<Work | null>(null);
  const list = useMemo(() => {
    const rows = cat === "all" ? archive.works : archive.works.filter((work) => work.category === cat);
    return [...rows].sort((a, b) => b.year - a.year);
  }, [archive.works, cat]);

  return (
    <Shell>
      <p className="chip">{tx("الرف", "The shelf")}</p>
      <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">{tx("المؤلفات", "Works")}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {tx(
          "مصنّفة من السير المنشورة: قصة، سرد، طفل، مسرح، دراسات، وبحوث. تحت كل عنوان زر تحميل إن توفرت نسخة رقمية، وزر شراء لإرسال طلب (بدون دفع عبر الموقع).",
          "Sorted from published biographies. Each title has Download when a digital copy is available, and Buy to send a request (no payment on the site).",
        )}
      </p>
      <div className="hide-scroll mt-6 flex gap-2 overflow-x-auto pb-1">
        <button type="button" className={cat === "all" ? "pill pill-primary" : "pill pill-quiet"} onClick={() => setCat("all")}>
          {tx("الكل", "All")}
        </button>
        {categories.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cat === item.id ? "pill pill-primary shrink-0" : "pill pill-quiet shrink-0"}
            onClick={() => setCat(item.id)}
          >
            {t(item.title)}
          </button>
        ))}
      </div>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((work) => (
          <li key={work.slug} className="card flex h-full flex-col overflow-hidden">
            <Link to="/works/$slug" params={{ slug: work.slug }} className="block">
              <BookCover work={work} className="rounded-none rounded-t-[1.75rem]" />
            </Link>
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="chip">{categoryTitle(work.category, lang)}</span>
                <span className="text-sm font-extrabold text-umber">{work.year}</span>
              </div>
              <Link to="/works/$slug" params={{ slug: work.slug }} className="mt-2">
                <h2 className="text-lg font-extrabold leading-snug hover:text-umber">{t(work.title)}</h2>
              </Link>
              <p className="mt-1 text-sm text-muted">{t(work.publisher)}</p>
              <p className="mt-2 line-clamp-2 flex-1 text-sm">{t(work.blurb)}</p>
              {work.price != null && (
                <p className="mt-2 text-sm font-bold text-umber">
                  {work.price} {work.currency ?? "EGP"}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {work.downloadUrl ? (
                  <a
                    href={work.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="pill pill-sage !min-h-9 !px-3 !text-sm"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Download className="size-3.5" aria-hidden />
                    {tx("تحميل", "Download")}
                  </a>
                ) : (
                  <span className="pill pill-quiet !min-h-9 !cursor-default !px-3 !text-sm opacity-50">
                    <Download className="size-3.5" aria-hidden />
                    {tx("تحميل", "Download")}
                  </span>
                )}
                <button
                  type="button"
                  className="pill pill-primary !min-h-9 !px-3 !text-sm"
                  onClick={() => setBuyWork(work)}
                >
                  <ShoppingBag className="size-3.5" aria-hidden />
                  {tx("شراء", "Buy")}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {buyWork && <BuyRequestModal work={buyWork} open onClose={() => setBuyWork(null)} />}
    </Shell>
  );
}
