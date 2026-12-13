import "server-only";
import { redirect } from "next/navigation";
import { adminEmails } from "@/lib/env";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}

/**
 * Mirror ADMIN_EMAILS into the app_admins table, which RLS and Storage policies read.
 * Runs on every login, so removing an email from the env var revokes DB access at the next login of anyone.
 */
export async function syncAdminAllowlist() {
  const svc = createServiceClient();
  const emails = adminEmails();
  if (emails.length === 0) return;
  await svc.from("app_admins").upsert(emails.map((email) => ({ email })));
  const list = emails.map((e) => `"${e.replace(/"/g, "")}"`).join(",");
  await svc.from("app_admins").delete().not("email", "in", `(${list})`);
}

/** Use at the top of every admin page / server action. */
export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedEmail(user.email)) {
    redirect("/login");
  }
  return { supabase, user };
}
