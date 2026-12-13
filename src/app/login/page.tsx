import { adminPassword } from "@/lib/env";
import LoginForm from "./LoginForm";

export const metadata = { title: "Log in · SCS Trial Showcase" };

// Fully static: the form must not be swapped out while someone is typing on a slow connection.
export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <div className="mb-3 inline-flex h-12 items-center rounded-xl bg-navy px-4 text-xl font-extrabold tracking-wide text-white">
          SCS
        </div>
        <h1 className="text-2xl font-bold text-navy">Trial Showcase</h1>
        <p className="text-muted">Admin login</p>
      </div>
      <LoginForm mode={adminPassword() ? "password" : "email"} />
    </main>
  );
}
