"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CORE_RESULTS, INFO, RATING_LABELS, RECOMMENDATION, type FieldDef } from "@/lib/fields";
import { calculate, fmtNum, fmtPct } from "@/lib/calc";
import { RATING_KEYS, type LibraryParam, type NextStep, type Photo, type PhotoPair, type Trial, type Video } from "@/lib/types";
import { Fields, More, RatingInput, Section, TextList } from "./inputs";
import ParamsSection from "./ParamsSection";
import Checklist from "./Checklist";
import { useAutosave, type SaveStatus } from "./useAutosave";
import { MediaProvider, useMedia } from "./media/MediaProvider";
import MediaStep from "./media/MediaStep";
import PublishStep from "./PublishStep";

export const STEPS = [
  { id: "info", label: "Info" },
  { id: "results", label: "Results" },
  { id: "media", label: "Photos & videos" },
  { id: "publish", label: "Publish" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

export type EditorProps = {
  trial: Trial;
  photos: Photo[];
  pairs: PhotoPair[];
  videos: Video[];
  urls: Record<string, string>;
  siteUrl: string;
  initialStep: string;
  library: LibraryParam[];
};

const num = (key: keyof Trial, en: string, unit: string, int = false): FieldDef => ({ key, type: int ? "int" : "number", label: { en, id: en }, unit });

function SaveBadge({ status }: { status: SaveStatus }) {
  const map: Record<SaveStatus, [string, string]> = {
    saved: ["✓ Saved", "text-teal-dark"],
    saving: ["Saving…", "text-muted"],
    pending: ["Saving…", "text-muted"],
    offline: ["Offline – kept on phone", "text-amber-700"],
    error: ["Retrying save…", "text-red-700"],
  };
  const [text, cls] = map[status];
  return (
    <span className={`text-sm font-bold ${cls}`} role="status" aria-live="polite">
      {text}
    </span>
  );
}

function UploadBadge() {
  const { queue } = useMedia();
  const active = queue.filter((q) => q.status === "processing" || q.status === "uploading" || q.status === "queued").length;
  const failed = queue.filter((q) => q.status === "error").length;
  if (!active && !failed) return null;
  return (
    <span className={`text-sm font-bold ${failed ? "text-red-700" : "text-navy"}`}>
      {active ? `⬆ ${active} uploading` : ""} {failed ? `⚠ ${failed} failed` : ""}
    </span>
  );
}

export default function TrialEditor(props: EditorProps) {
  return (
    <MediaProvider trialId={props.trial.id} initialPhotos={props.photos} initialPairs={props.pairs} initialVideos={props.videos} initialUrls={props.urls}>
      <EditorInner {...props} />
    </MediaProvider>
  );
}

function EditorInner({ trial: initial, siteUrl, initialStep, library }: EditorProps) {
  const { trial, set, status, flush, patchLocal } = useAutosave(initial);
  const [step, setStep] = useState<StepId>(STEPS.some((s) => s.id === initialStep) ? (initialStep as StepId) : "info");
  const idx = STEPS.findIndex((s) => s.id === step);

  // Keep the step in the URL (without a server round trip) so a reload returns to the same place.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("step", step);
    window.history.replaceState(window.history.state, "", url);
    window.scrollTo({ top: 0 });
  }, [step]);

  const go = (s: StepId) => {
    void flush();
    setStep(s);
  };

  return (
    <div className="mx-auto max-w-3xl pb-32">
      <div className="sticky top-14 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div className="flex items-center gap-2 px-3 pt-2">
          <Link href="/admin" className="flex min-h-11 items-center pr-2 font-semibold text-navy" onClick={() => void flush()}>
            ←
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-navy">{trial.client_company}</p>
            <p className="truncate text-xs text-muted">
              {trial.report_no} · {trial.status === "published" ? "Published" : "Draft"}
            </p>
          </div>
          <div className="flex flex-col items-end">
            <SaveBadge status={status} />
            <UploadBadge />
          </div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-2 py-2" aria-label="Steps">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(s.id)}
              aria-current={s.id === step ? "step" : undefined}
              className={`min-h-11 shrink-0 rounded-full px-3 text-sm font-bold ${
                s.id === step ? "bg-navy text-white" : "bg-soft text-navy"
              }`}
            >
              {i + 1}. {s.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="space-y-4 px-3 pt-4">
        {step === "info" && (
          <>
            <Checklist trial={trial} set={set} />
            <Section title="Trial info">
              <Fields defs={INFO} trial={trial} set={set} />
            </Section>
          </>
        )}

        {step === "results" && (
          <>
            {(trial.checklist ?? []).some((i) => !i.done) && <Checklist trial={trial} set={set} />}
            <ResultsStep trial={trial} set={set} library={library} />
          </>
        )}

        {step === "media" && <MediaStep trial={trial} set={set} />}

        {step === "publish" && <PublishStep trial={trial} set={set} patchLocal={patchLocal} flush={flush} siteUrl={siteUrl} />}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur pb-[max(10px,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-3xl gap-2 px-3 pt-2.5">
          <button type="button" className="btn btn-outline flex-1" disabled={idx === 0} onClick={() => go(STEPS[idx - 1].id)}>
            ← Back
          </button>
          <Link href={`/admin/trials/${trial.id}/preview`} className="btn btn-ghost px-3" onClick={() => void flush()}>
            Preview
          </Link>
          {idx < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary flex-1" onClick={() => go(STEPS[idx + 1].id)}>
              Next →
            </button>
          ) : (
            <Link href="/admin" className="btn btn-primary flex-1" onClick={() => void flush()}>
              Done
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

type StepProps = { trial: Trial; set: <K extends keyof Trial>(key: K, value: Trial[K]) => void };

const filled = (...vals: unknown[]) => vals.some((v) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0));

function ResultsStep({ trial, set, library }: StepProps & { library: LibraryParam[] }) {
  const c = calculate(trial);
  const auto: [string, string | null, string][] = [
    ["Speed", c.m2PerHourSpraying !== null ? `${fmtNum(c.m2PerHourSpraying, "en", 0)} m²/h` : null, "needs area + spraying time"],
    ["Water per m²", c.litersPerM2 !== null ? `${fmtNum(c.litersPerM2, "en", 2)} L/m²` : null, "needs area + water used"],
  ];
  const steps: NextStep[] = trial.next_steps ?? [];
  const setNext = (i: number, patch: Partial<NextStep>) => set("next_steps", steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const ratings = trial.visual_ratings ?? {};

  return (
    <>
      <Section title="Main results" hint="Fill what you have. Empty fields are not shown to the client.">
        <Fields defs={CORE_RESULTS} trial={trial} set={set} />
        <div className="mt-4 rounded-xl bg-soft p-3">
          <p className="mb-1 text-sm font-bold text-navy">Calculated for you</p>
          {auto.map(([k, v, need]) => (
            <p key={k} className="flex justify-between py-0.5">
              <span>{k}</span>
              <b className={v ? "" : "font-normal text-muted"}>{v ?? need}</b>
            </p>
          ))}
        </div>
      </Section>

      <ParamsSection trial={trial} set={set} initialLibrary={library} />

      <Section title="Summary for the client" hint="2–3 simple sentences. Shown at the top of the client page.">
        <textarea
          rows={4}
          className="field-input"
          aria-label="Summary"
          placeholder="Contoh: Drone membersihkan 450 m² dalam 30 menit tanpa ada yang naik ke atap. Panel bersih merata dan tidak ada bercak air."
          value={trial.summary ?? ""}
          onChange={(e) => set("summary", e.target.value === "" ? null : e.target.value)}
        />
      </Section>

      <h2 className="px-1 pt-2 text-sm font-bold uppercase tracking-wide text-muted">More (optional)</h2>

      <More title="Recommendation & next steps" hasData={filled(trial.rec_frequency, trial.rec_program, trial.rec_first_visit_month, steps)}>
        <Fields defs={RECOMMENDATION} trial={trial} set={set} />
        <p className="mb-2 mt-5 font-bold">Next steps</p>
        <div className="space-y-3">
          {steps.map((s, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-line p-3">
              <input className="field-input" placeholder="Action" aria-label="Action" value={s.action} onChange={(e) => setNext(i, { action: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className="field-input" placeholder="Owner" aria-label="Owner" value={s.owner ?? ""} onChange={(e) => setNext(i, { owner: e.target.value })} />
                <input className="field-input" type="date" aria-label="Date" value={s.date ?? ""} onChange={(e) => setNext(i, { date: e.target.value })} />
              </div>
              <button type="button" className="btn btn-ghost w-full text-red-700" onClick={() => set("next_steps", steps.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-outline w-full" onClick={() => set("next_steps", [...steps, { action: "" }])}>
            + Add next step
          </button>
        </div>
      </More>

      <More title="Visual rating (1–5)" hasData={Object.keys(ratings).length > 0}>
        <p className="mb-3 text-sm text-muted">1 = poor, 5 = excellent. Tap again to clear.</p>
        <div className="space-y-3">
          {RATING_KEYS.map((k) => (
            <RatingInput
              key={k}
              label={RATING_LABELS[k].en}
              value={ratings[k]}
              onChange={(v) => {
                const next = { ...ratings };
                if (v === undefined) delete next[k];
                else next[k] = v;
                set("visual_ratings", next);
              }}
            />
          ))}
        </div>
      </More>

      <More
        title="Power / current before & after"
        hasData={filled(trial.perf_current_before_a, trial.perf_current_after_a, trial.perf_power_before_kw, trial.perf_power_after_kw)}
      >
        <p className="mb-3 text-sm text-muted">The % change shows only when both before and after are filled.</p>
        <div className="space-y-5">
          <div>
            <p className="mb-2 font-bold">String current</p>
            <div className="grid grid-cols-2 gap-3">
              <Fields defs={[num("perf_current_before_a", "Before", "A"), num("perf_current_before_irr", "Irradiance", "W/m²")]} trial={trial} set={set} />
              <Fields defs={[num("perf_current_after_a", "After", "A"), num("perf_current_after_irr", "Irradiance", "W/m²")]} trial={trial} set={set} />
            </div>
          </div>
          <div>
            <p className="mb-2 font-bold">String power</p>
            <div className="grid grid-cols-2 gap-3">
              <Fields defs={[num("perf_power_before_kw", "Before", "kW"), num("perf_power_before_irr", "Irradiance", "W/m²")]} trial={trial} set={set} />
              <Fields defs={[num("perf_power_after_kw", "After", "kW"), num("perf_power_after_irr", "Irradiance", "W/m²")]} trial={trial} set={set} />
            </div>
          </div>
          {(c.current || c.power) && (
            <p className="rounded-xl bg-soft p-3">
              {c.current && <>Current: <b>{fmtPct(c.current.pct, "en")}</b> </>}
              {c.power && <>Power: <b>{fmtPct(c.power.pct, "en")}</b></>}
            </p>
          )}
        </div>
      </More>

      <More title="Notes: observations & limitations" hasData={filled(trial.observations, trial.limitations)}>
        <p className="mb-2 font-bold">Observations</p>
        <TextList items={trial.observations ?? []} onChange={(v) => set("observations", v)} addLabel="Add observation" />
        <p className="mb-2 mt-5 font-bold">Limitations</p>
        <TextList items={trial.limitations ?? []} onChange={(v) => set("limitations", v)} addLabel="Add limitation" />
      </More>
    </>
  );
}
