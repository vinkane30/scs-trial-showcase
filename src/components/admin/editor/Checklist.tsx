"use client";

import { useState } from "react";
import { uuid } from "@/lib/media-client";
import { getBrowserClient } from "@/lib/supabase/client";
import type { ChecklistItem, Trial } from "@/lib/types";

type SetFn = <K extends keyof Trial>(key: K, value: Trial[K]) => void;

/** Private to-do list for this trial. Only the admin sees it; never on the client page. */
export default function Checklist({ trial, set }: { trial: Trial; set: SetFn }) {
  const items = trial.checklist ?? [];
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const done = items.filter((i) => i.done).length;

  const update = (list: ChecklistItem[]) => set("checklist", list);
  const add = () => {
    const text = draft.trim();
    if (!text) return;
    update([...items, { id: uuid(), text, done: false }]);
    setDraft("");
  };

  return (
    <section className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4" aria-labelledby="checklist-h">
      <div className="flex items-baseline gap-2">
        <h2 id="checklist-h" className="flex-1 text-lg font-bold text-navy">
          ☑ Checklist
        </h2>
        {items.length > 0 && (
          <span className={`text-sm font-bold ${done === items.length ? "text-teal-dark" : "text-amber-800"}`}>
            {done}/{items.length} done
          </span>
        )}
      </div>
      <p className="mb-3 text-sm text-muted">Only you see this. The client never does.</p>

      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-2 rounded-xl bg-white p-2">
            <input
              type="checkbox"
              className="h-7 w-7 shrink-0 accent-[#166b6b]"
              checked={it.done}
              aria-label={it.text}
              onChange={(e) => update(items.map((x) => (x.id === it.id ? { ...x, done: e.target.checked } : x)))}
            />
            {editing === it.id ? (
              <input
                className="field-input"
                defaultValue={it.text}
                aria-label="Edit item"
                autoFocus
                onBlur={(e) => {
                  const text = e.target.value.trim();
                  if (text) update(items.map((x) => (x.id === it.id ? { ...x, text } : x)));
                  setEditing(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
            ) : (
              <button
                type="button"
                className={`min-h-11 flex-1 text-left font-semibold ${it.done ? "text-muted line-through" : ""}`}
                onClick={() => setEditing(it.id)}
                aria-label={`Edit: ${it.text}`}
              >
                {it.text}
              </button>
            )}
            <button
              type="button"
              className="flex min-h-11 min-w-11 items-center justify-center text-lg text-muted"
              aria-label={`Remove: ${it.text}`}
              onClick={() => update(items.filter((x) => x.id !== it.id))}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex gap-2">
        <input
          className="field-input"
          placeholder="Add an item…"
          aria-label="New checklist item"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn btn-primary px-4" onClick={add} disabled={!draft.trim()}>
          Add
        </button>
      </div>

      {items.length > 0 && (
        <button
          type="button"
          className="mt-2 min-h-11 w-full text-sm font-bold text-navy"
          onClick={async () => {
            const { error } = await getBrowserClient()
              .from("settings")
              .update({ checklist_template: items.map((i) => i.text) })
              .eq("id", 1);
            setMsg(error ? `Not saved: ${error.message}` : "✓ New trials will start with this list.");
          }}
        >
          Use this list for every new trial
        </button>
      )}
      {msg && (
        <p role="status" className="text-center text-sm font-semibold text-navy">
          {msg}
        </p>
      )}
    </section>
  );
}
