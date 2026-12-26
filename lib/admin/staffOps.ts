import "server-only";
import { randomBytes, randomInt } from "crypto";
import { createStaff, deleteStaff, getStaff, hashPassword, listStaff, updateStaff } from "./staff";
import { getRole } from "./roles";
import { audit } from "./audit";
import { actorLabel, type StaffMember } from "./session";

/**
 * Managing staff accounts, with every rule and audit entry in one place. Used by the admin website
 * (app/suntech/staff-actions.ts) and the staff app (/api/staff/team). Callers check "staff.manage" first.
 * `password` is a new temporary password to show once.
 */
export interface StaffResult { ok: boolean; msg: string; email?: string; password?: string }
const no = (msg: string): StaffResult => ({ ok: false, msg });
const yes = (msg: string, extra: { email?: string; password?: string } = {}): StaffResult => ({ ok: true, msg, ...extra });
const tempPassword = () => `${randomBytes(6).toString("base64url")}-${randomInt(1000, 10_000)}x`;

async function otherActiveOwners(exceptId: string) {
  return (await listStaff()).filter((s) => s.role === "owner" && s.active && s.id !== exceptId).length;
}

export async function addStaff(me: StaffMember, input: { name: string; email: string; role: string }): Promise<StaffResult> {
  const name = input.name.trim(), email = input.email.trim().toLowerCase(), role = await getRole(input.role);
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !role) return no("Enter a name, a valid email and a role");
  const password = tempPassword();
  const s = await createStaff({ name, email, role: role.id, password });
  if (typeof s === "string") return no("That email already has an account");
  await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.create", targetType: "staff", targetId: s.id, after: { name, email, role: role.name } });
  return yes(`Account created for ${email}`, { email, password });
}

export async function staffOp(me: StaffMember, id: string, op: string, input: { role?: string; confirm?: boolean } = {}): Promise<StaffResult> {
  const t = await getStaff(id);
  if (!t) return no("Staff member not found");
  const isSelf = t.id === me.id;
  const log = (action: string, extra: { before?: unknown; after?: unknown } = {}) => audit({ actorId: me.id, actorName: actorLabel(me), action, targetType: "staff", targetId: id, ...extra });
  if (op === "deactivate") {
    if (isSelf) return no("You can't deactivate your own account");
    if (t.role === "owner" && (await otherActiveOwners(t.id)) === 0) return no("There must be at least one active owner");
    await updateStaff(id, { active: false });
    await log("staff.deactivate", { before: { active: true }, after: { active: false } });
    return yes(`${t.name} can no longer sign in`);
  }
  if (op === "activate") {
    await updateStaff(id, { active: true });
    await log("staff.activate", { before: { active: false }, after: { active: true } });
    return yes(`${t.name} can sign in again`);
  }
  if (op === "role") {
    const r = await getRole(input.role ?? "");
    if (!r) return no("Choose a valid role");
    if (t.role === "owner" && r.id !== "owner" && (await otherActiveOwners(t.id)) === 0) return no("There must be at least one owner");
    await updateStaff(id, { role: r.id });
    await log("staff.role", { before: { role: (await getRole(t.role))?.name ?? t.role }, after: { role: r.name } });
    return yes(`${t.name} is now ${r.name}`);
  }
  if (op === "delete") {
    if (isSelf) return no("You can't delete your own account");
    if (t.role === "owner" && (await otherActiveOwners(t.id)) === 0) return no("There must be at least one active owner");
    if (!input.confirm) return no("Tick the box to confirm the delete");
    await deleteStaff(id);
    await log("staff.delete", { before: { name: t.name, email: t.email, role: (await getRole(t.role))?.name ?? t.role, active: t.active } });
    return yes(`Deleted ${t.name}'s account. ${t.email} can be used for a new account.`);
  }
  if (op === "reset_2fa") {
    await updateStaff(id, { totpSecret: null, totpEnabled: false });
    await log("staff.reset_2fa");
    return yes(`${t.name} must set up 2FA again at next sign-in`);
  }
  if (op === "reset_password") {
    const password = tempPassword();
    await updateStaff(id, { passwordHash: hashPassword(password) });
    await log("staff.reset_password");
    return yes(`New temporary password set for ${t.email}`, { email: t.email, password });
  }
  return no("Unknown action");
}
