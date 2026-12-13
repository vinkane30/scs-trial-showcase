"use client";
import type { Trial } from "@/lib/types";
export default function MediaStep(_: { trial: Trial; set: unknown }) {
  return <p className="rounded-2xl bg-white p-4">Media upload comes in the next step.</p>;
}
