import { notFound } from "next/navigation";
import { Suspense } from "react";
import TrialEditor from "@/components/admin/editor/TrialEditor";
import { requireAdmin } from "@/lib/auth";
import { MEDIA_BUCKET, siteUrl } from "@/lib/env";
import type { LibraryParam, Photo, PhotoPair, Trial, Video } from "@/lib/types";

export const metadata = { title: "Edit trial · SCS" };

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const [{ id }, { step }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const [trialRes, photosRes, pairsRes, videosRes, settingsRes] = await Promise.all([
    supabase.from("trials").select("*").eq("id", id).maybeSingle(),
    supabase.from("photos").select("*").eq("trial_id", id).order("sort_order").order("created_at"),
    supabase.from("photo_pairs").select("*").eq("trial_id", id).order("sort_order").order("created_at"),
    supabase.from("videos").select("*").eq("trial_id", id).order("sort_order").order("created_at"),
    supabase.from("settings").select("param_library").eq("id", 1).maybeSingle(),
  ]);
  if (!trialRes.data) notFound();
  const photos = (photosRes.data ?? []) as Photo[];
  const videos = (videosRes.data ?? []) as Video[];

  // Thumbnails for the editor (admin can read the private bucket via RLS).
  const paths = [...photos.map((p) => p.path_sm), ...videos.map((v) => v.poster_path).filter(Boolean)] as string[];
  const urls: Record<string, string> = {};
  if (paths.length) {
    const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(paths, 60 * 60 * 6);
    data?.forEach((d) => {
      if (d.signedUrl && d.path) urls[d.path] = d.signedUrl;
    });
  }

  return (
    <TrialEditor
      trial={trialRes.data as Trial}
      photos={photos}
      pairs={(pairsRes.data ?? []) as PhotoPair[]}
      videos={videos}
      urls={urls}
      siteUrl={siteUrl()}
      initialStep={step ?? "info"}
      library={(settingsRes.data?.param_library ?? []) as LibraryParam[]}
    />
  );
}

export default function EditTrialPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  return (
    <Suspense fallback={<div className="p-6 text-muted">Loading trial…</div>}>
      <Editor {...props} />
    </Suspense>
  );
}
