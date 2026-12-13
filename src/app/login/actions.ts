"use server";

import { redirect } from "next/navigation";
import { isAllowedEmail, syncAdminAllowlist } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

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
