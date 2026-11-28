import { useEffect, useState } from "react";
import { FramedImage } from "@/components/framed-image";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";

export function HeroCarousel() {
  const { archive } = useCms();
  const { t } = useI18n();
  const slides = archive.heroSlides;
  const firstAlt = slides[0]?.alt ?? { ar: "الدكتور موسى نجيب موسى", en: "Dr. Moussa Naguib Moussa" };
  const ordered = [
    { src: archive.portrait, alt: firstAlt, frame: archive.portraitFrame ?? slides[0]?.frame },
    ...slides.filter((s) => s.src !== archive.portrait),
  ];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx((i) => (ordered.length ? i % ordered.length : 0));
  }, [ordered.length]);

  useEffect(() => {
    if (ordered.length <= 1) return;
    const id = window.setInterval(() => {
      setIdx((i) => (i + 1) % ordered.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [ordered.length]);

  const overlay = archive.heroOverlay;
  const hasOverlayContent = Boolean(
    t(overlay.badge).trim() || t(overlay.title).trim() || t(overlay.subtitle).trim(),
  );
  const bgOpacity = Math.max(0, Math.min(100, overlay.opacity ?? 60));
  const alpha = bgOpacity / 100;

  return (
    <div className="relative overflow-hidden rounded-card shadow-soft">
      <div className="relative aspect-[4/5] w-full">
        {ordered.map((slide, i) => (
          <div
            key={`${slide.src}-${i}`}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === idx ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <FramedImage src={slide.src} alt={t(slide.alt)} frame={slide.frame} className="h-full w-full" />
          </div>
        ))}
      </div>

      {overlay.visible && hasOverlayContent && (
        <div
          className={`pointer-events-none absolute inset-0 flex items-end justify-center px-5 ${
            ordered.length > 1 ? "pb-11" : "pb-5"
          }`}
        >
          <div
            className={`max-w-xs rounded-3xl border px-6 py-4 text-center text-foam transition ${
              bgOpacity > 5 ? "shadow-soft backdrop-blur-sm" : ""
            } ${bgOpacity < 40 ? "[text-shadow:0_1px_6px_rgb(0_0_0/0.8)]" : ""}`}
            style={{
              backgroundColor: `rgb(44 40 36 / ${alpha})`,
              borderColor: `rgb(255 255 255 / ${alpha * 0.25})`,
            }}
          >
            {t(overlay.badge).trim() && (
              <p className="text-xs font-bold tracking-wide text-foam/85">{t(overlay.badge)}</p>
            )}
            {t(overlay.title).trim() && (
              <p className="display mt-1 text-xl font-extrabold leading-snug">{t(overlay.title)}</p>
            )}
            {t(overlay.subtitle).trim() && (
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-foam/90">{t(overlay.subtitle)}</p>
            )}
          </div>
        </div>
      )}

      {ordered.length > 1 && (
        <div className="absolute bottom-4 inset-x-0 flex justify-center gap-1.5">
          {ordered.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`slide ${i + 1}`}
              className={`size-2.5 rounded-full transition ${i === idx ? "bg-umber ring-2 ring-foam/80" : "bg-white/70"}`}
              onClick={() => setIdx(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
