"use client";

import { useActionState, useEffect, useRef } from "react";
import { createTrial } from "@/app/admin/actions";

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function NewTrialForm() {
  const [state, action, pending] = useActionState(createTrial, undefined);
  const dateRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (dateRef.current && !dateRef.current.value) dateRef.current.value = todayLocal();
  }, []);
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-semibold">Client company *</span>
        <input name="client_company" required className="field-input" autoComplete="organization" />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Site name *</span>
        <input name="site_name" required className="field-input" />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">City</span>
        <input name="city" className="field-input" />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Trial date *</span>
        <input name="trial_date" type="date" required ref={dateRef} className="field-input" />
      </label>
      {state?.error && <p role="alert" className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn btn-primary w-full text-lg" disabled={pending}>
        {pending ? "Creating…" : "Create draft & continue →"}
      </button>
    </form>
  );
}
