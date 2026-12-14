"use client";

import { useRef, useState } from "react";
import { MEDIA_BUCKET } from "@/lib/env";
import { uploadSimple, uuid } from "@/lib/media-client";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Settings } from "@/lib/types";

const FIELDS: [keyof Settings, string, string?][] = [
  ["company_name", "Company name (footer)"],
  ["contact_phone", "Phone"],
  ["contact_email", "Email"],
  ["website", "Website"],
  ["default_whatsapp", "Default WhatsApp number for new trials", "6281234567890"],
  ["signer_name", "Report signed by (name, SCS)", "e.g. Vincent"],
  ["signer_title", "Signer job title", "e.g. Director"],
];

export default function SettingsForm({ initial, logoUrl }: { initial: Settings; logoUrl: string | null }) {
  const [s, setS] = useState(initial);
  const [logo, setLogo] = useState(logoUrl);
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const supabase = getBrowserClient();

  async function save(patch: Partial<Settings>) {
    setStatus("Saving…");
    const { error } = await supabase.from("settings").update(patch).eq("id", 1);
    setStatus(error ? `Not saved: ${error.message}` : "✓ Saved");
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="mb-2 text-lg font-bold text-navy">Logo</h2>
        <div className="mb-3 flex h-20 items-center justify-center rounded-xl bg-navy p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo ?? "/brand/scs-logo.webp"} alt="Logo" className="h-full w-auto rounded bg-white object-contain p-1" />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="sr-only"
          aria-label="Choose logo"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > 2 * 1024 * 1024) return setStatus("Logo must be under 2 MB.");
            const ext = (f.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z]/g, "");
            const path = `settings/logo-${uuid()}.${ext}`;
            try {
              setStatus("Uploading…");
              await uploadSimple(f, path, f.type || "image/png");
              const old = s.logo_path;
              await save({ logo_path: path });
              setS((x) => ({ ...x, logo_path: path }));
              setLogo(URL.createObjectURL(f));
              if (old) await supabase.storage.from(MEDIA_BUCKET).remove([old]);
            } catch (x) {
              setStatus(x instanceof Error ? x.message : "Upload failed");
            }
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()}>
            {logo ? "Replace logo" : "Use a different logo"}
          </button>
          {logo && (
            <button
              type="button"
              className="btn btn-ghost text-red-700"
              onClick={async () => {
                const old = s.logo_path;
                await save({ logo_path: null });
                setS((x) => ({ ...x, logo_path: null }));
                setLogo(null);
                if (old) await supabase.storage.from(MEDIA_BUCKET).remove([old]);
              }}
            >
              Remove
            </button>
          )}
        </div>
        <p className="mt-2 text-sm text-muted">{logo ? "Remove it to go back to the SCS Karya Nusantara logo." : "The SCS Karya Nusantara logo is built in. Upload only if you want a different one."}</p>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-4">
        <h2 className="text-lg font-bold text-navy">Contact details (client page footer)</h2>
        {FIELDS.map(([key, label, ph]) => (
          <label key={key} className="block">
            <span className="mb-1 block font-semibold">{label}</span>
            <input
              className="field-input"
              placeholder={ph}
              value={(s[key] as string | null) ?? ""}
              onChange={(e) => setS((x) => ({ ...x, [key]: e.target.value }))}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v !== ((initial[key] as string | null) ?? "")) void save({ [key]: key === "company_name" ? v || "SCS Karya Nusantara" : v || null });
              }}
            />
          </label>
        ))}
      </section>
      {status && (
        <p role="status" className="text-center font-semibold text-navy">
          {status}
        </p>
      )}
    </div>
  );
}
