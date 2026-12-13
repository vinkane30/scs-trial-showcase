"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { track } from "./track";

const REFRESH_AFTER_MS = 50 * 60 * 1000; // signed media URLs live 60 min

/** Logs one view per browser session (JS only, so link-preview bots don't count) and keeps signed URLs fresh. */
export default function ReportEffects({ trackSlug }: { trackSlug: string | null }) {
  const router = useRouter();
  useEffect(() => {
    if (trackSlug) {
      const key = `scs-viewed-${trackSlug}`;
      try {
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          track(trackSlug, { type: "view" });
        }
      } catch {
        track(trackSlug, { type: "view" });
      }
    }
    const loadedAt = Date.now();
    const refreshIfStale = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - loadedAt < REFRESH_AFTER_MS) return;
      // Don't interrupt a playing video.
      if (Array.from(document.querySelectorAll("video")).some((v) => !v.paused)) return;
      router.refresh();
    };
    const timer = setInterval(refreshIfStale, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [router, trackSlug]);
  return null;
}
