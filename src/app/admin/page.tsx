import Link from "next/link";
import { Suspense } from "react";
import CopyLinkButton from "@/components/admin/CopyLinkButton";
import DeleteTrialButton from "@/components/admin/DeleteTrialButton";
import { requireAdmin } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { fmtDate, timeAgo } from "@/lib/format";
import type { TrialStats } from "@/lib/types";

export const metadata = { title: "Trials · SCS" };

type Row = {
  id: string;
  checklist: unknown;
  client_company: string;
  site_name: string;
  city: string | null;
  trial_date: string;
  status: "draft" | "published";
  slug: string | null;
  report_no: string | null;
  pin: string | null;
  expires_at: string | null;
  is_demo: boolean;
};

async function TrialList({ editing }: { editing: boolean }) {
  const { supabase } = await requireAdmin();
  const [{ data: trials }, { data: stats }] = await Promise.all([
    supabase
      .from("trials")
      .select("id, client_company, site_name, city, trial_date, status, slug, report_no, pin, expires_at, is_demo, checklist")
      .order("trial_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("trial_stats").select("*"),
  ]);
  const statMap = new Map((stats as TrialStats[] | null)?.map((s) => [s.trial_id, s]) ?? []);
  const rows = (trials as Row[] | null) ?? [];

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-line bg-white p-8 text-center">
        <p className="text-lg font-semibold">No trials yet</p>
        <p className="text-muted">Tap “New trial” to start your first report.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {rows.map((t) => {
        const s = statMap.get(t.id);
        const url = t.slug ? `${siteUrl()}/t/${t.slug}` : null;
        const expired = t.expires_at && new Date(t.expires_at) < new Date();
        return (
          <li key={t.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <Link href={`/admin/trials/${t.id}`} className="block">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold text-navy">{t.client_company}</p>
                  <p className="truncate text-[15px]">
                    {t.site_name}
                    {t.city ? `, ${t.city}` : ""}
                  </p>
                  <p className="text-sm text-muted">
                    {fmtDate(t.trial_date)} · {t.report_no}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                    t.status === "published" ? (expired ? "bg-amber-100 text-amber-900" : "bg-teal-dark text-white") : "bg-soft text-muted"
                  }`}
                >
                  {t.status === "published" ? (expired ? "Expired" : "Published") : "Draft"}
                </span>
              </div>
              <p className="mt-2 text-[15px]">
                {s && s.views > 0 ? (
                  <>
                    <span className="font-bold text-teal-dark">👁 {s.views} view{s.views === 1 ? "" : "s"}</span>
                    <span className="text-muted"> · last {timeAgo(s.last_viewed_at)}</span>
                    {s.video_plays > 0 && <span className="text-muted"> · ▶ {s.video_plays} video play{s.video_plays === 1 ? "" : "s"}</span>}
                  </>
                ) : (
                  <span className="text-muted">Not opened yet</span>
                )}
                {t.pin && <span className="text-muted"> · 🔒 PIN</span>}
                {openChecklist(t.checklist) > 0 && (
                  <span className="ml-1 rounded bg-amber-100 px-1.5 text-sm font-bold text-amber-900">☑ {openChecklist(t.checklist)} to do</span>
                )}
                {t.is_demo && <span className="ml-1 rounded bg-amber-200 px-1.5 text-sm font-bold">DEMO</span>}
              </p>
            </Link>
            {!editing && url && t.status === "published" && (
              <div className="mt-3 flex gap-2">
                <CopyLinkButton url={url} className="btn btn-outline flex-1" />
                <a href={url} target="_blank" rel="noopener" className="btn btn-ghost">
                  Open
                </a>
              </div>
            )}
            {editing && <DeleteTrialButton id={t.id} name={t.client_company} />}
          </li>
        );
      })}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
      ))}
    </ul>
  );
}

type PageProps = { searchParams: Promise<{ edit?: string }> };

async function ListHeader({ searchParams }: PageProps) {
  const editing = (await searchParams).edit === "1";
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <h1 className="flex-1 text-2xl font-bold text-navy">Trials</h1>
        {editing ? (
          <Link href="/admin" className="btn btn-primary min-h-11 px-4">
            Done
          </Link>
        ) : (
          <Link href="/admin?edit=1" className="btn btn-outline min-h-11 px-4">
            ✎ Edit
          </Link>
        )}
      </div>
      {editing && <p className="mb-3 text-[15px] text-muted">Tap “Delete trial” on the ones you want to remove. Tap Done when finished.</p>}
      <Suspense fallback={<ListSkeleton />}>
        <TrialList editing={editing} />
      </Suspense>
    </>
  );
}

export default function AdminHome(props: PageProps) {
  return (
    <main className="mx-auto max-w-3xl px-3 pb-28 pt-4">
      <Suspense fallback={<ListSkeleton />}>
        <ListHeader {...props} />
      </Suspense>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 p-3 backdrop-blur pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl">
          <Link href="/admin/trials/new" className="btn btn-primary w-full text-lg">
            + New trial
          </Link>
        </div>
      </div>
    </main>
  );
}

function openChecklist(list: unknown): number {
  return Array.isArray(list) ? list.filter((i) => i && typeof i === "object" && !(i as { done?: boolean }).done).length : 0;
}
