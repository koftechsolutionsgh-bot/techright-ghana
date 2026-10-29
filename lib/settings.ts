import "server-only";
import { sb } from "./supabase";

/**
 * Tiny on/off flags kept in Supabase `app_settings`. Without Supabase the data lives in files, where an empty
 * list is already unambiguous, so these are no-ops.
 */
export async function getFlag(key: string): Promise<boolean> {
  if (!sb) return false;
  const { data } = await sb.from("app_settings").select("value").eq("key", key).maybeSingle();
  return data?.value === true;
}
export async function setFlag(key: string) {
  if (!sb) return;
  await sb.from("app_settings").upsert({ key, value: true }, { onConflict: "key" });
}
