"use client";

import { MEDIA_BUCKET, SUPABASE_ANON_KEY, tusEndpoint } from "@/lib/env";
import { getBrowserClient } from "@/lib/supabase/client";

export type ProcessedPhoto = {
  full: Blob;
  md: Blob;
  sm: Blob;
  ext: "webp" | "jpg";
  mime: string;
  width: number;
  height: number;
  capturedAt: string | null;
};

export type ProcessedVideo = {
  poster: Blob | null;
  duration: number | null;
  width: number | null;
  height: number | null;
};

const SIZES = { full: 2000, md: 1280, sm: 640 } as const;
const QUALITY = 0.8;

let webpSupported: boolean | null = null;

function toBlob(canvas: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob(res, type, q));
}

async function encode(canvas: HTMLCanvasElement): Promise<{ blob: Blob; ext: "webp" | "jpg"; mime: string }> {
  if (webpSupported !== false) {
    const b = await toBlob(canvas, "image/webp", QUALITY);
    // Safari silently falls back to PNG when it can't encode WebP.
    if (b && b.type === "image/webp") {
      webpSupported = true;
      return { blob: b, ext: "webp", mime: "image/webp" };
    }
    webpSupported = false;
  }
  const b = await toBlob(canvas, "image/jpeg", QUALITY);
  if (!b) throw new Error("Could not encode image");
  return { blob: b, ext: "jpg", mime: "image/jpeg" };
}

function resizeTo(src: CanvasImageSource, sw: number, sh: number, longEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, longEdge / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  return c;
}

async function readCaptureTime(file: File): Promise<string | null> {
  try {
    const exifr = (await import("exifr")).default;
    const tags = await exifr.parse(file, { pick: ["DateTimeOriginal", "CreateDate", "OffsetTimeOriginal"] });
    const d: unknown = tags?.DateTimeOriginal ?? tags?.CreateDate;
    if (d instanceof Date && !Number.isNaN(d.getTime())) return d.toISOString();
  } catch {
    /* no EXIF */
  }
  return null;
}

/**
 * Resize + compress in the browser. Re-encoding through a canvas drops ALL metadata,
 * so GPS never leaves the phone. Only the capture time is kept (in the database).
 */
export async function processPhoto(file: File): Promise<ProcessedPhoto> {
  const capturedAt = await readCaptureTime(file);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    try {
      await img.decode();
    } catch {
      throw new Error("This photo format can't be read by the browser. Use JPEG/PNG (on iPhone: Settings → Camera → Formats → Most Compatible).");
    }
    // Browsers apply EXIF orientation to naturalWidth/Height and drawImage.
    const full = resizeTo(img, img.naturalWidth, img.naturalHeight, SIZES.full);
    const md = resizeTo(full, full.width, full.height, SIZES.md);
    const sm = resizeTo(md, md.width, md.height, SIZES.sm);
    const [f, m, s] = [await encode(full), await encode(md), await encode(sm)];
    return { full: f.blob, md: m.blob, sm: s.blob, ext: f.ext, mime: f.mime, width: full.width, height: full.height, capturedAt };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function once(el: HTMLElement, event: string, timeoutMs: number): Promise<boolean> {
  return new Promise((res) => {
    const t = setTimeout(() => res(false), timeoutMs);
    el.addEventListener(
      event,
      () => {
        clearTimeout(t);
        res(true);
      },
      { once: true },
    );
  });
}

/** Reads duration and grabs a poster frame at 1 s. Never throws: a video without a poster is still fine. */
export async function processVideo(file: File): Promise<ProcessedVideo> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  const out: ProcessedVideo = { poster: null, duration: null, width: null, height: null };
  try {
    video.load();
    if (!(await once(video, "loadedmetadata", 15000))) return out;
    if (Number.isFinite(video.duration)) out.duration = Math.round(video.duration * 10) / 10;
    out.width = video.videoWidth || null;
    out.height = video.videoHeight || null;
    if (!video.videoWidth) return out; // codec not decodable here (e.g. HEVC on some Androids)
    const seek = once(video, "seeked", 10000);
    video.currentTime = Math.min(1, (video.duration || 2) / 2);
    if (!(await seek)) return out;
    const c = resizeTo(video, video.videoWidth, video.videoHeight, 1280);
    out.poster = await toBlob(c, "image/jpeg", 0.75);
    return out;
  } catch {
    return out;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Resumable (TUS) upload to the private bucket. Chunk size must be 6 MB for Supabase. */
export async function uploadResumable(
  blob: Blob,
  path: string,
  contentType: string,
  onProgress: (fraction: number) => void,
): Promise<void> {
  const tus = await import("tus-js-client");
  const supabase = getBrowserClient();
  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(blob, {
      endpoint: tusEndpoint(),
      retryDelays: [0, 1000, 3000, 5000, 10000, 20000, 30000],
      headers: { apikey: SUPABASE_ANON_KEY, "x-upsert": "true" },
      // Fresh token on every request: long video uploads can outlive the 1 h access token.
      onBeforeRequest: async (req) => {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) req.setHeader("authorization", `Bearer ${session.access_token}`);
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: { bucketName: MEDIA_BUCKET, objectName: path, contentType, cacheControl: "31536000" },
      chunkSize: 6 * 1024 * 1024,
      onError: (err) => reject(err),
      onProgress: (sent, total) => onProgress(total ? sent / total : 0),
      onSuccess: () => resolve(),
    });
    upload
      .findPreviousUploads()
      .then((prev) => {
        if (prev.length) upload.resumeFromPreviousUpload(prev[0]);
        upload.start();
      })
      .catch(() => upload.start());
  });
}

/** Plain upload for small files (logo, quotation PDF). */
export async function uploadSimple(file: Blob, path: string, contentType: string) {
  const { error } = await getBrowserClient().storage.from(MEDIA_BUCKET).upload(path, file, { contentType, upsert: true, cacheControl: "31536000" });
  if (error) throw error;
}

export function uuid(): string {
  return crypto.randomUUID();
}
