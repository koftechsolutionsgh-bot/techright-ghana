import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { DATA_DIR, writeData } from "./dataDir";
import { sb } from "./supabase";

/** "Notify me when we're live" sign-ups from the maintenance page. Supabase when configured, otherwise subscribers.json. */
const FILE = path.join(DATA_DIR, "subscribers.json");
const emailOk = (e: string) => e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export async function addSubscriber(emailRaw: unknown): Promise<"ok" | "invalid"> {
  const email = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : "";
  if (!emailOk(email)) return "invalid";
  const row = { id: `s_${randomBytes(6).toString("hex")}`, email, created_at: new Date().toISOString() };
  if (sb) {
    const { error } = await sb.from("subscribers").insert(row);
    if (error && error.code !== "23505") throw new Error(`Supabase: ${error.message}`); // 23505 = already signed up
    return "ok";
  }
  let all: { id: string; email: string; created_at: string }[] = [];
  try { all = JSON.parse(await fs.readFile(FILE, "utf8")); } catch {}
  if (!all.some((s) => s.email === email)) await writeData(FILE, JSON.stringify([...all, row], null, 2));
  return "ok";
}
