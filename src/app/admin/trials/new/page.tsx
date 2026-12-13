import Link from "next/link";
import NewTrialForm from "./NewTrialForm";

export const metadata = { title: "New trial · SCS" };

export default function NewTrialPage() {
  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
      <Link href="/admin" className="inline-flex min-h-11 items-center font-semibold text-navy">
        ← Trials
      </Link>
      <h1 className="mb-1 text-2xl font-bold text-navy">New trial</h1>
      <p className="mb-5 text-muted">Start with the basics. Everything else autosaves as you go.</p>
      <NewTrialForm />
    </main>
  );
}
