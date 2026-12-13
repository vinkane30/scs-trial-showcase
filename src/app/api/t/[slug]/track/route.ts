import { NextResponse, type NextRequest } from "next/server";
import { checkAccess } from "@/lib/report";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Called by the report page's JavaScript (so link-preview bots don't count).
 * Stores trial id, time and user agent only. No IP address.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const access = await checkAccess(slug);
  if (access.state !== "ok") return new NextResponse(null, { status: 204 });

  let body: { type?: string; videoId?: string } = {};
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 300) || null;
  const svc = createServiceClient();

  if (body.type === "view") {
    await svc.from("page_views").insert({ trial_id: access.trial.id, user_agent: ua });
  } else if (body.type === "play" && typeof body.videoId === "string" && /^[0-9a-f-]{36}$/.test(body.videoId)) {
    const { data: v } = await svc.from("videos").select("id").eq("id", body.videoId).eq("trial_id", access.trial.id).maybeSingle();
    if (v) await svc.from("video_plays").insert({ trial_id: access.trial.id, video_id: v.id, user_agent: ua });
  } else {
    return new NextResponse(null, { status: 400 });
  }
  return new NextResponse(null, { status: 204 });
}
