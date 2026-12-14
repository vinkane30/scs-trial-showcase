"use client";

import { useEffect } from "react";

/** Folded sections ("Full Details") must be open on paper / PDF. */
export default function OpenDetailsOnPrint() {
  useEffect(() => {
    const open = () => document.querySelectorAll("details").forEach((d) => (d.open = true));
    window.addEventListener("beforeprint", open);
    return () => window.removeEventListener("beforeprint", open);
  }, []);
  return null;
}
