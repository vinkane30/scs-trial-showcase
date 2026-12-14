"use client";

import { useState } from "react";

/** Downloads the report as a PDF made on the server: no browser link or date on the pages. */
export default function PrintButton({ label, href, busyLabel, errorLabel }: { label: string; href: string; busyLabel: string; errorLabel: string }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [code, setCode] = useState("");
  return (
    <>
      <button
        type="button"
        disabled={state === "busy"}
        className="btn w-full border-2 border-white/70 text-white disabled:opacity-70"
        onClick={async () => {
          setState("busy");
          try {
            const res = await fetch(href, { credentials: "same-origin" });
            if (!res.ok || res.headers.get("Content-Type") !== "application/pdf") {
              setCode(res.headers.get("X-Pdf-Error") ?? String(res.status));
              throw new Error("pdf");
            }
            const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "Laporan.pdf";
            const url = URL.createObjectURL(await res.blob());
            const a = document.createElement("a");
            a.href = url;
            a.download = name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60_000);
            setState("idle");
          } catch (e) {
            if (!(e instanceof Error && e.message === "pdf")) setCode("network");
            setState("error");
          }
        }}
      >
        {state === "busy" ? `⏳ ${busyLabel}` : `⬇ ${label}`}
      </button>
      {state === "error" && <p className="mt-2 text-sm text-white/85">{errorLabel} <span className="text-white/60">({code})</span></p>}
    </>
  );
}
