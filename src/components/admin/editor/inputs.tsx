"use client";

import { useId, useState } from "react";
import type { FieldDef } from "@/lib/fields";
import type { Trial } from "@/lib/types";

type SetFn = <K extends keyof Trial>(key: K, value: Trial[K]) => void;

function parseNum(text: string, int: boolean): number | null {
  const t = text.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = int ? parseInt(t, 10) : parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

function NumberInput({
  value,
  onChange,
  int,
  id,
  unit,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  int: boolean;
  id: string;
  unit?: string;
}) {
  const [text, setText] = useState(value === null || value === undefined ? "" : String(value).replace(".", ","));
  // Keep the text in sync if the value changes from outside (e.g. restored draft).
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (parseNum(text, int) !== value) setText(value === null ? "" : String(value).replace(".", ","));
  }
  return (
    <div className="flex items-stretch">
      <input
        id={id}
        className={`field-input ${unit ? "rounded-r-none" : ""}`}
        inputMode={int ? "numeric" : "decimal"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseNum(e.target.value, int);
          setLastValue(n);
          onChange(n);
        }}
      />
      {unit && (
        <span className="flex min-w-14 items-center justify-center rounded-r-[10px] border-2 border-l-0 border-[#8a99a8] bg-soft px-2 font-semibold text-muted">
          {unit}
        </span>
      )}
    </div>
  );
}

export function Field({ def, trial, set, onRemove }: { def: FieldDef; trial: Trial; set: SetFn; onRemove?: () => void }) {
  const id = useId();
  const raw = trial[def.key] as unknown;
  const label = (
    <div className="mb-1 flex items-center gap-2">
      <label htmlFor={id} className="block flex-1 font-semibold">
        {def.label.en}
        {def.required && " *"}
      </label>
      {onRemove && <RemoveButton label={def.label.en} onClick={onRemove} />}
    </div>
  );
  const setAny = (v: unknown) => set(def.key, v as never);

  let input: React.ReactNode;
  switch (def.type) {
    case "number":
    case "int":
      input = <NumberInput id={id} value={(raw as number | null) ?? null} int={def.type === "int"} unit={def.unit} onChange={setAny} />;
      break;
    case "textarea":
      input = (
        <textarea
          id={id}
          rows={3}
          className="field-input"
          value={(raw as string | null) ?? ""}
          onChange={(e) => setAny(e.target.value === "" ? null : e.target.value)}
        />
      );
      break;
    case "select":
      input = (
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby={id}>
          {def.options!.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={raw === o.value}
              onClick={() => setAny(raw === o.value ? null : o.value)}
              className={`min-h-12 rounded-xl border-2 px-2 font-semibold ${
                raw === o.value ? "border-navy bg-navy text-white" : "border-[#8a99a8] bg-white"
              }`}
            >
              {o.label.en}
            </button>
          ))}
        </div>
      );
      return (
        <div>
          <div className="mb-1 flex items-center gap-2">
            <p id={id} className="flex-1 font-semibold">
              {def.label.en}
            </p>
            {onRemove && <RemoveButton label={def.label.en} onClick={onRemove} />}
          </div>
          {input}
        </div>
      );
    default:
      input = (
        <input
          id={id}
          type={def.type === "text" ? "text" : def.type}
          className="field-input"
          placeholder={def.placeholder}
          value={(raw as string | null)?.slice(0, def.type === "time" ? 5 : undefined) ?? ""}
          onChange={(e) => setAny(e.target.value === "" ? (def.required ? "" : null) : e.target.value)}
        />
      );
  }
  return (
    <div>
      {label}
      {input}
      {def.help && <p className="mt-1 text-sm text-muted">{def.help}</p>}
      {def.required && !raw && <p className="mt-1 text-sm font-semibold text-red-700">Required – not saved while empty.</p>}
    </div>
  );
}

export function Fields({ defs, trial, set }: { defs: FieldDef[]; trial: Trial; set: SetFn }) {
  return (
    <div className="space-y-4">
      {defs.map((d) => (
        <Field key={d.key} def={d} trial={trial} set={set} />
      ))}
    </div>
  );
}

export function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="text-lg font-bold text-navy">{title}</h2>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Editable list of short texts (observations, limitations). */
export function TextList({ items, onChange, addLabel }: { items: string[]; onChange: (v: string[]) => void; addLabel: string }) {
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex gap-2">
          <textarea
            rows={2}
            className="field-input"
            value={it}
            aria-label={`Item ${i + 1}`}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <button
            type="button"
            className="btn btn-ghost min-w-12 px-2 text-xl"
            aria-label="Remove"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-outline w-full" onClick={() => onChange([...items, ""])}>
        + {addLabel}
      </button>
    </div>
  );
}

export function RatingInput({ value, onChange, label }: { value: number | undefined; onChange: (v: number | undefined) => void; label: string }) {
  return (
    <div>
      <p className="mb-1 font-semibold">{label}</p>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(value === n ? undefined : n)}
            className={`min-h-12 rounded-xl border-2 text-lg font-bold ${
              value === n ? "border-teal-dark bg-teal-dark text-white" : "border-[#8a99a8] bg-white"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Remove ${label}`} className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-lg text-muted">
      ✕
    </button>
  );
}

/** Collapsible block for optional extras; opens by itself when it already has content. */
export function More({ title, hasData, children }: { title: string; hasData: boolean; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-line bg-white" open={hasData || undefined}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 font-bold text-navy">
        <span className="flex-1">{title}</span>
        {hasData && <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-bold text-teal-dark">filled</span>}
        <span aria-hidden className="transition-transform group-open:rotate-180">⌄</span>
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
