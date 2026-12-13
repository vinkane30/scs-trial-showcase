import "server-only";
import { cookies } from "next/headers";
import type { Lang } from "@/lib/fields";

/** Client page language: Bahasa Indonesia unless the visitor chose English. */
export async function getLang(): Promise<Lang> {
  const jar = await cookies();
  return jar.get("scs_lang")?.value === "en" ? "en" : "id";
}
