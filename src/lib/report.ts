import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { MEDIA_BUCKET } from "@/lib/env";
import { appSecret } from "@/lib/secret";
import { createServiceClient } from "@/lib/supabase/server";
import type { Photo, PhotoPair, Settings, Trial, Video } from "@/lib/types";

export const SIGNED_URL_TTL = 60 * 60; // 1 hour; the page refreshes them if left open

export type ReportData = {
  trial: Trial;
  photos: Photo[];
  pairs: PhotoPair[];
  videos: Video[];
  settings: Settings;
  urls: Record<string, string>;
  quotationUrl: string | null;
};

export type Access =
  | { state: "ok"; trial: Trial }
  | { state: "pin"; trial: Trial }
  | { state: "unavailable" }
  | { state: "expired" };

export function pinCookieName(slug: string) {
  return `scs_pin_${slug}`;
}

export function pinToken(trial: Pick<Trial, "id" | "pin_version">) {
  return createHmac("sha256", appSecret()).update(`${trial.id}:${trial.pin_version}`).digest("base64url");
}

export function hasValidPinCookie(trial: Trial, cookieValue: string | undefined) {
  if (!cookieValue) return false;
  const expected = Buffer.from(pinToken(trial));
  const got = Buffer.from(cookieValue);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export function isValidSlug(slug: string) {
  return /^[A-Za-z0-9]{10,40}$/.test(slug);
}

/** Public access check: published, not expired, PIN cookie (if a PIN is set). */
export async function checkAccess(slug: string): Promise<Access> {
  if (!isValidSlug(slug)) return { state: "unavailable" };
  const svc = createServiceClient();
  const { data } = await svc.from("trials").select("*").eq("slug", slug).maybeSingle();
  const trial = data as Trial | null;
  if (!trial || trial.status !== "published") return { state: "unavailable" };
  if (trial.expires_at && new Date(trial.expires_at) < new Date()) return { state: "expired" };
  if (trial.pin) {
    const jar = await cookies();
    if (!hasValidPinCookie(trial, jar.get(pinCookieName(slug))?.value)) return { state: "pin", trial };
  }
  return { state: "ok", trial };
}

/** Loads everything the report needs and signs short-lived URLs for the private media. */
export async function loadReport(trial: Trial): Promise<ReportData> {
  const svc = createServiceClient();
  const [photosRes, pairsRes, videosRes, settingsRes] = await Promise.all([
    svc.from("photos").select("*").eq("trial_id", trial.id).order("sort_order").order("created_at"),
    svc.from("photo_pairs").select("*").eq("trial_id", trial.id).order("sort_order").order("created_at"),
    svc.from("videos").select("*").eq("trial_id", trial.id).order("sort_order").order("created_at"),
    svc.from("settings").select("*").eq("id", 1).single(),
  ]);
  const photos = (photosRes.data ?? []) as Photo[];
  const videos = (videosRes.data ?? []) as Video[];
  const settings = settingsRes.data as Settings;

  const paths = new Set<string>();
  photos.forEach((p) => [p.path_sm, p.path_md, p.path_full].forEach((x) => paths.add(x)));
  videos.forEach((v) => {
    paths.add(v.path);
    if (v.poster_path) paths.add(v.poster_path);
  });
  if (settings?.logo_path) paths.add(settings.logo_path);

  const bucket = svc.storage.from(MEDIA_BUCKET);
  const urls: Record<string, string> = {};
  const [signed, quote] = await Promise.all([
    paths.size ? bucket.createSignedUrls([...paths], SIGNED_URL_TTL) : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
    trial.quotation_path
      ? bucket.createSignedUrl(trial.quotation_path, SIGNED_URL_TTL, { download: `Penawaran-${trial.report_no ?? "SCS"}.pdf` })
      : Promise.resolve({ data: null }),
  ]);
  signed.data?.forEach((d) => {
    if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
  });

  return {
    trial,
    photos,
    pairs: (pairsRes.data ?? []) as PhotoPair[],
    videos,
    settings,
    urls,
    quotationUrl: quote.data?.signedUrl ?? null,
  };
}
