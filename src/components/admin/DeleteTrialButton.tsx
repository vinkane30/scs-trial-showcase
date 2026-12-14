"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteTrial } from "@/app/admin/actions";

/** Shown on each trial card in Edit mode on the Trials list. */
export default function DeleteTrialButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-3">
      <button
        type="button"
        className="btn btn-danger w-full"
        disabled={pending}
        onClick={() =>
          confirm(`Delete “${name}” and all its photos and videos? This cannot be undone.`) &&
          start(async () => {
            const r = await deleteTrial(id);
            if (!r.ok) return setError(r.error);
            try {
              localStorage.removeItem(`scs-outbox-${id}`);
            } catch {}
            router.refresh();
          })
        }
      >
        {pending ? "Deleting…" : "🗑 Delete trial"}
      </button>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
