import { createFileRoute } from "@tanstack/react-router";
import { FramedImage } from "@/components/framed-image";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/about")({ component: About });

function About() {
  const { archive } = useCms();
  const { t, tx } = useI18n();

  return (
    <Shell>
      <p className="chip">{tx("السيرة", "Life")}</p>
      <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">{t(archive.aboutTitle)}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{t(archive.aboutBio)}</p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {archive.aboutPhotos.map((photo, i) => (
          <figure key={`${photo.src}-${i}`} className="card overflow-hidden">
            <div className="h-72 w-full overflow-hidden">
              <FramedImage src={photo.src} alt={t(photo.alt)} frame={photo.frame} className="h-full w-full" />
            </div>
            <figcaption className="px-4 py-3 text-sm font-bold text-muted">{t(photo.alt)}</figcaption>
          </figure>
        ))}
      </div>

      <h2 className="display mt-14 text-3xl font-extrabold">{tx("الدراسة", "Study")}</h2>
      <ol className="mt-5 flex flex-col gap-3">
        {archive.education.map((item, idx) => (
          <li key={`${item.year}-${idx}`} className="card grid gap-2 p-5 sm:grid-cols-[5rem_1fr]">
            <p className="font-extrabold text-umber">{item.year}</p>
            <div>
              <h3 className="text-lg font-extrabold">{t(item.title)}</h3>
              <p className="text-sm text-muted">{t(item.detail)}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="display mt-14 text-3xl font-extrabold">{tx("مواقع العمل", "Roles")}</h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {archive.roles.map((role, idx) => (
          <li key={`${role.ar}-${idx}`} className="card p-5 text-sm font-bold leading-relaxed">
            {t(role)}
          </li>
        ))}
      </ul>

      <h2 className="display mt-14 text-3xl font-extrabold">{tx("جوائز مختارة", "Selected prizes")}</h2>
      <ul className="mt-5 flex flex-col gap-3">
        {archive.awards.map((award, idx) => (
          <li key={`${award.year}-${idx}`} className="flex gap-4 rounded-3xl border border-line bg-paper px-4 py-4">
            <span className="font-extrabold text-umber">{award.year}</span>
            <span className="font-bold">{t(award.title)}</span>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
