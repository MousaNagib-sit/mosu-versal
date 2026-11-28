import { FramedImage } from "@/components/framed-image";
import type { Work, WorkCategory } from "@/data/archive";
import { useI18n } from "@/lib/i18n";

const palette: Record<WorkCategory, { from: string; to: string; accent: string }> = {
  stories: { from: "#5c3d2e", to: "#2c1810", accent: "#e8c9a0" },
  narrative: { from: "#3f6a60", to: "#1e3a34", accent: "#c5e0d8" },
  children: { from: "#6b5b3e", to: "#3d3420", accent: "#f0e0b8" },
  theater: { from: "#6e3b2e", to: "#3a1e16", accent: "#f0c4b0" },
  studies: { from: "#3a4a5c", to: "#1a2530", accent: "#b8c8d8" },
  research: { from: "#4a3a5c", to: "#251a30", accent: "#d0c0e0" },
};

type Props = {
  work: Work;
  className?: string;
  size?: "sm" | "md" | "lg";
};

export function BookCover({ work, className = "", size = "md" }: Props) {
  const { t } = useI18n();
  const colors = palette[work.category] ?? palette.stories;
  const height = size === "sm" ? "h-44" : size === "lg" ? "h-80" : "h-56";

  if (work.cover) {
    return (
      <div className={`relative overflow-hidden rounded-xl bg-canvas shadow-soft ${height} ${className}`}>
        <FramedImage
          src={work.cover}
          alt={t(work.title)}
          frame={work.coverFrame ?? { x: 50, y: 50, scale: 1, fit: "contain" }}
          className="h-full w-full"
        />
        <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-black/10" />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl p-4 text-white shadow-soft ${height} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${colors.from} 0%, ${colors.to} 100%)`,
      }}
    >
      <div
        className="pointer-events-none absolute -end-6 -top-6 size-24 rounded-full opacity-20"
        style={{ background: colors.accent }}
      />
      <div
        className="pointer-events-none absolute -bottom-8 -start-4 size-28 rounded-full opacity-15"
        style={{ background: colors.accent }}
      />
      <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">{work.year}</p>
      <div>
        <h3 className="line-clamp-3 text-sm font-extrabold leading-snug sm:text-base" style={{ color: colors.accent }}>
          {t(work.title)}
        </h3>
        <p className="mt-1 line-clamp-1 text-[11px] opacity-70">{t(work.publisher)}</p>
      </div>
      <div className="pointer-events-none absolute inset-y-0 start-0 w-1.5 bg-black/20" />
    </div>
  );
}
