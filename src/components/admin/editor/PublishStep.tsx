"use client";
import type { Trial } from "@/lib/types";
export default function PublishStep(_: { trial: Trial; set: unknown; patchLocal: unknown; flush: unknown; siteUrl: string }) {
  return <p className="rounded-2xl bg-white p-4">Publishing comes later.</p>;
}
