// Works with manual setup (ANON key) and the Vercel–Supabase integration (PUBLISHABLE key).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
export const MAX_UPLOAD_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB || 50);
export const MEDIA_BUCKET = "trial-media";

export function siteUrl(): string {
  const vercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

/** Server only. */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Server only. Service-role / secret key (manual setup or Vercel integration). */
export function serviceKey(): string {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!k) throw new Error("SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) is not set");
  return k;
}

/** Server only. Optional: when set, admins log in with email + this password (no email setup needed). */
export function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD?.trim();
  return p ? p : null;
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
