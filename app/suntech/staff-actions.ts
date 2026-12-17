"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import { createStaff, deleteStaff, getStaff, hashPassword, listStaff, updateStaff } from "@/lib/admin/staff";
import { getRole } from "@/lib/admin/roles";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const back = (kind: "ok" | "err", msg: string) => redirect(`/suntech/staff?${kind}=${encodeURIComponent(msg)}`);
const tempPassword = () => `${randomBytes(6).toString("base64url")}-${Math.floor(1000 + Math.random() * 9000)}x`;

/** Shows a generated password once: kept in a short-lived cookie instead of the URL so it isn't logged or saved in history. */
async function flashPassword(email: string, pw: string) {
  (await cookies()).set("trg-flash", JSON.stringify({ email, pw }), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/suntech/staff", maxAge: 60 });
}

async function otherActiveOwners(exceptId: string) {
  return (await listStaff()).filter((s) => s.role === "owner" && s.active && s.id !== exceptId).length;
}

export async function createStaffAction(formData: FormData) {
  const me = await requireStaff("staff.manage");
  const name = String(formData.get("name") ?? "").trim(), email = String(formData.get("email") ?? "").trim().toLowerCase(), role = await getRole(String(formData.get("role") ?? ""));
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !role) back("err", "Enter a name, a valid email and a role");
  const pw = tempPassword();
  const s = await createStaff({ name, email, role: role!.id, password: pw });
  if (typeof s === "string") back("err", "That email already has an account");
  await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.create", targetType: "staff", targetId: (s as { id: string }).id, after: { name, email, role: role!.name } });
  await flashPassword(email, pw);
  back("ok", `Account created for ${email}`);
}

/** After a rename attempt: what went wrong, with the typed name kept (`n` re-mounts the form each time). */
export type RenameState = { error: string; name: string; n: number } | null;

/** Changes the name shown in the admin and on new audit entries; older entries keep the name they were made under. */
export async function renameStaffAction(_prev: RenameState, formData: FormData): Promise<RenameState> {
  const me = await requireStaff("staff.manage");
  const id = String(formData.get("id") ?? ""), name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const fail = (error: string): RenameState => ({ error, name, n: Date.now() });
  if (name.length < 2 || name.length > 60) return fail("Enter a name between 2 and 60 letters long");
  const t = await getStaff(id);
  if (!t) return fail("This person's account no longer exists");
  if (name !== t.name) {
    await updateStaff(id, { name });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.rename", targetType: "staff", targetId: id, before: { name: t.name }, after: { name } });
  }
  return back("ok", name === t.name ? `${name}'s name is unchanged` : `${t.name} is now called ${name}`);
}

export async function staffOpAction(formData: FormData) {
  const me = await requireStaff("staff.manage");
  const id = String(formData.get("id") ?? ""), op = String(formData.get("op") ?? "");
  const target = await getStaff(id);
  if (!target) back("err", "Staff member not found");
  const t = target!;
  const isSelf = t.id === me.id;
  if (op === "deactivate") {
    if (isSelf) back("err", "You can't deactivate your own account");
    if (t.role === "owner" && (await otherActiveOwners(t.id)) === 0) back("err", "There must be at least one active owner");
    await updateStaff(id, { active: false });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.deactivate", targetType: "staff", targetId: id, before: { active: true }, after: { active: false } });
    back("ok", `${t.name} can no longer sign in`);
  }
  if (op === "activate") {
    await updateStaff(id, { active: true });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.activate", targetType: "staff", targetId: id, before: { active: false }, after: { active: true } });
    back("ok", `${t.name} can sign in again`);
  }
  if (op === "role") {
    const role = await getRole(String(formData.get("role") ?? ""));
    if (!role) back("err", "Choose a valid role");
    const r = role!;
    if (t.role === "owner" && r.id !== "owner" && (await otherActiveOwners(t.id)) === 0) back("err", "There must be at least one owner");
    await updateStaff(id, { role: r.id });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.role", targetType: "staff", targetId: id, before: { role: (await getRole(t.role))?.name ?? t.role }, after: { role: r.name } });
    back("ok", `${t.name} is now ${r.name}`);
  }
  if (op === "delete") {
    if (isSelf) back("err", "You can't delete your own account");
    if (t.role === "owner" && (await otherActiveOwners(t.id)) === 0) back("err", "There must be at least one active owner");
    if (formData.get("confirm") !== "yes") back("err", "Tick the box to confirm the delete");
    await deleteStaff(id);
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.delete", targetType: "staff", targetId: id, before: { name: t.name, email: t.email, role: (await getRole(t.role))?.name ?? t.role, active: t.active } });
    back("ok", `Deleted ${t.name}'s account. ${t.email} can be used for a new account.`);
  }
  if (op === "reset_2fa") {
    await updateStaff(id, { totpSecret: null, totpEnabled: false });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.reset_2fa", targetType: "staff", targetId: id });
    back("ok", `${t.name} must set up 2FA again at next sign-in`);
  }
  if (op === "reset_password") {
    const pw = tempPassword();
    await updateStaff(id, { passwordHash: hashPassword(pw) });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.reset_password", targetType: "staff", targetId: id });
    await flashPassword(t.email, pw);
    back("ok", `New temporary password set for ${t.email}`);
  }
  back("err", "Unknown action");
}
