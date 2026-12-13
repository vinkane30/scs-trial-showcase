import "server-only";
import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { appSecret } from "@/lib/secret";

/** One-way hash of the visitor's IP, for rate limiting only. The IP itself is never stored. */
export function clientHash(req: NextRequest | { headers: Headers }): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return createHmac("sha256", appSecret()).update(`ip:${ip}`).digest("base64url").slice(0, 22);
}
