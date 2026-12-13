"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BASICS, CONDITIONS, CREW, RATING_LABELS, RECOMMENDATION, RESULTS_TIME, SAFETY, SITE_SYSTEM, TRIAL_AREA, WATER_EQUIPMENT, type FieldDef } from "@/lib/fields";
import { calculate, fmtNum, fmtPct } from "@/lib/calc";
import { RATING_KEYS, type NextStep, type Photo, type PhotoPair, type Trial, type Video } from "@/lib/types";
import { Fields, RatingInput, Section, TextList } from "./inputs";
import { useAutosave, type SaveStatus } from "./useAutosave";
import { MediaProvider, useMedia } from "./media/MediaProvider";
import MediaStep from "./media/MediaStep";
import PublishStep from "./PublishStep";

export const STEPS = [
  { id: "basics", label: "Basics" },
  { id: "site", label: "Site & area" },
  { id: "conditions", label: "Conditions" },
  { id: "results", label: "Results" },
  { id: "media", label: "Media" },
  { id: "narrative", label: "Narrative" },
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

function EditorInner({ trial: initial, siteUrl, initialStep }: EditorProps) {
  const { trial, set, status, flush, patchLocal } = useAutosave(initial);
  const [step, setStep] = useState<StepId>(STEPS.some((s) => s.id === initialStep) ? (initialStep as StepId) : "basics");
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
        {step === "basics" && (
          <Section title="Basics">
            <Fields defs={BASICS} trial={trial} set={set} />
          </Section>
        )}

        {step === "site" && (
          <>
            <Section title="Site & system">
              <Fields defs={SITE_SYSTEM} trial={trial} set={set} />
            </Section>
            <Section title="Trial area">
              <Fields defs={TRIAL_AREA} trial={trial} set={set} />
            </Section>
          </>
        )}

        {step === "conditions" && (
          <>
            <Section title="Conditions">
              <Fields defs={CONDITIONS} trial={trial} set={set} />
            </Section>
            <Section title="Crew">
              <Fields defs={CREW} trial={trial} set={set} />
            </Section>
            <Section title="Water & equipment">
              <Fields defs={WATER_EQUIPMENT} trial={trial} set={set} />
            </Section>
          </>
        )}

        {step === "results" && <ResultsStep trial={trial} set={set} />}

        {step === "media" && <MediaStep trial={trial} set={set} />}

        {step === "narrative" && <NarrativeStep trial={trial} set={set} />}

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

function ResultsStep({ trial, set }: StepProps) {
  const c = calculate(trial);
  const calcRows: [string, string | null][] = [
    ["m²/h (spraying)", c.m2PerHourSpraying !== null ? fmtNum(c.m2PerHourSpraying, "en") : null],
    ["m²/h (incl. setup)", c.m2PerHourOnsite !== null ? fmtNum(c.m2PerHourOnsite, "en") : null],
    ["Water L/m²", c.litersPerM2 !== null ? fmtNum(c.litersPerM2, "en", 2) : null],
    ["String current change", c.current ? fmtPct(c.current.pct, "en") : null],
    ["String power change", c.power ? fmtPct(c.power.pct, "en") : null],
  ];
  return (
    <>
      <Section title="Time">
        <Fields defs={RESULTS_TIME} trial={trial} set={set} />
      </Section>
      <Section title="Visual rating (1 = poor, 5 = excellent)" hint="Tap again to clear. Leave empty to hide.">
        <div className="space-y-3">
          {RATING_KEYS.map((k) => (
            <RatingInput
              key={k}
              label={RATING_LABELS[k].en}
              value={trial.visual_ratings?.[k]}
              onChange={(v) => {
                const next = { ...(trial.visual_ratings ?? {}) };
                if (v === undefined) delete next[k];
                else next[k] = v;
                set("visual_ratings", next);
              }}
            />
          ))}
        </div>
      </Section>
      <Section title="Performance before / after (optional)" hint="% change shows only when both before and after are filled.">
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
        </div>
      </Section>
      <Section title="Safety">
        <Fields defs={SAFETY} trial={trial} set={set} />
      </Section>
      <Section title="Auto-calculated" hint="Shown on the client page only when the inputs exist.">
        <dl className="divide-y divide-line">
          {calcRows.map(([k, v]) => (
            <div key={k} className="flex justify-between py-2">
              <dt>{k}</dt>
              <dd className={v ? "font-bold" : "text-muted"}>{v ?? "needs inputs"}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}

function NarrativeStep({ trial, set }: StepProps) {
  const steps: NextStep[] = trial.next_steps ?? [];
  const setStep = (i: number, patch: Partial<NextStep>) => set("next_steps", steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <>
      <Section title="Summary" hint="2–4 sentences. Shown near the top of the client page.">
        <textarea
          rows={5}
          className="field-input"
          aria-label="Summary"
          value={trial.summary ?? ""}
          onChange={(e) => set("summary", e.target.value === "" ? null : e.target.value)}
        />
      </Section>
      <Section title="Observations">
        <TextList items={trial.observations ?? []} onChange={(v) => set("observations", v)} addLabel="Add observation" />
      </Section>
      <Section title="Limitations">
        <TextList items={trial.limitations ?? []} onChange={(v) => set("limitations", v)} addLabel="Add limitation" />
      </Section>
      <Section title="Recommendation">
        <Fields defs={RECOMMENDATION} trial={trial} set={set} />
      </Section>
      <Section title="Next steps">
        <div className="space-y-3">
          {steps.map((s, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-line p-3">
              <input className="field-input" placeholder="Action" aria-label="Action" value={s.action} onChange={(e) => setStep(i, { action: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className="field-input" placeholder="Owner" aria-label="Owner" value={s.owner ?? ""} onChange={(e) => setStep(i, { owner: e.target.value })} />
                <input className="field-input" type="date" aria-label="Date" value={s.date ?? ""} onChange={(e) => setStep(i, { date: e.target.value })} />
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
      </Section>
    </>
  );
}
