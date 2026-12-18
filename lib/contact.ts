import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { SUBJECTS, type Subject } from "./contactInfo";
import { toE164 } from "./phone";
import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";

const FILE = path.join(DATA_DIR, "contact.json");

export interface ContactMessage {
  id: string;
  createdAt: string;
  subject: Subject;
  name: string;
  phone: string;
  email: string;
  message: string;
  userId?: string;
}

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export type ContactError = "invalid_name" | "invalid_phone" | "invalid_email" | "invalid_subject" | "invalid_message";

export async function saveContactMessage(
  input: { name?: unknown; phone?: unknown; email?: unknown; subject?: unknown; message?: unknown },
  userId?: string,
): Promise<{ message: ContactMessage } | { error: ContactError }> {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (name.length < 2 || name.length > 80) return { error: "invalid_name" };
  const phoneE164 = toE164(phone);
  if (!phoneE164) return { error: "invalid_phone" };
  if (email && (email.length > 120 || !emailOk(email))) return { error: "invalid_email" };
  if (!SUBJECTS.includes(input.subject as Subject)) return { error: "invalid_subject" };
  if (message.length < 10 || message.length > 2000) return { error: "invalid_message" };

  const saved: ContactMessage = { id: `c_${randomBytes(6).toString("hex")}`, createdAt: new Date().toISOString(), subject: input.subject as Subject, name, phone: phoneE164, email, message, ...(userId ? { userId } : {}) };
  if (sb) {
    ok(await sb.from("contact_messages").insert({ id: saved.id, created_at: saved.createdAt, subject: saved.subject, name, phone: phoneE164, email, message, user_id: userId ?? null }).select("id"));
  } else {
    let all: ContactMessage[] = [];
    try { all = JSON.parse(await fs.readFile(FILE, "utf8")); } catch {}
    all.push(saved);
    await writeData(FILE, JSON.stringify(all, null, 2));
  }
  return { message: saved };
}
