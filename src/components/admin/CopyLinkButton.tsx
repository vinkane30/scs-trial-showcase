"use client";

import { useState } from "react";

export default function CopyLinkButton({ url, className = "btn btn-outline" }: { url: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers / insecure context fallback
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button type="button" onClick={copy} className={className} aria-live="polite">
      {copied ? "✓ Copied" : "Copy link"}
    </button>
  );
}
