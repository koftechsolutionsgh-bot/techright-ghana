import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { DATA_DIR, writeData } from "../dataDir";
import { sb } from "../supabase";
import { ALL_PERMS, DEFAULT_ROLES, OWNER, cleanPerms, isBuiltIn, type Perm, type RoleDef } from "./perms";

/**
 * Staff roles. Owner is fixed (everything). The other built-in roles use their defaults until the owner changes them,
 * and the owner can add roles of their own. Only those changes and added roles are stored: in Supabase `app_settings`
 * (key "staff_roles") when it is configured, otherwise in roles.json in DATA_DIR.
 */
interface Stored { id: string; name: string; perms: Perm[] }
const FILE = path.join(DATA_DIR, "roles.json");
const KEY = "staff_roles";

async function readStored(): Promise<Stored[]> {
  if (sb) {
    const { data } = await sb.from("app_settings").select("value").eq("key", KEY).maybeSingle();
    return Array.isArray(data?.value) ? data.value : [];
  }
  try { const v = JSON.parse(await fs.readFile(FILE, "utf8")); return Array.isArray(v) ? v : []; } catch { return []; }
}
async function writeStored(all: Stored[]) {
  if (sb) {
    const { error } = await sb.from("app_settings").upsert({ key: KEY, value: all }, { onConflict: "key" });
    if (error) throw new Error(`Supabase: ${error.message}`);
    return;
  }
  await writeData(FILE, JSON.stringify(all, null, 2));
}

/** Owner first, then the other built-in roles, then the ones the owner added (oldest first). */
export async function listRoles(): Promise<RoleDef[]> {
  const stored = await readStored();
  const builtIn = (Object.keys(DEFAULT_ROLES) as (keyof typeof DEFAULT_ROLES)[]).map((id): RoleDef => {
    const s = stored.find((r) => r.id === id);
    return { id, name: s?.name ?? DEFAULT_ROLES[id].name, perms: cleanPerms(s?.perms ?? DEFAULT_ROLES[id].perms), builtIn: true, changed: !!s };
  });
  const added = stored.filter((r) => !isBuiltIn(r.id)).map((r): RoleDef => ({ id: r.id, name: r.name, perms: cleanPerms(r.perms), builtIn: false, changed: false }));
  return [{ id: OWNER, name: "Owner", perms: [...ALL_PERMS], builtIn: true, changed: false }, ...builtIn, ...added];
}
export const getRole = async (id: string) => (await listRoles()).find((r) => r.id === id) ?? null;

/** Adds a role (no id) or changes one. Owner can't be changed, and no two roles may share a name. */
export async function saveRole(input: { id?: string; name: string; perms: readonly unknown[] }): Promise<RoleDef | "owner" | "not_found" | "name_taken"> {
  if (input.id === OWNER) return "owner";
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 40);
  const roles = await listRoles();
  if (input.id && !roles.some((r) => r.id === input.id)) return "not_found";
  if (roles.some((r) => r.id !== input.id && r.name.toLowerCase() === name.toLowerCase())) return "name_taken";
  const role: Stored = { id: input.id ?? `r_${randomBytes(5).toString("hex")}`, name, perms: cleanPerms(input.perms) };
  const stored = await readStored();
  await writeStored(stored.some((r) => r.id === role.id) ? stored.map((r) => (r.id === role.id ? role : r)) : [...stored, role]);
  return { ...role, builtIn: isBuiltIn(role.id), changed: isBuiltIn(role.id) };
}

/** Puts a built-in role back to its defaults, or removes a role the owner added (callers check nobody still has it). */
export async function removeRole(id: string) {
  await writeStored((await readStored()).filter((r) => r.id !== id));
}
