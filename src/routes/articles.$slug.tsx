import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/articles/$slug")({ component: ArticlePage });

function ArticlePage() {
  const { slug } = Route.useParams();
  const { archive } = useCms();
  const { t, tx } = useI18n();
  const article = archive.articles.find((item) => item.slug === slug);

  if (!article) {
    return (
      <Shell>
        <h1 className="text-3xl font-extrabold">{tx("هذه المادة غير موجودة.", "This piece is not here.")}</h1>
        <Link to="/articles" className="pill pill-primary mt-6">
          {tx("العودة", "Back")}
        </Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <Link to="/articles" className="text-sm font-bold text-sage">
        {tx("← المقالات", "← Essays")}
      </Link>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="chip">{article.kind === "archive" ? tx("مادة الأرشيف", "Archive essay") : tx("منشور", "Published")}</span>
        <span className="chip">{article.year}</span>
      </div>
      <h1 className="display mt-4 text-4xl font-extrabold">{t(article.title)}</h1>
      <p className="mt-2 font-bold text-umber">{t(article.outlet)}</p>
      <div className="mt-8 flex max-w-2xl flex-col gap-4 text-lg leading-relaxed">
        {article.body.map((paragraph) => (
          <p key={paragraph.ar}>{t(paragraph)}</p>
        ))}
      </div>
      {article.href && (
        <a className="pill pill-primary mt-8" href={article.href} target="_blank" rel="noreferrer">
          {tx("اقرأ في المصدر", "Read at the source")}
        </a>
      )}
    </Shell>
  );
}
