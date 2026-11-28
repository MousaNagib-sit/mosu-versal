import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/articles")({ component: ArticlesPage });

function ArticlesPage() {
  const { archive } = useCms();
  const { t, tx } = useI18n();

  return (
    <Shell>
      <p className="chip">{tx("قراءات", "Reading")}</p>
      <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">{tx("مقالات وقراءات", "Essays and notes")}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {tx(
          "ما وُسم بـ«مادة الأرشيف» كتبه هذا الموقع تعريفاً، وليس مقالاً للدكتور. البطاقات المرتبطة بمصدر خارجي تحيل إلى المنشور الأصلي.",
          "Pieces marked “Archive essay” were written by this site as introductions, not by the doctor. Cards tied to an outside source point to the original.",
        )}
      </p>
      <ul className="mt-8 flex flex-col gap-4">
        {archive.articles.map((article) => (
          <li key={article.slug}>
            <Link to="/articles/$slug" params={{ slug: article.slug }} className="card lift block p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip">{article.kind === "archive" ? tx("مادة الأرشيف", "Archive essay") : tx("منشور", "Published")}</span>
                <span className="text-sm font-bold text-muted">{article.year}</span>
              </div>
              <h2 className="mt-3 text-2xl font-extrabold">{t(article.title)}</h2>
              <p className="mt-1 text-sm font-bold text-umber">{t(article.outlet)}</p>
              <p className="mt-3 text-muted">{t(article.excerpt)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
