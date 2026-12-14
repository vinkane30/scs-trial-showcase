"use client";

import { useEffect } from "react";

/** Make every lazy image load before printing, otherwise they print blank. */
function loadAllImages(): Promise<void> {
  const imgs = Array.from(document.images);
  imgs.forEach((img) => {
    img.loading = "eager";
  });
  return Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((res) => {
            img.addEventListener("load", () => res(), { once: true });
            img.addEventListener("error", () => res(), { once: true });
            setTimeout(res, 8000);
          }),
    ),
  ).then(() => undefined);
}

export default function PrintButton({ label }: { label: string }) {
  useEffect(() => {
    const before = () => void loadAllImages();
    window.addEventListener("beforeprint", before);
    return () => window.removeEventListener("beforeprint", before);
  }, []);
  return (
    <button
      type="button"
      className="btn w-full border-2 border-white/70 text-white"
      onClick={async () => {
        document.querySelectorAll("details").forEach((d) => (d.open = true));
        await loadAllImages();
        window.print();
      }}
    >
      ⎙ {label}
    </button>
  );
}
