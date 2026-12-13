import "server-only";
import { createHash } from "node:crypto";
import { serviceKey } from "@/lib/env";

/**
 * Signs PIN cookies and hashes visitors for rate limiting.
 * Uses APP_SECRET if set; otherwise derives one from the secret Supabase key (never exposed).
 */
export function appSecret(): string {
  const s = process.env.APP_SECRET;
  if (s && s.length >= 16) return s;
  return createHash("sha256").update(`scs-app-secret:${serviceKey()}`).digest("base64url");
}
