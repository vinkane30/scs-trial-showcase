import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata = { title: "Log in · SCS Trial Showcase" };

async function LoginWithError({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <LoginForm error={error ? "That login link is invalid or expired. Ask for a new one." : undefined} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <div className="mb-3 inline-flex h-12 items-center rounded-xl bg-navy px-4 text-xl font-extrabold tracking-wide text-white">
          SCS
        </div>
        <h1 className="text-2xl font-bold text-navy">Trial Showcase</h1>
        <p className="text-muted">Admin login</p>
      </div>
      <Suspense fallback={<LoginForm />}>
        <LoginWithError searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
