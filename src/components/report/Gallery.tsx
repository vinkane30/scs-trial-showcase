"use client";

import { useEffect, useRef, useState } from "react";
import type { ImgData } from "./PairsCarousel";

export type GalleryItem = ImgData & { id: string; thumb: string; caption: string | null; location: string | null };
export type GalleryGroup = { key: string; title: string; items: GalleryItem[] };

type Labels = { close: string; prev: string; next: string };

export default function Gallery({ groups, labels }: { groups: GalleryGroup[]; labels: Labels }) {
  const all = groups.flatMap((g) => g.items);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <div key={g.key} className="break-inside-avoid">
          <h3 className="mb-2 font-bold text-navy">
            {g.title} <span className="font-normal text-muted">({g.items.length})</span>
          </h3>
          <ul className="gallery-grid grid grid-cols-3 gap-1.5">
            {g.items.map((it) => (
              <li key={it.id}>
                <button type="button" className="block w-full" onClick={() => setOpen(all.indexOf(it))} aria-label={it.caption || it.location || g.title}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.thumb} alt={it.alt} width={it.w} height={it.h} loading="lazy" decoding="async" className="aspect-square w-full rounded-lg bg-line object-cover" />
                </button>
                {(it.caption || it.location) && <p className="print-only text-[11px] leading-tight">{[it.caption, it.location].filter(Boolean).join(" · ")}</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {open !== null && <Lightbox items={all} start={open} labels={labels} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Lightbox({ items, start, labels, onClose }: { items: GalleryItem[]; start: number; labels: Labels; onClose: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);

  const goTo = (i: number, smooth = true) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  };

  useEffect(() => {
    goTo(start, false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [start]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") goTo(Math.min(items.length - 1, index + 1));
      if (e.key === "ArrowLeft") goTo(Math.max(0, index - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onClose]);

  const cur = items[index];
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label={cur?.caption ?? "Photo"}>
      <div className="flex items-center gap-2 p-2">
        <p className="flex-1 px-2 text-sm opacity-80">
          {index + 1} / {items.length}
        </p>
        <button type="button" autoFocus onClick={onClose} className="btn min-w-11 px-3 text-white" aria-label={labels.close}>
          ✕
        </button>
      </div>
      <div
        ref={track}
        className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {items.map((it, i) => (
          <div key={it.id} className="flex h-full w-full shrink-0 snap-center items-center justify-center">
            {Math.abs(i - index) <= 1 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={it.src} srcSet={it.srcSet} sizes="100vw" alt={it.alt} className="max-h-full max-w-full object-contain" decoding="async" />
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="button" className="btn min-w-11 px-3 text-2xl text-white" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0} aria-label={labels.prev}>
          ‹
        </button>
        <p className="min-h-10 flex-1 text-center text-[15px]">{[cur?.caption, cur?.location].filter(Boolean).join(" · ")}</p>
        <button
          type="button"
          className="btn min-w-11 px-3 text-2xl text-white"
          onClick={() => goTo(Math.min(items.length - 1, index + 1))}
          disabled={index === items.length - 1}
          aria-label={labels.next}
        >
          ›
        </button>
      </div>
    </div>
  );
}
