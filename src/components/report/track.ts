"use client";

export function track(slug: string, body: { type: "view" } | { type: "play"; videoId: string }) {
  const url = `/api/t/${slug}/track`;
  const payload = JSON.stringify(body);
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }))) return;
  } catch {
    /* fall through */
  }
  void fetch(url, { method: "POST", body: payload, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}
