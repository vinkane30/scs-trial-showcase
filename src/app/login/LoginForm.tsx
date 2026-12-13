"use client";

import { useActionState } from "react";
import { sendLoginEmail, verifyLoginCode, type LoginState } from "./actions";

export default function LoginForm({ error }: { error?: string }) {
  const [state, sendAction, sending] = useActionState(sendLoginEmail, { step: "email", error } as LoginState);
  const [codeState, verifyAction, verifying] = useActionState(verifyLoginCode, { step: "code" } as LoginState);

  if (state.step === "code") {
    return (
      <form action={verifyAction} className="space-y-4">
        <p className="rounded-xl bg-soft p-4 text-[16px]">{state.message}</p>
        <p className="text-muted">Tap the link in the email, or type the code from the email here:</p>
        <input type="hidden" name="email" value={state.email} />
        <label className="block">
          <span className="mb-1 block font-semibold">Code</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            className="field-input tracking-[0.3em] text-center text-2xl"
            required
          />
        </label>
        {codeState.error && <p role="alert" className="font-semibold text-red-700">{codeState.error}</p>}
        <button className="btn btn-primary w-full" disabled={verifying}>
          {verifying ? "Checking…" : "Log in"}
        </button>
      </form>
    );
  }

  return (
    <form action={sendAction} className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-semibold">Email</span>
        <input name="email" type="email" autoComplete="email" inputMode="email" className="field-input" required />
      </label>
      {state.error && <p role="alert" className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={sending}>
        {sending ? "Sending…" : "Email me a login link"}
      </button>
    </form>
  );
}
