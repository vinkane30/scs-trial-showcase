"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { MEDIA_BUCKET } from "@/lib/env";
import { defaultCtaMessage } from "@/lib/fields";
import { createServiceClient } from "@/lib/supabase/server";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const SLUG_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newSlug(len = 12): string {
  // 57^12 ≈ 1.2e21 possibilities; rejection sampling keeps it unbiased.
  let out = "";
  while (out.length < len) {
    for (const b of randomBytes(len * 2)) {
      if (b < 57 * 4 && out.length < len) out += SLUG_ALPHABET[b % 57];
    }
  }
  return out;
}

export async function createTrial(_prev: { error?: string } | undefined, formData: FormData) {
  const { supabase } = await requireAdmin();
  const client_company = String(formData.get("client_company") ?? "").trim();
  const site_name = String(formData.get("site_name") ?? "").trim();
  const trial_date = String(formData.get("trial_date") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim() || null;
  if (!client_company || !site_name || !/^\d{4}-\d{2}-\d{2}$/.test(trial_date)) {
    return { error: "Client, site and date are required." };
  }
  const { data: settings } = await supabase.from("settings").select("default_whatsapp, checklist_template").single();
  const { data, error } = await supabase
    .from("trials")
    .insert({
      client_company,
      site_name,
      city,
      trial_date,
      cta_whatsapp: settings?.default_whatsapp ?? null,
      cta_message: defaultCtaMessage(site_name),
      checklist: checklistFrom(settings?.checklist_template),
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "Could not create the trial." };
  revalidatePath("/admin");
  redirect(`/admin/trials/${data.id}?step=results`);
}

/** A fresh, unticked checklist from the default items in Settings. */
function checklistFrom(template: unknown) {
  const texts = Array.isArray(template) ? template.filter((t): t is string => typeof t === "string" && t.trim() !== "") : [];
  return texts.map((text) => ({ id: randomUUID(), text, done: false }));
}

/** Copies client + site/system info into a new draft for a repeat visit. */
export async function duplicateTrial(id: string) {
  const { supabase } = await requireAdmin();
  const { data: src, error } = await supabase
    .from("trials")
    .select(
      "client_company, site_name, city, capacity_kwp, installation_type, roof_type, roof_height_m, module_brand_model, tilt_deg, total_modules, drone_model, ro_unit, uses_ro, cta_whatsapp, cta_message, custom_params",
    )
    .eq("id", id)
    .single();
  if (error || !src) throw new Error("Trial not found");
  const today = new Date().toISOString().slice(0, 10);
  const { data: settings } = await supabase.from("settings").select("checklist_template").single();
  const { data, error: insErr } = await supabase
    .from("trials")
    // Keep the custom parameter names for the repeat visit, but not last time's values.
    .insert({ ...src, checklist: checklistFrom(settings?.checklist_template), custom_params: ((src.custom_params ?? []) as { value: string }[]).map((p) => ({ ...p, value: "" })), trial_date: today })
    .select("id")
    .single();
  if (insErr || !data) throw new Error(insErr?.message ?? "Could not duplicate");
  revalidatePath("/admin");
  redirect(`/admin/trials/${data.id}?step=info`);
}

async function removeFolder(prefix: string) {
  // Storage has no recursive delete: list each sub-folder and remove files.
  const svc = createServiceClient();
  const bucket = svc.storage.from(MEDIA_BUCKET);
  const stack = [prefix];
  while (stack.length) {
    const dir = stack.pop()!;
    const { data } = await bucket.list(dir, { limit: 1000 });
    if (!data) continue;
    const files: string[] = [];
    for (const item of data) {
      if (item.id === null) stack.push(`${dir}/${item.name}`);
      else files.push(`${dir}/${item.name}`);
    }
    if (files.length) await bucket.remove(files);
  }
}

export async function deleteTrial(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("trials").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  await removeFolder(`trials/${id}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function publishTrial(id: string): Promise<Result<{ slug: string; published_at: string }>> {
  const { supabase } = await requireAdmin();
  const { data: t, error } = await supabase.from("trials").select("slug").eq("id", id).single();
  if (error || !t) return { ok: false, error: "Trial not found" };
  const slug = t.slug ?? newSlug();
  const published_at = new Date().toISOString();
  const { error: upErr } = await supabase.from("trials").update({ status: "published", slug, published_at }).eq("id", id);
  if (upErr) return { ok: false, error: upErr.message };
  revalidatePath("/admin");
  return { ok: true, slug, published_at };
}

export async function unpublishTrial(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("trials").update({ status: "draft" }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

/** Pass null to remove. Changing the PIN logs out everyone who unlocked with the old one. */
export async function setPin(id: string, pin: string | null): Promise<Result<{ pin_version: number }>> {
  const { supabase } = await requireAdmin();
  if (pin !== null && !/^[0-9]{4,6}$/.test(pin)) return { ok: false, error: "PIN must be 4–6 digits." };
  const { data: t } = await supabase.from("trials").select("pin_version").eq("id", id).single();
  const pin_version = (t?.pin_version ?? 0) + 1;
  const { error } = await supabase.from("trials").update({ pin, pin_version }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true, pin_version };
}

/** date = 'YYYY-MM-DD' (link works until the end of that day, Jakarta time) or null. */
export async function setExpiry(id: string, date: string | null): Promise<Result<{ expires_at: string | null }>> {
  const { supabase } = await requireAdmin();
  let expires_at: string | null = null;
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Invalid date" };
    expires_at = new Date(`${date}T23:59:59+07:00`).toISOString();
  }
  const { error } = await supabase.from("trials").update({ expires_at }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true, expires_at };
}
