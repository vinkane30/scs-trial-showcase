"use client";

import { useActionState, useSyncExternalStore } from "react";

const noop = () => () => {};
/** false during server render and hydration, true once the page is interactive. */
function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
import { loginWithPassword, sendLoginEmail, verifyLoginCode, type LoginState } from "./actions";

function useLinkError() {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).has("error"),
    () => false,
  );
}

export default function LoginForm({ mode }: { mode: "password" | "email" }) {
  return mode === "password" ? <PasswordForm /> : <EmailForm />;
}

function PasswordForm() {
  const [state, action, pending] = useActionState(loginWithPassword, { step: "email" } as LoginState);
  const ready = useHydrated();
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-semibold">Email</span>
        <input name="email" type="email" autoComplete="username" inputMode="email" className="field-input" required />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">Password</span>
        <input name="password" type="password" autoComplete="current-password" className="field-input" required />
      </label>
      {state.error && (
        <p role="alert" className="font-semibold text-red-700">
          {state.error}
        </p>
      )}
      <button className="btn btn-primary w-full" disabled={pending || !ready}>
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}

function EmailForm() {
  const linkError = useLinkError();
  const [state, sendAction, sending] = useActionState(sendLoginEmail, { step: "email" } as LoginState);
  const [codeState, verifyAction, verifying] = useActionState(verifyLoginCode, { step: "code" } as LoginState);
  const ready = useHydrated();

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
        <button className="btn btn-primary w-full" disabled={verifying || !ready}>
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
      {(state.error || (linkError && !state.message)) && (
        <p role="alert" className="font-semibold text-red-700">
          {state.error ?? "That login link is invalid or expired. Ask for a new one."}
        </p>
      )}
      <button className="btn btn-primary w-full" disabled={sending || !ready}>
        {sending ? "Sending…" : "Email me a login link"}
      </button>
    </form>
  );
}
