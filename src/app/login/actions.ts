"use server";

import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAllowedEmail, syncAdminAllowlist } from "@/lib/auth";
import { clientHash } from "@/lib/client-id";
import { adminPassword, siteUrl } from "@/lib/env";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export type LoginState = { step: "email" | "code"; email?: string; message?: string; error?: string };

export async function sendLoginEmail(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { step: "email", error: "Please enter a valid email address." };
  }
  // Only allowlisted emails get a login email. Everyone sees the same reply.
  if (isAllowedEmail(email)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${siteUrl()}/auth/confirm`, shouldCreateUser: true },
    });
    if (error?.code === "over_email_send_rate_limit" || error?.status === 429) {
      return {
        step: "code",
        email,
        message: "A login email was sent less than a minute ago. Use the link or code from that email, or wait a minute and try again.",
      };
    }
    if (error) {
      console.error("signInWithOtp failed", error.message);
      return { step: "email", error: "Could not send the email. Wait a minute and try again." };
    }
  }
  return {
    step: "code",
    email,
    message: "If this email is on the admin list, a login link and code are on the way. Check your inbox.",
  };
}

export async function verifyLoginCode(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (!isAllowedEmail(email) || token.length < 6) {
    return { step: "code", email, error: "That code is not valid." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { step: "code", email, error: "That code is not valid or has expired." };
  await syncAdminAllowlist();
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const MAX_FAILED_LOGINS = 10; // per visitor per 15 minutes

function samePassword(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Make sure the Supabase user exists and has the current ADMIN_PASSWORD. */
async function ensureAdminUser(email: string, password: string) {
  const svc = createServiceClient();
  const created = await svc.auth.admin.createUser({ email, password, email_confirm: true });
  if (!created.error) return;
  for (let page = 1; page <= 20; page++) {
    const { data } = await svc.auth.admin.listUsers({ page, perPage: 200 });
    const u = data?.users.find((x) => x.email?.toLowerCase() === email);
    if (u) {
      await svc.auth.admin.updateUserById(u.id, { password, email_confirm: true });
      return;
    }
    if (!data || data.users.length < 200) return;
  }
}

/** Email + password login (used when ADMIN_PASSWORD is set). No email setup needed. */
export async function loginWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const expected = adminPassword();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!expected) return { step: "email", error: "Password login is not enabled." };
  if (expected.length < 12) return { step: "email", error: "ADMIN_PASSWORD is too short. In Vercel, set it to 12+ characters and redeploy." };

  const svc = createServiceClient();
  const who = clientHash({ headers: await headers() });
  const since = new Date(Date.now() - 15 * 60e3).toISOString();
  const { count } = await svc.from("login_attempts").select("id", { count: "exact", head: true }).eq("client_hash", who).gte("attempted_at", since);
  if ((count ?? 0) >= MAX_FAILED_LOGINS) return { step: "email", error: "Too many attempts. Wait 15 minutes and try again." };

  if (!isAllowedEmail(email) || !samePassword(password, expected)) {
    await svc.from("login_attempts").insert({ client_hash: who });
    await svc.from("login_attempts").delete().lt("attempted_at", new Date(Date.now() - 864e5).toISOString());
    return { step: "email", error: "Wrong email or password." };
  }

  const supabase = await createClient();
  let { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await ensureAdminUser(email, password);
    ({ error } = await supabase.auth.signInWithPassword({ email, password }));
  }
  if (error) {
    console.error("password login failed", error.message);
    return { step: "email", error: "Login failed. Check that the app finished setting up, then try again." };
  }
  await syncAdminAllowlist();
  redirect("/admin");
}
