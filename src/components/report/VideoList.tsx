"use client";

import { useRef, useState } from "react";
import { track } from "./track";

export type VideoData = {
  id: string;
  src: string;
  mime: string | null;
  poster: string | null;
  title: string;
  description: string | null;
  duration: string;
  w: number | null;
  h: number | null;
};

function VideoItem({ v, trackSlug, playLabel }: { v: VideoData; trackSlug: string | null; playLabel: string }) {
  const [playing, setPlaying] = useState(false);
  const tracked = useRef(false);
  const aspect = v.w && v.h ? `${v.w} / ${v.h}` : "16 / 9";
  return (
    <li id={`video-${v.id}`} className="scroll-mt-4">
      <div className="relative overflow-hidden rounded-xl bg-navy" style={{ aspectRatio: aspect, maxHeight: "75vh", marginInline: "auto" }}>
        {playing ? (
          <video
            className="h-full w-full bg-black"
            controls
            playsInline
            autoPlay
            preload="metadata"
            poster={v.poster ?? undefined}
            onPlay={() => {
              if (!tracked.current && trackSlug) {
                tracked.current = true;
                track(trackSlug, { type: "play", videoId: v.id });
              }
            }}
          >
            <source src={v.src} type={v.mime === "video/quicktime" ? "video/mp4" : (v.mime ?? undefined)} />
          </video>
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" >
            <span className="sr-only">{`${playLabel}: ${v.title}`}</span>
            {v.poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.poster} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            )}
            <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 shadow-lg">
              <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8 fill-navy" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            {v.duration && <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 text-sm font-bold text-white">{v.duration}</span>}
          </button>
        )}
      </div>
      <p className="mt-2 text-[17px] font-bold">{v.title}</p>
      {v.description && <p className="whitespace-pre-line text-[15px] text-muted">{v.description}</p>}
    </li>
  );
}

export default function VideoList({ videos, trackSlug, playLabel }: { videos: VideoData[]; trackSlug: string | null; playLabel: string }) {
  return (
    <ul className="space-y-6">
      {videos.map((v) => (
        <VideoItem key={v.id} v={v} trackSlug={trackSlug} playLabel={playLabel} />
      ))}
    </ul>
  );
}
