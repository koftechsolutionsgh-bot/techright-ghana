import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { DATA_DIR, writeData } from "../dataDir";
import { sb, ok } from "../supabase";
import { removeAllPushTokens, staffKey } from "../push";

/** A lost phone or a leaver must stop getting alerts as well as access. Failing to do so never blocks the change itself. */
const forgetPhones = (id: string) => removeAllPushTokens(staffKey(id)).catch((e) => console.error("staff phones not forgotten:", e));

/** Staff accounts: Supabase `staff_users` when configured, otherwise staff.json in DATA_DIR. */
const FILE = path.join(DATA_DIR, "staff.json");

export interface Staff {
  id: string; name: string; email: string; role: string; passwordHash: string; // role: a role id (lib/admin/roles.ts)
  totpSecret: string | null; totpEnabled: boolean; active: boolean; createdAt: string; lastLoginAt: string | null;
}

const rowTo = (r: Record<string, any>): Staff => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  id: r.id, name: r.name, email: r.email, role: r.role, passwordHash: r.password_hash, totpSecret: r.totp_secret ?? null,
  totpEnabled: !!r.totp_enabled, active: !!r.active, createdAt: r.created_at, lastLoginAt: r.last_login_at ?? null,
});
const toRow = (s: Staff) => ({
  id: s.id, name: s.name, email: s.email, role: s.role, password_hash: s.passwordHash, totp_secret: s.totpSecret,
  totp_enabled: s.totpEnabled, active: s.active, created_at: s.createdAt, last_login_at: s.lastLoginAt,
});

async function readAll(): Promise<Staff[]> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return []; }
}

export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string) {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  return timingSafeEqual(scryptSync(pw, Buffer.from(saltHex, "hex"), expected.length), expected);
}

export async function listStaff(): Promise<Staff[]> {
  if (sb) return (ok(await sb.from("staff_users").select("*").order("created_at")) ?? []).map(rowTo);
  return readAll();
}
export const countStaff = async () => (await listStaff()).length;

export async function getStaff(id: string): Promise<Staff | null> {
  if (sb) { const r = ok(await sb.from("staff_users").select("*").eq("id", id).maybeSingle()); return r ? rowTo(r) : null; }
  return (await readAll()).find((s) => s.id === id) ?? null;
}
export async function getStaffByEmail(email: string): Promise<Staff | null> {
  const e = email.trim().toLowerCase();
  if (sb) { const r = ok(await sb.from("staff_users").select("*").eq("email", e).maybeSingle()); return r ? rowTo(r) : null; }
  return (await readAll()).find((s) => s.email === e) ?? null;
}

export async function createStaff(input: { name: string; email: string; role: string; password: string }): Promise<Staff | "email_taken"> {
  const s: Staff = {
    id: `st_${randomBytes(8).toString("hex")}`, name: input.name.trim(), email: input.email.trim().toLowerCase(), role: input.role,
    passwordHash: hashPassword(input.password), totpSecret: null, totpEnabled: false, active: true, createdAt: new Date().toISOString(), lastLoginAt: null,
  };
  if (sb) {
    const { error } = await sb.from("staff_users").insert(toRow(s));
    if (error?.code === "23505") return "email_taken";
    if (error) throw new Error(`Supabase: ${error.message}`);
    return s;
  }
  const all = await readAll();
  if (all.some((x) => x.email === s.email)) return "email_taken";
  await writeData(FILE, JSON.stringify([...all, s], null, 2), { mode: 0o600 });
  return s;
}

export async function updateStaff(id: string, patch: Partial<Omit<Staff, "id" | "createdAt">>): Promise<Staff | null> {
  const cur = await getStaff(id);
  if (!cur) return null;
  const next = { ...cur, ...patch };
  // These sign the staff app out (lib/admin/appSession.ts).
  const signsOut = next.passwordHash !== cur.passwordHash || !next.active || (cur.totpSecret !== null && next.totpSecret !== cur.totpSecret);
  if (sb) ok(await sb.from("staff_users").update(toRow(next)).eq("id", id).select("id"));
  else await writeData(FILE, JSON.stringify((await readAll()).map((x) => (x.id === id ? next : x)), null, 2), { mode: 0o600 });
  if (signsOut) await forgetPhones(id);
  return next;
}

/** Removes the account for good. The audit log keeps the person's name on everything they did. */
export async function deleteStaff(id: string) {
  if (sb) ok(await sb.from("staff_users").delete().eq("id", id).select("id"));
  else await writeData(FILE, JSON.stringify((await readAll()).filter((x) => x.id !== id), null, 2), { mode: 0o600 });
  await forgetPhones(id);
}
