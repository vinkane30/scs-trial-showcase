import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { MAX_UPLOAD_MB, MEDIA_BUCKET } from "@/lib/env";
import type { Settings } from "@/lib/types";
import SettingsForm from "./SettingsForm";

export const metadata = { title: "Settings · SCS" };

async function Inner() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("settings").select("*").eq("id", 1).single();
  const s = data as Settings;
  let logoUrl: string | null = null;
  if (s?.logo_path) {
    const { data: signed } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(s.logo_path, 3600);
    logoUrl = signed?.signedUrl ?? null;
  }
  return (
    <>
      <SettingsForm initial={s} logoUrl={logoUrl} />
      <section className="mt-4 rounded-2xl border border-line bg-white p-4 text-[15px]">
        <h2 className="mb-2 text-lg font-bold text-navy">System</h2>
        <p>Logged in as <b>{user.email}</b></p>
        <p>Upload limit per file: <b>{MAX_UPLOAD_MB} MB</b> (set by NEXT_PUBLIC_MAX_UPLOAD_MB; Supabase Free max is 50 MB).</p>
        <p className="mt-1 text-muted">Admin emails are set in the ADMIN_EMAILS environment variable on Vercel.</p>
      </section>
    </>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-xl px-3 pb-16 pt-4">
      <h1 className="mb-3 text-2xl font-bold text-navy">Settings</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Inner />
      </Suspense>
    </main>
  );
}
