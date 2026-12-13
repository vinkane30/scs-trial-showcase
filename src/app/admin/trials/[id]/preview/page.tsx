import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ReportView from "@/components/report/ReportView";
import { requireAdmin } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { getLang } from "@/lib/lang";
import { loadReport } from "@/lib/report";
import type { Trial } from "@/lib/types";

export const metadata = { title: "Preview · SCS" };

async function Preview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("trials").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const trial = data as Trial;
  const [report, lang] = await Promise.all([loadReport(trial), getLang()]);
  return (
    <>
      <div className="sticky top-14 z-40 flex items-center gap-2 bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950 print:hidden">
        <span className="flex-1">Preview – exactly what the client sees. Views are not counted.</span>
        <Link href={`/admin/trials/${id}?step=publish`} className="btn btn-primary min-h-11 px-3 text-sm">
          Back to edit
        </Link>
      </div>
      <ReportView data={report} lang={lang} reportUrl={trial.slug ? `${siteUrl()}/t/${trial.slug}` : null} trackSlug={null} />
    </>
  );
}

export default function PreviewPage(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="p-6 text-muted">Loading preview…</div>}>
      <Preview {...props} />
    </Suspense>
  );
}
