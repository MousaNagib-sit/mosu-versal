import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { categoryTitle } from "@/data/archive";
import { BookCover } from "@/components/book-cover";
import { BuyRequestModal } from "@/components/buy-request";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/works/$slug")({ component: WorkPage });

function WorkPage() {
  const { slug } = Route.useParams();
  const { archive } = useCms();
  const { t, tx, lang } = useI18n();
  const [buyOpen, setBuyOpen] = useState(false);
  const work = archive.works.find((item) => item.slug === slug);
  const related = archive.works.filter((item) => item.slug !== slug && item.category === work?.category).slice(0, 3);

  if (!work) {
    return (
      <Shell>
        <h1 className="text-3xl font-extrabold">{tx("هذا العنوان غير موجود في الأرشيف.", "This title is not in the archive.")}</h1>
        <Link to="/works" className="pill pill-primary mt-6">
          {tx("العودة إلى المؤلفات", "Back to the works")}
        </Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <Link to="/works" className="text-sm font-bold text-sage">
        {tx("← المؤلفات", "← Works")}
      </Link>
      <div className="mt-6 grid gap-8 lg:grid-cols-[16rem_1fr]">
        <BookCover work={work} size="lg" className="mx-auto w-full max-w-xs lg:mx-0" />
        <div>
          <div className="flex flex-wrap gap-2">
            <span className="chip">{categoryTitle(work.category, lang)}</span>
            <span className="chip">{work.year}</span>
          </div>
          <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">{t(work.title)}</h1>
          <p className="mt-3 text-lg font-bold text-umber">{t(work.publisher)}</p>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed">{t(work.blurb)}</p>
          {work.price != null && (
            <p className="mt-4 text-xl font-extrabold text-umber">
              {work.price} {work.currency ?? "EGP"}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {work.downloadUrl ? (
              <a href={work.downloadUrl} target="_blank" rel="noreferrer" className="pill pill-sage">
                <Download className="size-4" aria-hidden />
                {tx("تحميل", "Download")}
              </a>
            ) : null}
            <button type="button" className="pill pill-primary" onClick={() => setBuyOpen(true)}>
              <ShoppingBag className="size-4" aria-hidden />
              {tx("شراء", "Buy")}
            </button>
            {work.href && (
              <a className="pill pill-quiet" href={work.href} target="_blank" rel="noreferrer">
                {tx("نسخة رقمية / رابط خارجي", "Digital / external link")}
              </a>
            )}
            {work.buyUrl && (
              <a className="pill pill-quiet" href={work.buyUrl} target="_blank" rel="noreferrer">
                {tx("رابط الناشر", "Publisher link")}
              </a>
            )}
          </div>
          {!work.downloadUrl && (
            <p className="mt-3 text-sm text-muted">
              {tx(
                "لم تُرفع نسخة رقمية لهذا العنوان بعد. يمكن للمشرف إضافتها من لوحة التحكم.",
                "No digital copy has been uploaded for this title yet. The supervisor can add one from the control panel.",
              )}
            </p>
          )}
        </div>
      </div>
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">{tx("من التصنيف نفسه", "From the same shelf")}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((item) => (
              <li key={item.slug}>
                <Link to="/works/$slug" params={{ slug: item.slug }} className="card lift block overflow-hidden">
                  <BookCover work={item} size="sm" className="rounded-none" />
                  <div className="p-4">
                    <p className="text-sm font-bold text-umber">{item.year}</p>
                    <p className="mt-1 font-extrabold">{t(item.title)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <BuyRequestModal work={work} open={buyOpen} onClose={() => setBuyOpen(false)} />
    </Shell>
  );
}
