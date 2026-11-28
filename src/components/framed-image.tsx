import { useRef, useState } from "react";
import { Maximize2, Minimize2, Move, RotateCcw, Upload } from "lucide-react";
import type { ImageFrame } from "@/data/archive";
import { useI18n } from "@/lib/i18n";

export const DEFAULT_FRAME: ImageFrame = { x: 50, y: 20, scale: 1, fit: "cover" };

export function normalizeFrame(frame?: Partial<ImageFrame> | null): ImageFrame {
  return {
    x: typeof frame?.x === "number" ? Math.max(0, Math.min(100, frame.x)) : 50,
    y: typeof frame?.y === "number" ? Math.max(0, Math.min(100, frame.y)) : 20,
    scale: typeof frame?.scale === "number" ? Math.max(1, Math.min(2.5, frame.scale)) : 1,
    fit: frame?.fit === "contain" ? "contain" : "cover",
  };
}

export function FramedImage({
  src,
  alt,
  frame,
  className = "",
}: {
  src: string;
  alt: string;
  frame?: ImageFrame;
  className?: string;
}) {
  const f = normalizeFrame(frame);
  return (
    <img
      src={src}
      alt={alt}
      className={`${f.fit === "contain" ? "object-contain bg-canvas" : "object-cover"} ${className}`}
      style={{
        objectPosition: `${f.x}% ${f.y}%`,
        transform: f.scale !== 1 ? `scale(${f.scale})` : undefined,
        transformOrigin: `${f.x}% ${f.y}%`,
      }}
    />
  );
}

export function resizeImageFile(file: File, max = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas unavailable"));
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.82);
      URL.revokeObjectURL(url);
      resolve(data);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image load failed"));
    };
    image.src = url;
  });
}

export function ImageFrameEditor({
  label,
  src,
  frame,
  aspectClass = "aspect-[4/3]",
  onChangeSrc,
  onChangeFrame,
  allowUrl = true,
}: {
  label: string;
  src: string;
  frame?: ImageFrame;
  aspectClass?: string;
  onChangeSrc: (nextSrc: string) => void;
  onChangeFrame: (nextFrame: ImageFrame) => void;
  allowUrl?: boolean;
}) {
  const { tx } = useI18n();
  const f = normalizeFrame(frame);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  function autoFit() {
    const nextFit = f.fit === "contain" ? "cover" : "contain";
    onChangeFrame({ x: 50, y: nextFit === "cover" ? 25 : 50, scale: 1, fit: nextFit });
  }

  function resetCenter() {
    onChangeFrame({ x: 50, y: 20, scale: 1, fit: "cover" });
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!adjustOpen) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: f.x, origY: f.y };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startX) / Math.max(1, rect.width)) * -100;
    const dy = ((e.clientY - dragRef.current.startY) / Math.max(1, rect.height)) * -100;
    onChangeFrame({
      ...f,
      x: Math.round(Math.max(0, Math.min(100, dragRef.current.origX + dx))),
      y: Math.round(Math.max(0, Math.min(100, dragRef.current.origY + dy))),
    });
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  return (
    <div className="grid gap-3 rounded-3xl border border-line bg-canvas/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">{label}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={adjustOpen ? "pill pill-sage !min-h-9 !px-3 !text-xs" : "pill pill-quiet !min-h-9 !px-3 !text-xs"}
            onClick={() => setAdjustOpen((v) => !v)}
          >
            <Move className="size-3.5" aria-hidden />
            {tx("ضبط الصورة", "Adjust image")}
          </button>
          <label className="pill pill-quiet !min-h-9 !cursor-pointer !px-3 !text-xs">
            <Upload className="size-3.5" aria-hidden />
            {tx("رفع صورة", "Upload")}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                void resizeImageFile(file).then(onChangeSrc).catch(() => undefined);
              }}
            />
          </label>
        </div>
      </div>

      {src ? (
        <div
          ref={boxRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`relative w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-canvas ${aspectClass} ${
            adjustOpen ? "cursor-grab touch-none ring-2 ring-sage active:cursor-grabbing" : ""
          }`}
        >
          <FramedImage src={src} alt={label} frame={f} className="pointer-events-none h-full w-full select-none" />
          {adjustOpen && (
            <div className="pointer-events-none absolute inset-x-2 bottom-2 rounded-full bg-ink/75 px-3 py-1 text-center text-[11px] font-bold text-foam">
              {tx("اسحب الصورة لتحريكها داخل الإطار", "Drag image to reposition")}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-line p-4 text-xs text-muted">
          {tx("لا توجد صورة حالياً. ارفع صورة أو أدخل رابطاً.", "No image set yet. Upload or paste a URL.")}
        </div>
      )}

      {allowUrl && (
        <label className="grid gap-1 text-xs font-bold text-muted">
          {tx("رابط الصورة", "Image URL")}
          <input
            className="field !py-2 !text-sm"
            placeholder="https://… أو /portraits/..."
            value={src.startsWith("data:") ? "" : src}
            onChange={(event) => onChangeSrc(event.target.value)}
          />
        </label>
      )}

      {adjustOpen && src && (
        <div className="grid gap-3 rounded-2xl border border-line bg-paper p-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="pill pill-quiet !min-h-8 !px-3 !text-xs" onClick={autoFit}>
              {f.fit === "contain" ? <Maximize2 className="size-3.5" aria-hidden /> : <Minimize2 className="size-3.5" aria-hidden />}
              {f.fit === "contain"
                ? tx("تبديل إلى ملء الإطار", "Switch to fill frame")
                : tx("ضبط تلقائي لكامل الصورة", "Auto-fit entire image")}
            </button>
            <button type="button" className="pill pill-quiet !min-h-8 !px-3 !text-xs" onClick={resetCenter}>
              <RotateCcw className="size-3.5" aria-hidden />
              {tx("إعادة التمركز", "Reset center")}
            </button>
          </div>
          <label className="grid gap-1 font-bold">
            <span>{tx(`التكبير: ${f.scale.toFixed(2)}×`, `Zoom: ${f.scale.toFixed(2)}×`)}</span>
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={f.scale}
              onChange={(event) => onChangeFrame({ ...f, scale: Number(event.target.value) })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 font-bold">
              <span>{tx(`أفقي: ${f.x}%`, `Horizontal: ${f.x}%`)}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={f.x}
                onChange={(event) => onChangeFrame({ ...f, x: Number(event.target.value) })}
              />
            </label>
            <label className="grid gap-1 font-bold">
              <span>{tx(`رأسي: ${f.y}%`, `Vertical: ${f.y}%`)}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={f.y}
                onChange={(event) => onChangeFrame({ ...f, y: Number(event.target.value) })}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
