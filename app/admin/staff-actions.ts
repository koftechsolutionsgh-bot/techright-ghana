"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import { createStaff, getStaff, hashPassword, listStaff, updateStaff } from "@/lib/admin/staff";
import { isRole } from "@/lib/admin/perms";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const back = (kind: "ok" | "err", msg: string) => redirect(`/admin/staff?${kind}=${encodeURIComponent(msg)}`);
const tempPassword = () => `${randomBytes(6).toString("base64url")}-${Math.floor(1000 + Math.random() * 9000)}x`;

/** Shows a generated password once: kept in a short-lived cookie instead of the URL so it isn't logged or saved in history. */
async function flashPassword(email: string, pw: string) {
  (await cookies()).set("trg-flash", JSON.stringify({ email, pw }), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/admin/staff", maxAge: 60 });
}

async function otherActiveOwners(exceptId: string) {
  return (await listStaff()).filter((s) => s.role === "owner" && s.active && s.id !== exceptId).length;
}

export async function createStaffAction(formData: FormData) {
  const me = await requireStaff("staff.manage");
  const name = String(formData.get("name") ?? "").trim(), email = String(formData.get("email") ?? "").trim().toLowerCase(), role = String(formData.get("role") ?? "");
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !isRole(role)) back("err", "Enter a name, a valid email and a role");
  const pw = tempPassword();
  const s = await createStaff({ name, email, role: role as never, password: pw });
  if (typeof s === "string") back("err", "That email already has an account");
  await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.create", targetType: "staff", targetId: (s as { id: string }).id, after: { name, email, role } });
  await flashPassword(email, pw);
  back("ok", `Account created for ${email}`);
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
    const role = String(formData.get("role") ?? "");
    if (!isRole(role)) back("err", "Choose a valid role");
    if (t.role === "owner" && role !== "owner" && (await otherActiveOwners(t.id)) === 0) back("err", "There must be at least one owner");
    await updateStaff(id, { role: role as never });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.role", targetType: "staff", targetId: id, before: { role: t.role }, after: { role } });
    back("ok", `${t.name} is now ${role}`);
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
