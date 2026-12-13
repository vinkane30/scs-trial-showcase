export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const MAX_UPLOAD_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB || 50);
export const MEDIA_BUCKET = "trial-media";

export function siteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/** Server only. */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Server only. */
export function appSecret(): string {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 16) throw new Error("APP_SECRET is missing or too short (min 16 chars).");
  return s;
}

/**
 * TUS endpoint. On hosted Supabase use the direct storage host for large files,
 * as recommended by the Supabase docs (https://<ref>.storage.supabase.co).
 */
export function tusEndpoint(): string {
  const m = SUPABASE_URL.match(/^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/);
  if (m) return `https://${m[1]}.storage.supabase.co/storage/v1/upload/resumable`;
  return `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/upload/resumable`;
}
