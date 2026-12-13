import type { Metadata } from "next";
import { Suspense } from "react";
import Notice from "@/components/report/Notice";
import PinForm from "@/components/report/PinForm";
import ReportEffects from "@/components/report/ReportEffects";
import ReportView from "@/components/report/ReportView";
import { siteUrl } from "@/lib/env";
import { getLang } from "@/lib/lang";
import { checkAccess, loadReport } from "@/lib/report";

// Generic on purpose: WhatsApp link previews must not reveal client details.
export const metadata: Metadata = {
  title: "Hasil Uji Coba – SCS",
  description: "Laporan uji coba pembersihan panel surya oleh SCS.",
  robots: { index: false, follow: false, nocache: true },
  openGraph: { title: "Hasil Uji Coba – SCS", description: "Laporan uji coba pembersihan panel surya oleh SCS." },
};

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string }> };

async function Report({ params, searchParams }: Props) {
  const [{ slug }, { e }] = await Promise.all([params, searchParams]);
  const [access, lang] = await Promise.all([checkAccess(slug), getLang()]);

  if (access.state === "unavailable") {
    return <Notice id="Laporan ini tidak lagi tersedia." en="This report is no longer available." />;
  }
  if (access.state === "expired") {
    return <Notice id="Tautan laporan ini sudah kedaluwarsa." en="This report link has expired." />;
  }
  if (access.state === "pin") {
    return <PinForm slug={slug} lang={lang} error={e === "wrong" || e === "locked" ? e : undefined} />;
  }
  const data = await loadReport(access.trial);
  return (
    <>
      <ReportView data={data} lang={lang} reportUrl={`${siteUrl()}/t/${slug}`} trackSlug={slug} />
      <ReportEffects trackSlug={slug} />
    </>
  );
}

function Loading() {
  return (
    <div className="mx-auto max-w-2xl" aria-busy="true">
      <div className="h-80 bg-navy" />
      <div className="space-y-3 p-4">
        <div className="h-6 w-1/2 rounded bg-soft" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 rounded-2xl bg-soft" />
          <div className="h-24 rounded-2xl bg-soft" />
        </div>
      </div>
    </div>
  );
}

export default function TrialReportPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Report {...props} />
    </Suspense>
  );
}
