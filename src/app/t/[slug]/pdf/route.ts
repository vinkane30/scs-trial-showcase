import { NextResponse, type NextRequest } from "next/server";
import { PdfError, pdfFileName, pdfResponse, renderPdf } from "@/lib/pdf";
import { checkAccess } from "@/lib/report";

export const maxDuration = 60;

/** Client "Download PDF": same access rules as the report page (published, not expired, PIN). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await checkAccess(slug);
  if (access.state !== "ok") return NextResponse.redirect(new URL(`/t/${encodeURIComponent(slug)}`, req.nextUrl.origin));
  try {
    const pdf = await renderPdf(`${req.nextUrl.origin}/t/${slug}`, req.cookies.getAll());
    return pdfResponse(pdf, pdfFileName(access.trial.report_no));
  } catch (e) {
    console.error("pdf failed", e);
    const stage = e instanceof PdfError ? e.stage : "setup";
    return new Response(`PDF could not be created (step: ${stage}).`, { status: 500, headers: { "X-Pdf-Error": stage } });
  }
}
