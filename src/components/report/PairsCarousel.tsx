"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ImgData = { src: string; srcSet: string; w: number; h: number; alt: string };
export type PairData = { id: string; label: string | null; before: ImgData; after: ImgData };

type Labels = { before: string; after: string; hint: string; fullscreen: string; close: string; prev: string; next: string };

function Pic({ img, sizes, className, style }: { img: ImgData; sizes: string; className?: string; style?: React.CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={img.src} srcSet={img.srcSet} sizes={sizes} width={img.w} height={img.h} alt={img.alt} loading="lazy" decoding="async" draggable={false} className={className} style={style} />
  );
}

/** Drag the handle to reveal the AFTER photo. Before is on the left, after on the right. */
export function CompareSlider({ pair, labels, sizes, fill = false }: { pair: PairData; labels: Labels; sizes: string; fill?: boolean }) {
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const setFromX = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={box}
      className={`relative select-none overflow-hidden bg-black ${fill ? "h-full w-full" : "w-full rounded-xl"}`}
      style={fill ? undefined : { aspectRatio: `${pair.after.w} / ${pair.after.h}` }}
      onClick={(e) => setFromX(e.clientX)}
    >
      <Pic img={pair.after} sizes={sizes} className={`absolute inset-0 h-full w-full ${fill ? "object-contain" : "object-cover"}`} />
      <Pic
        img={pair.before}
        sizes={sizes}
        className={`absolute inset-0 h-full w-full ${fill ? "object-contain" : "object-cover"}`}
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />
      <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/65 px-2 py-1 text-[13px] font-bold text-white">{labels.before}</span>
      <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-teal-dark px-2 py-1 text-[13px] font-bold text-white">{labels.after}</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label={labels.hint}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        className="absolute bottom-0 top-0 z-10 w-12 -translate-x-1/2 cursor-ew-resize touch-none"
        style={{ left: `${pos}%` }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = true;
        }}
        onPointerMove={(e) => dragging.current && setFromX(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 5));
          if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 5));
        }}
      >
        <div className="mx-auto h-full w-[3px] bg-white shadow-[0_0_6px_rgba(0,0,0,.6)]" />
        <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-navy text-sm font-bold text-white shadow-lg">
          ◀▶
        </div>
      </div>
    </div>
  );
}

export default function PairsCarousel({ pairs, labels }: { pairs: PairData[]; labels: Labels }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState<number | null>(null);

  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const slide = el.children[i] as HTMLElement | undefined;
    slide?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const w = el.clientWidth;
      setIndex(Math.round(el.scrollLeft / w));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div>
      <div ref={track} className="no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto scroll-smooth">
        {pairs.map((p, i) => (
          <figure key={p.id} className="w-full shrink-0 snap-start px-4" aria-roledescription="slide" aria-label={`${i + 1} / ${pairs.length}`}>
            <CompareSlider pair={p} labels={labels} sizes="(max-width: 672px) 100vw, 640px" />
            <figcaption className="mt-2 flex items-center gap-2">
              <span className="flex-1 text-[16px] font-semibold">{p.label}</span>
              <button type="button" onClick={() => setFull(i)} className="btn btn-ghost min-h-11 shrink-0 px-2 text-[14px]" aria-label={labels.fullscreen}>
                ⤢ {labels.fullscreen}
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
      {pairs.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-2">
          <button type="button" className="btn btn-ghost min-w-11 px-2 text-xl" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0} aria-label={labels.prev}>
            ‹
          </button>
          <div className="flex gap-1.5" aria-hidden>
            {pairs.map((p, i) => (
              <span key={p.id} className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-navy" : "w-2.5 bg-line"}`} />
            ))}
          </div>
          <button
            type="button"
            className="btn btn-ghost min-w-11 px-2 text-xl"
            onClick={() => goTo(Math.min(pairs.length - 1, index + 1))}
            disabled={index === pairs.length - 1}
            aria-label={labels.next}
          >
            ›
          </button>
        </div>
      )}
      {full !== null && <FullScreen pair={pairs[full]} labels={labels} onClose={() => setFull(null)} />}
    </div>
  );
}

function FullScreen({ pair, labels, onClose }: { pair: PairData; labels: Labels; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={pair.label ?? labels.fullscreen}>
      <div className="flex items-center gap-2 p-2 text-white">
        <p className="flex-1 truncate px-2 font-semibold">{pair.label}</p>
        <button type="button" autoFocus onClick={onClose} className="btn min-w-11 px-3 text-white" aria-label={labels.close}>
          ✕
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <CompareSlider pair={pair} labels={labels} sizes="100vw" fill />
      </div>
    </div>
  );
}
