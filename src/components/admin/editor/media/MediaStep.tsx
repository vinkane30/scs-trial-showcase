"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORY_LABELS } from "@/lib/fields";
import { fmtBytes, fmtDuration } from "@/lib/format";
import { MAX_UPLOAD_MB } from "@/lib/env";
import { PHOTO_CATEGORIES, type Photo, type PhotoCategory, type Trial } from "@/lib/types";
import { useMedia, type QueueItem } from "./MediaProvider";
import Sortable, { DragHandle } from "./Sortable";

type SetFn = <K extends keyof Trial>(key: K, value: Trial[K]) => void;

const CAT_COLORS: Record<PhotoCategory, string> = {
  before: "bg-amber-600",
  after: "bg-teal",
  during: "bg-navy",
  site: "bg-slate-600",
  hse: "bg-red-700",
  other: "bg-slate-500",
};

export default function MediaStep({ trial, set }: { trial: Trial; set: SetFn }) {
  const { photos, pairs, videos, error, clearError } = useMedia();
  const [tab, setTab] = useState<"photos" | "pairs" | "videos">("photos");
  return (
    <div className="space-y-4">
      <UploadPanel />
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 font-semibold text-red-800">
          <span className="flex-1">{error}</span>
          <button type="button" className="btn btn-ghost min-h-11 px-2" onClick={clearError} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1" role="tablist">
        {(
          [
            ["photos", `Photos (${photos.length})`],
            ["pairs", `Before/After (${pairs.length})`],
            ["videos", `Videos (${videos.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-12 rounded-lg px-1 text-sm font-bold ${tab === id ? "bg-navy text-white" : "text-navy"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "photos" && <PhotoGrid trial={trial} set={set} />}
      {tab === "pairs" && <Pairs />}
      {tab === "videos" && <Videos />}
    </div>
  );
}

function UploadPanel() {
  const { addFiles, queue } = useMedia();
  const [cat, setCat] = useState<PhotoCategory>("during");
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <p className="mb-2 font-bold text-navy">New photos are tagged as:</p>
      <div className="mb-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Category for new photos">
        {PHOTO_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={cat === c}
            onClick={() => setCat(c)}
            className={`min-h-12 rounded-xl border-2 px-1 text-[15px] font-bold ${cat === c ? "border-navy bg-navy text-white" : "border-[#8a99a8] bg-white"}`}
          >
            {CATEGORY_LABELS[c].en}
          </button>
        ))}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="sr-only"
        aria-label="Choose photos and videos"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) addFiles(files, cat);
          e.target.value = "";
        }}
      />
      <button type="button" className="btn btn-teal w-full text-lg" onClick={() => inputRef.current?.click()}>
        📷 Add photos & videos
      </button>
      <p className="mt-2 text-sm text-muted">
        Photos are resized and compressed on the phone (GPS removed). Videos: max <b>{MAX_UPLOAD_MB} MB</b> per file
        {MAX_UPLOAD_MB <= 50 ? " (Supabase Free plan limit)" : ""}. Uploads keep going while you fill in other steps.
      </p>
      {queue.length > 0 && (
        <ul className="mt-3 space-y-2">
          {queue.map((q) => (
            <QueueRow key={q.id} item={q} />
          ))}
        </ul>
      )}
    </section>
  );
}

function QueueRow({ item }: { item: QueueItem }) {
  const { retry, dismiss } = useMedia();
  const label: Record<QueueItem["status"], string> = {
    queued: "Waiting…",
    processing: item.kind === "photo" ? "Compressing…" : "Reading video…",
    uploading: `${Math.round(item.progress * 100)}%`,
    done: "✓ Done",
    error: "Failed",
    toolarge: "Too big",
  };
  const bad = item.status === "error" || item.status === "toolarge";
  return (
    <li className={`rounded-xl border p-3 ${bad ? "border-red-300 bg-red-50" : "border-line"}`}>
      <div className="flex items-center gap-2 text-sm">
        <span aria-hidden>{item.kind === "video" ? "🎬" : "🖼"}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
        <span className="shrink-0 text-muted">{fmtBytes(item.size)}</span>
        <span className={`shrink-0 font-bold ${bad ? "text-red-700" : "text-navy"}`}>{label[item.status]}</span>
      </div>
      {!bad && (
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={Math.round(item.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Upload ${item.name}`}>
          <div className="h-full rounded-full bg-teal transition-[width]" style={{ width: `${Math.max(item.status === "processing" ? 5 : 0, item.progress * 100)}%` }} />
        </div>
      )}
      {bad && (
        <div className="mt-2">
          <p className="text-sm text-red-800">{item.error}</p>
          <div className="mt-2 flex gap-2">
            {item.status === "error" && (
              <button type="button" className="btn btn-primary min-h-11 flex-1" onClick={() => retry(item.id)}>
                Retry
              </button>
            )}
            <button type="button" className="btn btn-outline min-h-11 flex-1" onClick={() => dismiss(item.id)}>
              Remove
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function Thumb({ photo, className = "" }: { photo: Photo; className?: string }) {
  const { urls } = useMedia();
  const src = urls[photo.path_sm];
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={photo.caption ?? ""} className={`aspect-square w-full rounded-lg bg-soft object-cover ${className}`} draggable={false} />
  ) : (
    <div className={`aspect-square w-full rounded-lg bg-soft ${className}`} />
  );
}

function PhotoGrid({ trial, set }: { trial: Trial; set: SetFn }) {
  const { photos, reorderPhotos } = useMedia();
  const [open, setOpen] = useState<string | null>(null);
  const current = photos.find((p) => p.id === open) ?? null;
  if (photos.length === 0) return <Empty text="No photos yet. Tap “Add photos & videos”." />;
  return (
    <>
      <p className="text-sm text-muted">Tap a photo to tag it. Drag the ⠿ handle to reorder.</p>
      <Sortable
        grid
        items={photos}
        onReorder={reorderPhotos}
        className="grid grid-cols-3 gap-2"
        render={(p, handle, dragging) => (
          <div className={`relative ${dragging ? "opacity-80 shadow-xl" : ""}`}>
            <button type="button" className="block w-full" onClick={() => setOpen(p.id)} aria-label={`Edit photo ${p.caption ?? ""}`}>
              <Thumb photo={p} />
            </button>
            <span className={`pointer-events-none absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[11px] font-bold text-white ${CAT_COLORS[p.category]}`}>
              {CATEGORY_LABELS[p.category].en}
            </span>
            {trial.cover_photo_id === p.id && (
              <span className="pointer-events-none absolute left-1 top-1 rounded bg-white px-1 text-[11px] font-bold text-navy">★ Cover</span>
            )}
            <DragHandle handle={handle} className="absolute right-0 top-0 bg-white/85" />
          </div>
        )}
      />
      {current && <PhotoSheet photo={current} trial={trial} set={set} onClose={() => setOpen(null)} />}
    </>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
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
    <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-4 pb-[max(16px,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center">
          <h3 className="flex-1 text-lg font-bold text-navy">{title}</h3>
          <button type="button" className="btn btn-ghost min-w-11 px-2 text-xl" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PhotoSheet({ photo, trial, set, onClose }: { photo: Photo; trial: Trial; set: SetFn; onClose: () => void }) {
  const { updatePhoto, deletePhoto } = useMedia();
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [loc, setLoc] = useState(photo.location_label ?? "");
  const save = () => {
    const patch: Partial<Photo> = {};
    if ((photo.caption ?? "") !== caption) patch.caption = caption || null;
    if ((photo.location_label ?? "") !== loc) patch.location_label = loc || null;
    if (Object.keys(patch).length) void updatePhoto(photo.id, patch);
  };
  const close = () => {
    save();
    onClose();
  };
  const isCover = trial.cover_photo_id === photo.id;
  return (
    <Sheet title="Photo" onClose={close}>
      <div className="mx-auto mb-3 w-40">
        <Thumb photo={photo} />
      </div>
      <p className="mb-2 font-bold">Category</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {PHOTO_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={photo.category === c}
            onClick={() => updatePhoto(photo.id, { category: c })}
            className={`min-h-14 rounded-xl border-2 text-[17px] font-bold ${photo.category === c ? `border-transparent text-white ${CAT_COLORS[c]}` : "border-[#8a99a8] bg-white"}`}
          >
            {CATEGORY_LABELS[c].en}
          </button>
        ))}
      </div>
      <label className="mb-3 block">
        <span className="mb-1 block font-bold">Caption (also used as alt text)</span>
        <input className="field-input" value={caption} onChange={(e) => setCaption(e.target.value)} onBlur={save} />
      </label>
      <label className="mb-3 block">
        <span className="mb-1 block font-bold">Area / location</span>
        <input className="field-input" value={loc} onChange={(e) => setLoc(e.target.value)} onBlur={save} placeholder="e.g. Row B, string 4" />
      </label>
      {photo.captured_at && <p className="mb-3 text-sm text-muted">Taken {new Date(photo.captured_at).toLocaleString("en-GB")}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-outline" onClick={() => set("cover_photo_id", isCover ? null : photo.id)}>
          {isCover ? "★ Remove cover" : "☆ Use as cover"}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            if (!confirm("Delete this photo?")) return;
            if (isCover) set("cover_photo_id", null);
            void deletePhoto(photo.id);
            onClose();
          }}
        >
          Delete
        </button>
      </div>
      <button type="button" className="btn btn-primary mt-3 w-full" onClick={close}>
        Done
      </button>
    </Sheet>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border-2 border-dashed border-line bg-white p-6 text-center text-muted">{text}</p>;
}

function Pairs() {
  const { pairs, photos, reorderPairs, updatePair, deletePair } = useMedia();
  const [building, setBuilding] = useState(false);
  const byId = new Map(photos.map((p) => [p.id, p]));
  return (
    <div className="space-y-3">
      <button type="button" className="btn btn-teal w-full text-lg" onClick={() => setBuilding(true)} disabled={photos.length < 2}>
        + New before/after pair
      </button>
      {photos.length < 2 && <p className="text-sm text-muted">Upload at least one before and one after photo first.</p>}
      {pairs.length === 0 ? (
        <Empty text="No pairs yet." />
      ) : (
        <Sortable
          items={pairs}
          onReorder={reorderPairs}
          className="space-y-3"
          render={(pr, handle) => {
            const b = byId.get(pr.before_photo_id);
            const a = byId.get(pr.after_photo_id);
            return (
              <div className="rounded-2xl border border-line bg-white p-3">
                <div className="flex items-start gap-2">
                  <DragHandle handle={handle} />
                  <div className="grid flex-1 grid-cols-2 gap-2">
                    <figure>
                      {b && <Thumb photo={b} />}
                      <figcaption className="text-center text-xs font-bold text-amber-700">Before</figcaption>
                    </figure>
                    <figure>
                      {a && <Thumb photo={a} />}
                      <figcaption className="text-center text-xs font-bold text-teal-dark">After</figcaption>
                    </figure>
                  </div>
                </div>
                <PairLabel value={pr.label ?? ""} onSave={(v) => updatePair(pr.id, { label: v || null })} />
                <button type="button" className="btn btn-ghost mt-1 w-full text-red-700" onClick={() => confirm("Delete this pair? (Photos stay.)") && deletePair(pr.id)}>
                  Delete pair
                </button>
              </div>
            );
          }}
        />
      )}
      {building && <PairBuilder onClose={() => setBuilding(false)} />}
    </div>
  );
}

function PairLabel({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <input
      className="field-input mt-2"
      placeholder="Label, e.g. Row C – bird droppings"
      aria-label="Pair label"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onSave(v)}
    />
  );
}

function PhotoPicker({ photos, onPick, selected }: { photos: Photo[]; onPick: (id: string) => void; selected?: string | null }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {photos.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onPick(p.id)}
          aria-pressed={selected === p.id}
          className={`rounded-xl p-0.5 ${selected === p.id ? "ring-4 ring-teal" : ""}`}
        >
          <Thumb photo={p} />
        </button>
      ))}
    </div>
  );
}

function PairBuilder({ onClose }: { onClose: () => void }) {
  const { photos, addPair } = useMedia();
  const [stage, setStage] = useState<"before" | "after" | "label">("before");
  const [before, setBefore] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [showAll, setShowAll] = useState(false);
  const filtered = (cat: PhotoCategory) => {
    const list = photos.filter((p) => p.category === cat);
    return showAll || list.length === 0 ? photos : list;
  };
  const title = stage === "before" ? "1 of 3 · Pick the BEFORE photo" : stage === "after" ? "2 of 3 · Pick the AFTER photo" : "3 of 3 · Add a label";
  const byId = new Map(photos.map((p) => [p.id, p]));
  return (
    <Sheet title={title} onClose={onClose}>
      {stage !== "label" && (
        <>
          <label className="mb-3 flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" className="h-6 w-6" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
            Show all photos (not only “{stage === "before" ? "Before" : "After"}”)
          </label>
          <PhotoPicker
            photos={filtered(stage)}
            selected={stage === "before" ? before : after}
            onPick={(id) => {
              if (stage === "before") {
                setBefore(id);
                setStage("after");
              } else {
                setAfter(id);
                setStage("label");
              }
            }}
          />
          {stage === "after" && (
            <button type="button" className="btn btn-outline mt-3 w-full" onClick={() => setStage("before")}>
              ← Change before photo
            </button>
          )}
        </>
      )}
      {stage === "label" && before && after && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Thumb photo={byId.get(before)!} />
            <Thumb photo={byId.get(after)!} />
          </div>
          <input className="field-input" autoFocus placeholder="e.g. Row C – bird droppings" aria-label="Pair label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={async () => {
              await addPair(before, after, label.trim());
              onClose();
            }}
          >
            Save pair
          </button>
          <button type="button" className="btn btn-outline w-full" onClick={() => setStage("after")}>
            ← Change after photo
          </button>
        </div>
      )}
    </Sheet>
  );
}

function Videos() {
  const { videos, urls, reorderVideos, updateVideo, deleteVideo } = useMedia();
  if (videos.length === 0) return <Empty text="No videos yet. Tap “Add photos & videos”." />;
  return (
    <Sortable
      items={videos}
      onReorder={reorderVideos}
      className="space-y-3"
      render={(v, handle) => (
        <div className="rounded-2xl border border-line bg-white p-3">
          <div className="flex items-center gap-2">
            <DragHandle handle={handle} />
            {v.poster_path && urls[v.poster_path] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urls[v.poster_path]} alt="" className="h-16 w-28 rounded-lg bg-soft object-cover" />
            ) : (
              <div className="flex h-16 w-28 items-center justify-center rounded-lg bg-navy text-2xl text-white">▶</div>
            )}
            <div className="text-sm text-muted">
              {fmtDuration(v.duration_s) || "–"}
              <br />
              {v.size_bytes ? fmtBytes(v.size_bytes) : ""}
            </div>
          </div>
          <VideoText label="Title" value={v.title ?? ""} onSave={(t) => updateVideo(v.id, { title: t || null })} />
          <VideoText label="Description" value={v.description ?? ""} multiline onSave={(t) => updateVideo(v.id, { description: t || null })} />
          <button type="button" className="btn btn-ghost mt-1 w-full text-red-700" onClick={() => confirm("Delete this video?") && deleteVideo(v.id)}>
            Delete video
          </button>
        </div>
      )}
    />
  );
}

function VideoText({ label, value, onSave, multiline }: { label: string; value: string; onSave: (v: string) => void; multiline?: boolean }) {
  const [v, setV] = useState(value);
  const props = {
    className: "field-input",
    value: v,
    "aria-label": label,
    placeholder: label,
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setV(e.target.value),
    onBlur: () => v !== value && onSave(v.trim()),
  };
  return <div className="mt-2">{multiline ? <textarea rows={2} {...props} /> : <input {...props} />}</div>;
}
