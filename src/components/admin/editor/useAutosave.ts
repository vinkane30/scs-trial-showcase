"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Trial } from "@/lib/types";

export type SaveStatus = "saved" | "saving" | "pending" | "offline" | "error";

const REQUIRED: (keyof Trial)[] = ["client_company", "site_name", "trial_date"];

/**
 * Field-level autosave with an offline outbox.
 * Every change goes to localStorage first, then to Supabase (debounced).
 * If the phone loses signal, changes wait on the phone and are sent when it comes back.
 */
export function useAutosave(initial: Trial) {
  const id = initial.id;
  const storageKey = `scs-outbox-${id}`;
  const [trial, setTrial] = useState<Trial>(initial);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const outbox = useRef<Partial<Trial>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const flushRef = useRef<() => void>(() => {});

  const persist = useCallback(() => {
    try {
      if (Object.keys(outbox.current).length) localStorage.setItem(storageKey, JSON.stringify(outbox.current));
      else localStorage.removeItem(storageKey);
    } catch {
      /* storage full or private mode: still saves online */
    }
  }, [storageKey]);

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const snapshot = { ...outbox.current };
    if (Object.keys(snapshot).length === 0) {
      setStatus("saved");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setStatus("offline");
      return;
    }
    if (inFlight.current) {
      timer.current = setTimeout(() => flushRef.current(), 400);
      return;
    }
    inFlight.current = true;
    setStatus("saving");
    const { error } = await getBrowserClient().from("trials").update(snapshot).eq("id", id);
    inFlight.current = false;
    if (error) {
      console.warn("autosave failed", error);
      setStatus(navigator.onLine ? "error" : "offline");
      timer.current = setTimeout(() => flushRef.current(), 5000);
      return;
    }
    // Remove only what was sent and not changed again since.
    for (const k of Object.keys(snapshot) as (keyof Trial)[]) {
      if (JSON.stringify(outbox.current[k]) === JSON.stringify(snapshot[k])) delete outbox.current[k];
    }
    persist();
    setStatus(Object.keys(outbox.current).length ? "pending" : "saved");
    if (Object.keys(outbox.current).length) timer.current = setTimeout(() => flushRef.current(), 300);
  }, [id, persist]);
  useEffect(() => {
    flushRef.current = () => void flush();
  }, [flush]);

  const set = useCallback(
    <K extends keyof Trial>(key: K, value: Trial[K]) => {
      setTrial((t) => ({ ...t, [key]: value }));
      if (REQUIRED.includes(key) && (value === null || value === "")) return; // never save an empty required field
      outbox.current = { ...outbox.current, [key]: value };
      persist();
      setStatus("pending");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush, persist],
  );

  /** Update local state only (for values already saved by a server action). */
  const patchLocal = useCallback((patch: Partial<Trial>) => setTrial((t) => ({ ...t, ...patch })), []);

  // Recover unsent changes from a previous session (e.g. phone died on the roof).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Trial>;
        outbox.current = { ...saved, ...outbox.current };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage
        setTrial((t) => ({ ...t, ...saved }));
        void flush();
      }
    } catch {
      /* ignore */
    }
    const onOnline = () => void flush();
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    const onOffline = () => setStatus((s) => (s === "saved" ? s : "offline"));
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush, storageKey]);

  return { trial, set, status, flush, patchLocal };
}
