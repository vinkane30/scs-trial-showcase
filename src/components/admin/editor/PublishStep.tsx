"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteTrial, duplicateTrial, publishTrial, setExpiry, setPin, unpublishTrial } from "@/app/admin/actions";
import CopyLinkButton from "@/components/admin/CopyLinkButton";
import { CTA } from "@/lib/fields";
import { MEDIA_BUCKET } from "@/lib/env";
import { fmtDate } from "@/lib/format";
import { uploadSimple, uuid } from "@/lib/media-client";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Trial } from "@/lib/types";
import { Fields, Section } from "./inputs";
import { useMedia } from "./media/MediaProvider";

type Props = {
  trial: Trial;
  set: <K extends keyof Trial>(key: K, value: Trial[K]) => void;
  patchLocal: (p: Partial<Trial>) => void;
  flush: () => Promise<void>;
  siteUrl: string;
};

function jakartaDate(iso: string) {
  return new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
}

export default function PublishStep({ trial, set, patchLocal, flush, siteUrl }: Props) {
  const { photos, videos, pairs } = useMedia();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [pin, setPinText] = useState(trial.pin ?? "");
  const [expiry, setExpiryText] = useState(trial.expires_at ? jakartaDate(trial.expires_at) : "");
  const [showQr, setShowQr] = useState(false);
  const url = trial.slug ? `${siteUrl}/t/${trial.slug}` : null;
  const published = trial.status === "published";
  const expired = !!trial.expires_at && new Date(trial.expires_at) < new Date();

  const run = (fn: () => Promise<void>) =>
    start(async () => {
      setMsg(null);
      await fn();
    });

  const warnings: string[] = [];
  const openItems = (trial.checklist ?? []).filter((i) => !i.done);
  for (const i of openItems) warnings.push(`Checklist not done: ${i.text}`);
  if (photos.length === 0) warnings.push("No photos yet.");
  if (pairs.length === 0 && photos.length > 0) warnings.push("No before/after pairs yet.");
  if (!trial.summary) warnings.push("No summary written.");
  if (!trial.cta_whatsapp) warnings.push("No WhatsApp number: the client won't see the chat button.");

  const shareText = url
    ? `Halo, berikut hasil uji coba pembersihan panel surya SCS di ${trial.site_name}:\n${url}${trial.pin ? `\nPIN: ${trial.pin}` : ""}`
    : "";

  return (
    <div className="space-y-4">
      <Section title="Status">
        <p className="mb-3 text-lg">
          {published ? (
            <b className={expired ? "text-amber-700" : "text-teal-dark"}>{expired ? "Published, but the link has expired" : "● Published – the link works"}</b>
          ) : (
            <b className="text-muted">● Draft – the client can’t see it</b>
          )}
        </p>
        {!published && warnings.length > 0 && (
          <ul className="mb-3 list-disc space-y-1 rounded-xl bg-amber-50 p-3 pl-7 text-[15px] text-amber-950">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
        {!published ? (
          <button
            type="button"
            className="btn btn-teal w-full text-lg"
            disabled={pending}
            onClick={() =>
              run(async () => {
                await flush();
                const r = await publishTrial(trial.id);
                if (!r.ok) return setMsg(r.error);
                patchLocal({ status: "published", slug: r.slug, published_at: r.published_at });
              })
            }
          >
            {pending ? "Publishing…" : "Publish & get link"}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-danger w-full"
            disabled={pending}
            onClick={() =>
              confirm("Unpublish? The link will show “This report is no longer available”.") &&
              run(async () => {
                const r = await unpublishTrial(trial.id);
                if (!r.ok) return setMsg(r.error);
                patchLocal({ status: "draft" });
              })
            }
          >
            Unpublish
          </button>
        )}
        {msg && (
          <p role="alert" className="mt-2 font-semibold text-red-700">
            {msg}
          </p>
        )}
      </Section>

      {published && url && (
        <Section title="Share with the client">
          <p className="mb-3 break-all rounded-xl bg-soft p-3 font-mono text-[15px]">{url}</p>
          <div className="grid grid-cols-2 gap-2">
            <CopyLinkButton url={url} className="btn btn-outline" />
            <a className="btn bg-[#127b42] text-white" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener">
              Share via WhatsApp
            </a>
            <button type="button" className="btn btn-outline" onClick={() => setShowQr((s) => !s)}>
              {showQr ? "Hide QR code" : "Show QR code"}
            </button>
            <a className="btn btn-outline" href={url} target="_blank" rel="noopener">
              Open link
            </a>
          </div>
          {trial.pin && <p className="mt-2 text-sm text-muted">The WhatsApp message includes the PIN.</p>}
          {showQr && <QrBlock url={url} name={trial.report_no ?? "scs-trial"} />}
        </Section>
      )}

      <Section title="PIN (optional)" hint="4–6 digits. The client must type it once on their phone. Changing it logs out everyone who used the old PIN.">
        <div className="flex gap-2">
          <input
            className="field-input text-center text-xl tracking-[0.3em]"
            inputMode="numeric"
            maxLength={6}
            aria-label="PIN"
            value={pin}
            onChange={(e) => setPinText(e.target.value.replace(/\D/g, ""))}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending || pin.length < 4 || pin === trial.pin}
            onClick={() =>
              run(async () => {
                const r = await setPin(trial.id, pin);
                if (!r.ok) return setMsg(r.error);
                patchLocal({ pin, pin_version: r.pin_version });
              })
            }
          >
            Set PIN
          </button>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <p className="flex-1 text-[15px]">{trial.pin ? <>🔒 Current PIN: <b>{trial.pin}</b></> : "No PIN – anyone with the link can open it."}</p>
          {trial.pin && (
            <button
              type="button"
              className="btn btn-ghost text-red-700"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const r = await setPin(trial.id, null);
                  if (!r.ok) return setMsg(r.error);
                  setPinText("");
                  patchLocal({ pin: null, pin_version: r.pin_version });
                })
              }
            >
              Remove PIN
            </button>
          )}
        </div>
      </Section>

      <Section title="Expiry (optional)" hint="The link stops working after this day (Jakarta time).">
        <div className="flex gap-2">
          <input type="date" className="field-input" aria-label="Expiry date" value={expiry} onChange={(e) => setExpiryText(e.target.value)} />
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending || !expiry}
            onClick={() =>
              run(async () => {
                const r = await setExpiry(trial.id, expiry);
                if (!r.ok) return setMsg(r.error);
                patchLocal({ expires_at: r.expires_at });
              })
            }
          >
            Set
          </button>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <p className="flex-1 text-[15px]">{trial.expires_at ? `Expires after ${fmtDate(jakartaDate(trial.expires_at))}` : "Never expires."}</p>
          {trial.expires_at && (
            <button
              type="button"
              className="btn btn-ghost text-red-700"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const r = await setExpiry(trial.id, null);
                  if (!r.ok) return setMsg(r.error);
                  setExpiryText("");
                  patchLocal({ expires_at: null });
                })
              }
            >
              Remove
            </button>
          )}
        </div>
      </Section>

      <Section title="Client contact button" hint="Shown as “Chat via WhatsApp” at the bottom of the client page.">
        <Fields defs={CTA} trial={trial} set={set} />
      </Section>

      <QuotationBlock trial={trial} set={set} />

      <Section title="More">
        <p className="mb-3 text-[15px] text-muted">
          {photos.length} photos · {pairs.length} pairs · {videos.length} videos
        </p>
        <div className="grid gap-2">
          <button type="button" className="btn btn-outline" disabled={pending} onClick={() => run(async () => duplicateTrial(trial.id))}>
            Duplicate for a repeat visit (copies site info)
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={pending}
            onClick={() =>
              confirm("Delete this trial and all its photos and videos? This cannot be undone.") &&
              run(async () => {
                const r = await deleteTrial(trial.id);
                if (!r.ok) return setMsg(r.error);
                try {
                  localStorage.removeItem(`scs-outbox-${trial.id}`);
                } catch {}
                router.push("/admin");
              })
            }
          >
            Delete trial
          </button>
        </div>
      </Section>
    </div>
  );
}

function QrBlock({ url, name }: { url: string; name: string }) {
  const [png, setPng] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import("qrcode").then((QR) =>
      QR.toDataURL(url, { width: 1024, margin: 2, color: { dark: "#1F3A5F", light: "#FFFFFF" }, errorCorrectionLevel: "M" }).then((d) => alive && setPng(d)),
    );
    return () => {
      alive = false;
    };
  }, [url]);
  if (!png) return <p className="mt-3 text-muted">Making QR code…</p>;
  return (
    <div className="mt-3 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={png} alt="QR code for the report link" className="mx-auto w-64 rounded-xl border border-line" />
      <a href={png} download={`${name}-qr.png`} className="btn btn-primary mt-2 w-full">
        Download QR (PNG)
      </a>
    </div>
  );
}

function QuotationBlock({ trial, set }: { trial: Trial; set: Props["set"] }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Section title="Quotation PDF (optional)" hint="Adds a “Download quotation” button for the client.">
      <input
        ref={ref}
        type="file"
        accept="application/pdf"
        className="sr-only"
        aria-label="Choose quotation PDF"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          setErr(null);
          try {
            const path = `trials/${trial.id}/docs/quotation-${uuid()}.pdf`;
            await uploadSimple(f, path, "application/pdf");
            const old = trial.quotation_path;
            set("quotation_path", path);
            if (old) await getBrowserClient().storage.from(MEDIA_BUCKET).remove([old]);
          } catch (x) {
            setErr(x instanceof Error ? x.message : "Upload failed");
          } finally {
            setBusy(false);
          }
        }}
      />
      {trial.quotation_path ? <p className="mb-2 font-semibold">📄 Quotation uploaded</p> : <p className="mb-2 text-muted">No quotation.</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => ref.current?.click()}>
          {busy ? "Uploading…" : trial.quotation_path ? "Replace PDF" : "Upload PDF"}
        </button>
        {trial.quotation_path && (
          <button
            type="button"
            className="btn btn-ghost text-red-700"
            onClick={async () => {
              const old = trial.quotation_path!;
              set("quotation_path", null);
              await getBrowserClient().storage.from(MEDIA_BUCKET).remove([old]);
            }}
          >
            Remove
          </button>
        )}
      </div>
      {err && <p className="mt-2 font-semibold text-red-700">{err}</p>}
    </Section>
  );
}
