"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Lang } from "@/lib/fields";

function saveLang(l: Lang) {
  document.cookie = `scs_lang=${l}; path=/; max-age=31536000; samesite=lax`;
}

export default function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (l: Lang) => {
    if (l === lang) return;
    saveLang(l);
    start(() => router.refresh());
  };
  return (
    <div className="lang-toggle flex rounded-full border border-line bg-white p-1 text-[14px] font-bold text-navy" role="group" aria-label="Bahasa / Language">
      {(["id", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          aria-pressed={lang === l}
          disabled={pending}
          className={`min-h-11 min-w-11 rounded-full px-3 ${lang === l ? "bg-navy text-white" : ""}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
