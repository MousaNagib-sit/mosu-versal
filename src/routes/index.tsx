import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpLeft, BookOpen, GraduationCap, Sparkles } from "lucide-react";
import { categoryTitle } from "@/data/archive";
import { BookCover } from "@/components/book-cover";
import { FramedImage } from "@/components/framed-image";
import { HeroCarousel } from "@/components/hero-carousel";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { archive } = useCms();
  const { t, tx, lang } = useI18n();
  const featured = archive.works.filter((work) => work.featured).slice(0, 4);
  const rest = featured.length ? featured : archive.works.slice(0, 4);

  return (
    <Shell>
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <div className="flex flex-wrap gap-2">
            <span className="chip">{tx("١٧ يوليو ١٩٧١", "17 July 1971")}</span>
            <span className="chip">{tx("مطاي · المنيا", "Matay, Minya")}</span>
            <span className="chip">{tx("اتحاد الكتاب العرب", "Arab Writers Union")}</span>
          </div>
          <h1 className="display mt-5 text-5xl font-extrabold leading-tight sm:text-6xl">
            {tx("موسى نجيب موسى", "Moussa Naguib Moussa")}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{t(archive.intro)}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/works" className="pill pill-primary">
              <BookOpen className="size-4" aria-hidden />
              {tx("المؤلفات", "The works")}
            </Link>
            <Link to="/ask" className="pill pill-sage">
              <Sparkles className="size-4" aria-hidden />
              {tx("اسأل الأرشيف", "Ask the archive")}
            </Link>
            <Link to="/about" className="pill pill-quiet">
              {tx("السيرة", "The life")}
            </Link>
          </div>
        </div>
        <HeroCarousel />
      </section>

      <section className="mt-16 grid gap-3 sm:grid-cols-3">
        {archive.homeStats.map((item, idx) => (
          <article key={`${item.l.ar}-${idx}`} className="card px-5 py-5">
            <p className="display text-3xl font-extrabold text-umber">{t(item.n)}</p>
            <p className="mt-1 text-sm font-bold text-muted">{t(item.l)}</p>
          </article>
        ))}
      </section>

      <section className="mt-16">
        <div className="mb-5 flex items-end justify-between gap-3">
          <h2 className="display text-3xl font-extrabold">{tx("مؤلفات دكتور موسى", "Works of Dr. Moussa")}</h2>
          <Link to="/works" className="pill pill-quiet">
            {tx("الكل", "All")}
            <ArrowUpLeft className="size-4 rtl:-scale-x-100" aria-hidden />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rest.map((work) => (
            <Link
              key={work.slug}
              to="/works/$slug"
              params={{ slug: work.slug }}
              className="card lift group block overflow-hidden"
            >
              <BookCover work={work} size="sm" className="rounded-none" />
              <div className="p-4">
                <span className="chip">{categoryTitle(work.category, lang)}</span>
                <h3 className="mt-2 text-base font-extrabold leading-snug">{t(work.title)}</h3>
                <p className="mt-2 text-sm font-bold text-umber">{work.year}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-16 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <article className="card overflow-hidden">
          {archive.officeSection.image && (
            <FramedImage
              src={archive.officeSection.image}
              alt={t(archive.officeSection.title)}
              frame={archive.officeSection.imageFrame}
              className="h-64 w-full"
            />
          )}
          <div className="p-6">
            <p className="text-sm font-bold text-sage">{t(archive.officeSection.eyebrow)}</p>
            <h2 className="display mt-2 text-3xl font-extrabold">{t(archive.officeSection.title)}</h2>
            <p className="mt-3 text-muted">{t(archive.officeSection.body)}</p>
            <Link to="/about" className="pill pill-primary mt-5">
              <GraduationCap className="size-4" aria-hidden />
              {tx("اقرأ السيرة", "Read the life")}
            </Link>
          </div>
        </article>
        <article className="card flex flex-col justify-between p-6">
          <div>
            <p className="text-sm font-bold text-sage">{t(archive.centerSection.eyebrow)}</p>
            <h2 className="display mt-2 text-3xl font-extrabold">{t(archive.centerSection.title)}</h2>
            <p className="mt-3 text-muted">{t(archive.centerSection.body)}</p>
          </div>
          <Link to="/consult" className="pill pill-sage mt-6 w-fit">
            {tx("احجز استشارة الآن", "Book a consultation")}
          </Link>
        </article>
      </section>
    </Shell>
  );
}
