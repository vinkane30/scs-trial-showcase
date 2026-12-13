"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAX_UPLOAD_MB, MEDIA_BUCKET } from "@/lib/env";
import { processPhoto, processVideo, uploadResumable, uuid, type ProcessedPhoto, type ProcessedVideo } from "@/lib/media-client";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Photo, PhotoCategory, PhotoPair, Video } from "@/lib/types";

export type QueueStatus = "queued" | "processing" | "uploading" | "done" | "error" | "toolarge";

export type QueueItem = {
  id: string;
  kind: "photo" | "video";
  name: string;
  size: number;
  category: PhotoCategory;
  status: QueueStatus;
  progress: number; // 0..1
  error?: string;
};

type Internal = {
  file: File;
  photo?: ProcessedPhoto;
  video?: ProcessedVideo;
  paths?: { full?: string; md?: string; sm?: string; video?: string; poster?: string };
  uploaded: Set<string>;
};

type Ctx = {
  trialId: string;
  photos: Photo[];
  pairs: PhotoPair[];
  videos: Video[];
  urls: Record<string, string>;
  queue: QueueItem[];
  addFiles: (files: File[], category: PhotoCategory) => void;
  retry: (id: string) => void;
  dismiss: (id: string) => void;
  updatePhoto: (id: string, patch: Partial<Photo>) => Promise<void>;
  deletePhoto: (id: string) => Promise<void>;
  reorderPhotos: (ids: string[]) => Promise<void>;
  addPair: (beforeId: string, afterId: string, label: string) => Promise<void>;
  updatePair: (id: string, patch: Partial<PhotoPair>) => Promise<void>;
  deletePair: (id: string) => Promise<void>;
  reorderPairs: (ids: string[]) => Promise<void>;
  updateVideo: (id: string, patch: Partial<Video>) => Promise<void>;
  deleteVideo: (id: string) => Promise<void>;
  reorderVideos: (ids: string[]) => Promise<void>;
  error: string | null;
  clearError: () => void;
};

const MediaCtx = createContext<Ctx | null>(null);

export function useMedia(): Ctx {
  const c = useContext(MediaCtx);
  if (!c) throw new Error("useMedia outside MediaProvider");
  return c;
}

const MAX_PARALLEL = 2;
const MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export function MediaProvider({
  trialId,
  initialPhotos,
  initialPairs,
  initialVideos,
  initialUrls,
  children,
}: {
  trialId: string;
  initialPhotos: Photo[];
  initialPairs: PhotoPair[];
  initialVideos: Video[];
  initialUrls: Record<string, string>;
  children: React.ReactNode;
}) {
  const supabase = getBrowserClient();
  const [photos, setPhotos] = useState(initialPhotos);
  const [pairs, setPairs] = useState(initialPairs);
  const [videos, setVideos] = useState(initialVideos);
  const [urls, setUrls] = useState(initialUrls);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const internals = useRef(new Map<string, Internal>());
  const running = useRef(new Set<string>());
  const pumpRef = useRef<() => void>(() => {});
  const photosRef = useRef(photos);
  const videosRef = useRef(videos);
  useEffect(() => {
    photosRef.current = photos;
    videosRef.current = videos;
  }, [photos, videos]);

  const patchItem = useCallback((id: string, patch: Partial<QueueItem>) => {
    setQueue((q) => q.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const runPhoto = useCallback(
    async (item: QueueItem, int: Internal) => {
      patchItem(item.id, { status: "processing", progress: 0, error: undefined });
      if (!int.photo) int.photo = await processPhoto(int.file);
      const p = int.photo;
      const base = `trials/${trialId}/photos/${item.id}`;
      int.paths ??= { full: `${base}-full.${p.ext}`, md: `${base}-md.${p.ext}`, sm: `${base}-sm.${p.ext}` };
      const parts: [string, Blob][] = [
        [int.paths.sm!, p.sm],
        [int.paths.md!, p.md],
        [int.paths.full!, p.full],
      ];
      const total = parts.reduce((a, [, b]) => a + b.size, 0);
      let done = parts.filter(([path]) => int.uploaded.has(path)).reduce((a, [, b]) => a + b.size, 0);
      patchItem(item.id, { status: "uploading", progress: done / total });
      for (const [path, blob] of parts) {
        if (int.uploaded.has(path)) continue;
        await uploadResumable(blob, path, p.mime, (f) => patchItem(item.id, { progress: (done + f * blob.size) / total }));
        int.uploaded.add(path);
        done += blob.size;
      }
      const sort_order = photosRef.current.reduce((m, x) => Math.max(m, x.sort_order), -1) + 1;
      const { data, error } = await supabase
        .from("photos")
        .insert({
          id: item.id,
          trial_id: trialId,
          path_full: int.paths.full,
          path_md: int.paths.md,
          path_sm: int.paths.sm,
          width: p.width,
          height: p.height,
          category: item.category,
          captured_at: p.capturedAt,
          sort_order,
        })
        .select()
        .single();
      if (error && error.code !== "23505") throw error; // 23505 = already saved by an earlier attempt
      const row = (data as Photo) ?? null;
      if (row) {
        setUrls((u) => ({ ...u, [row.path_sm]: URL.createObjectURL(p.sm) }));
        setPhotos((ps) => (ps.some((x) => x.id === row.id) ? ps : [...ps, row]));
      }
    },
    [patchItem, supabase, trialId],
  );

  const runVideo = useCallback(
    async (item: QueueItem, int: Internal) => {
      patchItem(item.id, { status: "processing", progress: 0, error: undefined });
      if (!int.video) int.video = await processVideo(int.file);
      const v = int.video;
      const ext = (int.file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
      const base = `trials/${trialId}/videos/${item.id}`;
      int.paths ??= { video: `${base}.${ext}`, poster: v.poster ? `trials/${trialId}/posters/${item.id}.jpg` : undefined };
      patchItem(item.id, { status: "uploading" });
      if (v.poster && int.paths.poster && !int.uploaded.has(int.paths.poster)) {
        await uploadResumable(v.poster, int.paths.poster, "image/jpeg", () => {});
        int.uploaded.add(int.paths.poster);
      }
      if (!int.uploaded.has(int.paths.video!)) {
        const mime = int.file.type || "video/mp4";
        await uploadResumable(int.file, int.paths.video!, mime, (f) => patchItem(item.id, { progress: f }));
        int.uploaded.add(int.paths.video!);
      }
      const sort_order = videosRef.current.reduce((m, x) => Math.max(m, x.sort_order), -1) + 1;
      const { data, error } = await supabase
        .from("videos")
        .insert({
          id: item.id,
          trial_id: trialId,
          path: int.paths.video,
          poster_path: int.paths.poster ?? null,
          duration_s: v.duration,
          size_bytes: int.file.size,
          mime: int.file.type || "video/mp4",
          width: v.width,
          height: v.height,
          sort_order,
        })
        .select()
        .single();
      if (error && error.code !== "23505") throw error;
      const row = (data as Video) ?? null;
      if (row) {
        if (row.poster_path && v.poster) {
          const posterUrl = URL.createObjectURL(v.poster);
          setUrls((u) => ({ ...u, [row.poster_path!]: posterUrl }));
        }
        setVideos((vs) => (vs.some((x) => x.id === row.id) ? vs : [...vs, row]));
      }
    },
    [patchItem, supabase, trialId],
  );

  const pump = useCallback(() => {
    setQueue((q) => {
      const slots = MAX_PARALLEL - running.current.size;
      if (slots <= 0) return q;
      const next = q.filter((it) => it.status === "queued" && !running.current.has(it.id)).slice(0, slots);
      for (const item of next) {
        running.current.add(item.id);
        const int = internals.current.get(item.id)!;
        const job = item.kind === "photo" ? runPhoto(item, int) : runVideo(item, int);
        job
          .then(() => {
            patchItem(item.id, { status: "done", progress: 1 });
            internals.current.delete(item.id);
            setTimeout(() => setQueue((qq) => qq.filter((x) => x.id !== item.id)), 1500);
          })
          .catch((e: unknown) => {
            const msg = e instanceof Error ? e.message : String(e);
            console.warn("upload failed", msg);
            patchItem(item.id, {
              status: "error",
              error: navigator.onLine ? msg.slice(0, 160) : "No signal. Tap Retry when you're back online.",
            });
          })
          .finally(() => {
            running.current.delete(item.id);
            setTimeout(() => pumpRef.current(), 0);
          });
      }
      return q;
    });
  }, [patchItem, runPhoto, runVideo]);
  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const addFiles = useCallback(
    (files: File[], category: PhotoCategory) => {
      const items: QueueItem[] = files.map((file) => {
        const id = uuid();
        const kind = file.type.startsWith("video/") || /\.(mov|mp4|m4v|webm|3gp)$/i.test(file.name) ? "video" : "photo";
        internals.current.set(id, { file, uploaded: new Set() });
        const tooBig = kind === "video" && file.size > MAX_BYTES;
        return {
          id,
          kind,
          name: file.name,
          size: file.size,
          category,
          status: tooBig ? "toolarge" : "queued",
          progress: 0,
          error: tooBig
            ? `Too big: ${(file.size / 1048576).toFixed(0)} MB. Limit is ${MAX_UPLOAD_MB} MB per file. Compress the video on your phone first.`
            : undefined,
        } satisfies QueueItem;
      });
      setQueue((q) => [...q, ...items]);
      setTimeout(pump, 0);
    },
    [pump],
  );

  const retry = useCallback(
    (id: string) => {
      patchItem(id, { status: "queued", error: undefined });
      setTimeout(pump, 0);
    },
    [patchItem, pump],
  );

  const dismiss = useCallback((id: string) => {
    internals.current.delete(id);
    setQueue((q) => q.filter((x) => x.id !== id));
  }, []);

  // Auto-retry failed uploads when the signal comes back.
  useEffect(() => {
    const onOnline = () => {
      setQueue((q) => q.map((it) => (it.status === "error" ? { ...it, status: "queued", error: undefined } : it)));
      setTimeout(pump, 0);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [pump]);

  // Warn before closing the tab while uploads are running.
  const active = queue.some((q) => q.status === "queued" || q.status === "processing" || q.status === "uploading");
  useEffect(() => {
    if (!active) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [active]);

  const fail = useCallback((msg: string, e: unknown) => {
    console.warn(msg, e);
    setError(msg);
  }, []);

  const updatePhoto = useCallback(
    async (id: string, patch: Partial<Photo>) => {
      setPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      const { error } = await supabase.from("photos").update(patch).eq("id", id);
      if (error) fail("Could not save photo change. Check your signal.", error);
    },
    [fail, supabase],
  );

  const deletePhoto = useCallback(
    async (id: string) => {
      const p = photosRef.current.find((x) => x.id === id);
      if (!p) return;
      const { error } = await supabase.from("photos").delete().eq("id", id);
      if (error) return fail("Could not delete photo.", error);
      setPhotos((ps) => ps.filter((x) => x.id !== id));
      setPairs((prs) => prs.filter((x) => x.before_photo_id !== id && x.after_photo_id !== id));
      await supabase.storage.from(MEDIA_BUCKET).remove([p.path_full, p.path_md, p.path_sm]);
    },
    [fail, supabase],
  );

  const reorder = useCallback(
    async (table: "photos" | "photo_pairs" | "videos", ids: string[]) => {
      const results = await Promise.all(ids.map((id, i) => supabase.from(table).update({ sort_order: i }).eq("id", id)));
      if (results.some((r) => r.error)) fail("Could not save the new order.", results.find((r) => r.error)?.error);
    },
    [fail, supabase],
  );

  const reorderPhotos = useCallback(
    async (ids: string[]) => {
      setPhotos((ps) => ids.map((id, i) => ({ ...ps.find((p) => p.id === id)!, sort_order: i })));
      await reorder("photos", ids);
    },
    [reorder],
  );

  const addPair = useCallback(
    async (beforeId: string, afterId: string, label: string) => {
      const sort_order = pairs.reduce((m, x) => Math.max(m, x.sort_order), -1) + 1;
      const { data, error } = await supabase
        .from("photo_pairs")
        .insert({ trial_id: trialId, before_photo_id: beforeId, after_photo_id: afterId, label: label || null, sort_order })
        .select()
        .single();
      if (error) return fail("Could not save the pair.", error);
      setPairs((p) => [...p, data as PhotoPair]);
    },
    [fail, pairs, supabase, trialId],
  );

  const updatePair = useCallback(
    async (id: string, patch: Partial<PhotoPair>) => {
      setPairs((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      const { error } = await supabase.from("photo_pairs").update(patch).eq("id", id);
      if (error) fail("Could not save the pair.", error);
    },
    [fail, supabase],
  );

  const deletePair = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("photo_pairs").delete().eq("id", id);
      if (error) return fail("Could not delete the pair.", error);
      setPairs((ps) => ps.filter((p) => p.id !== id));
    },
    [fail, supabase],
  );

  const reorderPairs = useCallback(
    async (ids: string[]) => {
      setPairs((ps) => ids.map((id, i) => ({ ...ps.find((p) => p.id === id)!, sort_order: i })));
      await reorder("photo_pairs", ids);
    },
    [reorder],
  );

  const updateVideo = useCallback(
    async (id: string, patch: Partial<Video>) => {
      setVideos((vs) => vs.map((v) => (v.id === id ? { ...v, ...patch } : v)));
      const { error } = await supabase.from("videos").update(patch).eq("id", id);
      if (error) fail("Could not save video change.", error);
    },
    [fail, supabase],
  );

  const deleteVideo = useCallback(
    async (id: string) => {
      const v = videosRef.current.find((x) => x.id === id);
      if (!v) return;
      const { error } = await supabase.from("videos").delete().eq("id", id);
      if (error) return fail("Could not delete video.", error);
      setVideos((vs) => vs.filter((x) => x.id !== id));
      await supabase.storage.from(MEDIA_BUCKET).remove([v.path, ...(v.poster_path ? [v.poster_path] : [])]);
    },
    [fail, supabase],
  );

  const reorderVideos = useCallback(
    async (ids: string[]) => {
      setVideos((vs) => ids.map((id, i) => ({ ...vs.find((v) => v.id === id)!, sort_order: i })));
      await reorder("videos", ids);
    },
    [reorder],
  );

  const value = useMemo<Ctx>(
    () => ({
      trialId,
      photos,
      pairs,
      videos,
      urls,
      queue,
      addFiles,
      retry,
      dismiss,
      updatePhoto,
      deletePhoto,
      reorderPhotos,
      addPair,
      updatePair,
      deletePair,
      reorderPairs,
      updateVideo,
      deleteVideo,
      reorderVideos,
      error,
      clearError: () => setError(null),
    }),
    [trialId, photos, pairs, videos, urls, queue, addFiles, retry, dismiss, updatePhoto, deletePhoto, reorderPhotos, addPair, updatePair, deletePair, reorderPairs, updateVideo, deleteVideo, reorderVideos, error],
  );

  return <MediaCtx.Provider value={value}>{children}</MediaCtx.Provider>;
}
