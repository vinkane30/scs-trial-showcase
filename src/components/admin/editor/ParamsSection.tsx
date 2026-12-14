"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CATALOG_FIELDS, PARAM_CATALOG, isRoField, type FieldDef } from "@/lib/fields";
import { uuid } from "@/lib/media-client";
import { getBrowserClient } from "@/lib/supabase/client";
import type { CustomParam, LibraryParam, Trial } from "@/lib/types";
import { Field, RemoveButton } from "./inputs";

type SetFn = <K extends keyof Trial>(key: K, value: Trial[K]) => void;

const hasValue = (v: unknown) => v !== null && v !== undefined && !(typeof v === "string" && v.trim() === "");
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function saveLibrary(list: LibraryParam[]) {
  const { error } = await getBrowserClient().from("settings").update({ param_library: list }).eq("id", 1);
  if (error) console.warn("could not save parameter list", error);
}

/**
 * "Other parameters": the standard extras the admin chose to show, plus custom parameters.
 * "+ Add parameter" opens a list of saved/standard parameters or creates a new one.
 */
export default function ParamsSection({ trial, set, initialLibrary }: { trial: Trial; set: SetFn; initialLibrary: LibraryParam[] }) {
  // Standard fields shown: those with a value when the page opened, plus those added now.
  const [shown, setShown] = useState<(keyof Trial)[]>(() => CATALOG_FIELDS.filter((d) => hasValue(trial[d.key])).map((d) => d.key));
  const [library, setLibrary] = useState<LibraryParam[]>(initialLibrary);
  const [picker, setPicker] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const custom = trial.custom_params ?? [];

  const setCustom = (list: CustomParam[]) => set("custom_params", list);
  const updateLibrary = (list: LibraryParam[]) => {
    setLibrary(list);
    void saveLibrary(list);
  };
  const remember = (p: LibraryParam, oldLabel?: string) => {
    const idx = library.findIndex((x) => sameName(x.label, oldLabel ?? p.label));
    const entry: LibraryParam = { label: p.label, label_en: p.label_en, unit: p.unit, big: p.big };
    updateLibrary(idx >= 0 ? library.map((x, i) => (i === idx ? entry : x)) : [...library, entry]);
  };

  const addCustom = (p: LibraryParam) => {
    const id = uuid();
    setCustom([...custom, { id, value: "", ...p }]);
    setFocusId(id);
    setPicker(false);
  };
  const addStandard = (key: keyof Trial) => {
    setShown((s) => [...s, key]);
    setPicker(false);
  };

  const ro = !!trial.uses_ro;
  const shownDefs = (shown.map((k) => CATALOG_FIELDS.find((d) => d.key === k)).filter(Boolean) as FieldDef[]).filter((d) => ro || !isRoField(d.key));

  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="text-lg font-bold text-navy">Other parameters</h2>
      <p className="mb-3 text-sm text-muted">Add any other number or detail the client asked for. Only what you add here is shown.</p>

      <div className="space-y-4">
        <label className="flex min-h-12 items-start gap-3 rounded-xl bg-soft p-3">
          <input
            type="checkbox"
            className="mt-0.5 h-7 w-7 shrink-0 accent-[#166b6b]"
            checked={ro}
            onChange={(e) => set("uses_ro", e.target.checked)}
          />
          <span>
            <span className="block font-semibold">Used pure water (RO/DI)</span>
            <span className="block text-sm text-muted">
              Tick only if this trial used RO/DI water. Unticked: the client sees nothing about pure water, RO or TDS.
            </span>
          </span>
        </label>
        {shownDefs.map((d) => (
          <Field
            key={d.key}
            def={d}
            trial={trial}
            set={set}
            onRemove={() => {
              set(d.key, null as never);
              setShown((s) => s.filter((k) => k !== d.key));
            }}
          />
        ))}

        {custom.map((p) =>
          editing === p.id ? (
            <ParamForm
              key={p.id}
              initial={p}
              submitLabel="Save"
              onCancel={() => setEditing(null)}
              onSubmit={(def) => {
                setCustom(custom.map((x) => (x.id === p.id ? { ...x, ...def } : x)));
                remember(def, p.label);
                setEditing(null);
              }}
            />
          ) : (
            <CustomValue
              key={p.id}
              p={p}
              autoFocus={focusId === p.id}
              onChange={(value) => setCustom(custom.map((x) => (x.id === p.id ? { ...x, value } : x)))}
              onEdit={() => setEditing(p.id)}
              onRemove={() => setCustom(custom.filter((x) => x.id !== p.id))}
            />
          ),
        )}

        {shownDefs.length === 0 && custom.length === 0 && <p className="rounded-xl bg-soft p-3 text-sm text-muted">No other parameters yet.</p>}

        <button type="button" className="btn btn-outline w-full" onClick={() => setPicker(true)}>
          + Add parameter
        </button>
      </div>

      {picker && (
        <ParamPicker
          library={library}
          usedCustom={custom}
          shown={shown}
          ro={ro}
          onClose={() => setPicker(false)}
          onAddStandard={addStandard}
          onAddSaved={addCustom}
          onCreate={(def) => {
            remember(def);
            addCustom(def);
          }}
          onDeleteSaved={(label) => updateLibrary(library.filter((x) => !sameName(x.label, label)))}
        />
      )}
    </section>
  );
}

function CustomValue({
  p,
  autoFocus,
  onChange,
  onEdit,
  onRemove,
}: {
  p: CustomParam;
  autoFocus: boolean;
  onChange: (v: string) => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="mb-1 flex items-center gap-1">
        <label htmlFor={id} className="flex-1 font-semibold">
          {p.label}
          {p.big && <span className="ml-2 rounded-full bg-soft px-2 py-0.5 text-xs font-bold text-teal-dark">big number</span>}
        </label>
        <button type="button" onClick={onEdit} aria-label={`Edit ${p.label}`} className="flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-navy">
          ✎ Edit
        </button>
        <RemoveButton label={p.label} onClick={onRemove} />
      </div>
      <div className="flex items-stretch">
        <input
          id={id}
          className={`field-input ${p.unit ? "rounded-r-none" : ""}`}
          value={p.value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
        />
        {p.unit && (
          <span className="flex min-w-14 items-center justify-center rounded-r-[10px] border-2 border-l-0 border-[#8a99a8] bg-soft px-2 font-semibold text-muted">
            {p.unit}
          </span>
        )}
      </div>
    </div>
  );
}

/** Create or edit a custom parameter's name, unit and display. */
function ParamForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<LibraryParam>;
  submitLabel: string;
  onSubmit: (p: LibraryParam) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [labelEn, setLabelEn] = useState(initial?.label_en ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "");
  const [big, setBig] = useState(!!initial?.big);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => nameRef.current?.focus(), []);
  return (
    <div className="space-y-3 rounded-xl border-2 border-navy p-3">
      <label className="block">
        <span className="mb-1 block font-semibold">Name (Bahasa Indonesia) *</span>
        <input ref={nameRef} className="field-input" value={label} placeholder="mis. Penurunan suhu modul" onChange={(e) => setLabel(e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Name in English (optional)</span>
        <input className="field-input" value={labelEn} placeholder="e.g. Module temperature drop" onChange={(e) => setLabelEn(e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Unit (optional)</span>
        <input className="field-input" value={unit} placeholder="e.g. °C, kWh, %" onChange={(e) => setUnit(e.target.value)} />
      </label>
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" className="h-6 w-6 accent-[#1F3A5F]" checked={big} onChange={(e) => setBig(e.target.checked)} />
        Show as a big number at the top of the client page
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!label.trim()}
          onClick={() =>
            onSubmit({
              label: label.trim(),
              label_en: labelEn.trim() || undefined,
              unit: unit.trim() || undefined,
              big: big || undefined,
            })
          }
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

function ParamPicker({
  library,
  usedCustom,
  shown,
  ro,
  onClose,
  onAddStandard,
  onAddSaved,
  onCreate,
  onDeleteSaved,
}: {
  library: LibraryParam[];
  usedCustom: CustomParam[];
  shown: (keyof Trial)[];
  ro: boolean;
  onClose: () => void;
  onAddStandard: (key: keyof Trial) => void;
  onAddSaved: (p: LibraryParam) => void;
  onCreate: (p: LibraryParam) => void;
  onDeleteSaved: (label: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [editList, setEditList] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);
  const used = (label: string) => usedCustom.some((c) => sameName(c.label, label));
  const groups = PARAM_CATALOG.map((g) => ({ ...g, fields: g.fields.filter((f) => !shown.includes(f.key) && (ro || !isRoField(f.key))) })).filter((g) => g.fields.length);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="picker-title"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-lg overflow-y-auto bg-soft p-0 backdrop:bg-black/40 sm:mx-auto sm:my-6 sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl"
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-white px-4 py-2">
        <h2 id="picker-title" className="flex-1 text-lg font-bold text-navy">
          Add parameter
        </h2>
        <button type="button" className="flex min-h-11 min-w-11 items-center justify-center text-2xl" aria-label="Close" onClick={() => dialogRef.current?.close()}>
          ✕
        </button>
      </div>

      <div className="space-y-4 p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <section className="rounded-2xl bg-white p-3">
          {creating ? (
            <ParamForm submitLabel="Add" onCancel={() => setCreating(false)} onSubmit={onCreate} />
          ) : (
            <button type="button" className="btn btn-primary w-full" onClick={() => setCreating(true)}>
              + Create a new parameter
            </button>
          )}
        </section>

        {library.length > 0 && (
          <section className="rounded-2xl bg-white p-3">
            <div className="mb-1 flex items-center">
              <h3 className="flex-1 font-bold text-navy">Your saved parameters</h3>
              <button type="button" className="min-h-11 px-2 text-sm font-bold text-navy" onClick={() => setEditList((v) => !v)}>
                {editList ? "Done" : "✎ Edit list"}
              </button>
            </div>
            <ul className="divide-y divide-line">
              {library.map((p) => (
                <li key={p.label} className="flex items-center gap-2">
                  {editList ? (
                    <>
                      <span className="flex-1 py-3">{p.label}</span>
                      <button
                        type="button"
                        className="min-h-11 px-3 font-bold text-red-700"
                        onClick={() => {
                          if (confirm(`Delete "${p.label}" from your saved list? Trials that already use it keep it.`)) onDeleteSaved(p.label);
                        }}
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={used(p.label)}
                      className="flex min-h-12 flex-1 items-center gap-2 text-left disabled:opacity-50"
                      onClick={() => onAddSaved(p)}
                    >
                      <span className="flex-1">
                        {p.label}
                        {p.unit && <span className="text-muted"> ({p.unit})</span>}
                      </span>
                      <span className="font-bold text-teal-dark">{used(p.label) ? "✓ added" : "+ Add"}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {groups.map((g) => (
          <section key={g.group} className="rounded-2xl bg-white p-3">
            <h3 className="mb-1 font-bold text-navy">{g.group}</h3>
            <ul className="divide-y divide-line">
              {g.fields.map((f) => (
                <li key={f.key}>
                  <button type="button" className="flex min-h-12 w-full items-center gap-2 text-left" onClick={() => onAddStandard(f.key)}>
                    <span className="flex-1">
                      {f.label.en}
                      {f.unit && <span className="text-muted"> ({f.unit})</span>}
                    </span>
                    <span className="font-bold text-teal-dark">+ Add</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
