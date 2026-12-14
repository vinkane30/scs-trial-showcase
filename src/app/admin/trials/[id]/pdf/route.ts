import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { PdfError, pdfFileName, pdfResponse, renderPdf } from "@/lib/pdf";

export const maxDuration = 60;

/** Admin PDF of the preview: works for drafts too. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("trials").select("report_no").eq("id", id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  try {
    const pdf = await renderPdf(`${req.nextUrl.origin}/admin/trials/${id}/preview`, req.cookies.getAll());
    return pdfResponse(pdf, pdfFileName((data as { report_no: string | null }).report_no));
  } catch (e) {
    console.error("pdf failed", e);
    const stage = e instanceof PdfError ? e.stage : "setup";
    return new Response(`PDF could not be created (step: ${stage}).`, { status: 500, headers: { "X-Pdf-Error": stage } });
  }
}
