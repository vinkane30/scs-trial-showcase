import { adminPassword } from "@/lib/env";
import LoginForm from "./LoginForm";

export const metadata = { title: "Log in · SCS Trial Showcase" };

// Fully static: the form must not be swapped out while someone is typing on a slow connection.
export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/scs-logo.webp" alt="SCS Karya Nusantara" width={218} height={240} className="mb-4 h-32 w-auto" />
        <h1 className="text-2xl font-bold text-navy">Trial Showcase</h1>
        <p className="text-muted">Admin login</p>
      </div>
      <LoginForm mode={adminPassword() ? "password" : "email"} />
    </main>
  );
}
