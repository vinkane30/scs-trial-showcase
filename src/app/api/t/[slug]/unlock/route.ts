import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { clientHash } from "@/lib/client-id";
import { isValidSlug, pinCookieName, pinToken } from "@/lib/report";
import { createServiceClient } from "@/lib/supabase/server";
import type { Trial } from "@/lib/types";

const PER_CLIENT_MAX = 5; // wrong PINs per visitor per 15 minutes
const PER_TRIAL_MAX = 30; // wrong PINs per trial per hour, from everyone together

function back(req: NextRequest, slug: string, e?: string) {
  const url = new URL(`/t/${slug}`, req.nextUrl.origin);
  if (e) url.searchParams.set("e", e);
  return NextResponse.redirect(url, 303);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!isValidSlug(slug)) return back(req, "x");
  const form = await req.formData().catch(() => null);
  const pin = String(form?.get("pin") ?? "").replace(/\D/g, "");

  const svc = createServiceClient();
  const { data } = await svc.from("trials").select("id, pin, pin_version, status").eq("slug", slug).maybeSingle();
  const trial = data as Pick<Trial, "id" | "pin" | "pin_version" | "status"> | null;
  if (!trial || trial.status !== "published" || !trial.pin) return back(req, slug);

  const who = clientHash(req);
  const now = Date.now();
  // Housekeeping: attempts older than 24 h are not needed.
  await svc.from("pin_attempts").delete().lt("attempted_at", new Date(now - 864e5).toISOString());
  const [mine, all] = await Promise.all([
    svc.from("pin_attempts").select("id", { count: "exact", head: true }).eq("trial_id", trial.id).eq("client_hash", who).gte("attempted_at", new Date(now - 15 * 60e3).toISOString()),
    svc.from("pin_attempts").select("id", { count: "exact", head: true }).eq("trial_id", trial.id).gte("attempted_at", new Date(now - 60 * 60e3).toISOString()),
  ]);
  if ((mine.count ?? 0) >= PER_CLIENT_MAX || (all.count ?? 0) >= PER_TRIAL_MAX) return back(req, slug, "locked");

  const a = Buffer.from(pin.padEnd(6, "x"));
  const b = Buffer.from(trial.pin.padEnd(6, "x"));
  const ok = pin.length >= 4 && a.length === b.length && timingSafeEqual(a, b);
  if (!ok) {
    await svc.from("pin_attempts").insert({ trial_id: trial.id, client_hash: who });
    return back(req, slug, "wrong");
  }

  const res = back(req, slug);
  res.cookies.set(pinCookieName(slug), pinToken(trial), {
    httpOnly: true,
    secure: req.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
