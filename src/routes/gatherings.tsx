import { createFileRoute } from "@tanstack/react-router";
import { FramedImage } from "@/components/framed-image";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/gatherings")({ component: GatheringsPage });

function GatheringsPage() {
  const { archive } = useCms();
  const { t, tx } = useI18n();
  const rows = [...archive.gatherings].sort((a, b) => a.year - b.year);
  const showSide = archive.showGatheringsSideImage && Boolean(archive.gatheringsSideImage);

  return (
    <Shell>
      <p className="chip">{tx("محطات", "Stations")}</p>
      <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">{tx("مؤتمرات وجوائز", "Gatherings and prizes")}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {tx(
          "مؤتمرات التربية الخاصة إلى جوار جوائز أدبية موثقة. ليست قائمة كاملة بكل المسابقات، بل المحطات الأوضح في السير المنشورة.",
          "Special-education conferences beside documented literary prizes. Not every contest — the clearer stations in published biographies.",
        )}
      </p>
      <div className={`mt-8 grid gap-6 ${showSide ? "lg:grid-cols-[16rem_1fr] lg:items-start" : ""}`}>
        {showSide && (
          <div className="h-72 w-full overflow-hidden rounded-card shadow-soft lg:sticky lg:top-24">
            <FramedImage
              src={archive.gatheringsSideImage}
              alt={tx("في لقاء عام", "At a public meeting")}
              frame={archive.gatheringsSideImageFrame}
              className="h-full w-full"
            />
          </div>
        )}
        <ol className="flex flex-col gap-4">
          {rows.map((item) => {
            const hasImage = item.showImage !== false && Boolean(item.image);
            return (
              <li key={item.slug} className="card overflow-hidden p-5">
                <div className={hasImage ? "grid gap-5 sm:grid-cols-[13rem_1fr] sm:items-start" : ""}>
                  {hasImage && item.image && (
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-canvas">
                      <FramedImage
                        src={item.image}
                        alt={t(item.title)}
                        frame={item.imageFrame}
                        className="h-full w-full"
                      />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-extrabold text-umber">{item.year}</p>
                    <h2 className="mt-1 text-xl font-extrabold">{t(item.title)}</h2>
                    <p className="mt-1 text-sm font-bold text-sage">{t(item.place)}</p>
                    <p className="mt-3 text-muted">{t(item.summary)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Shell>
  );
}
