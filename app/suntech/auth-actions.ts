"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "crypto";
import { countStaff, createStaff, getStaffByEmail, updateStaff, verifyPassword, hashPassword } from "@/lib/admin/staff";
import { currentStaff, endStaffSession, startStaffSession } from "@/lib/admin/session";
import { verifyTotp } from "@/lib/admin/totp";
import { audit } from "@/lib/admin/audit";
import { getRole } from "@/lib/admin/roles";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const passwordOk = (p: string) => p.length >= 10 && p.length <= 200 && /[A-Za-z]/.test(p) && /\d/.test(p);

// Throttles (per server process): sign-in attempts per IP+email, and 2FA attempts per staff member.
const tries = new Map<string, { n: number; reset: number }>();
function throttled(key: string, max: number, windowMs: number, count: boolean) {
  const t = tries.get(key);
  const live = t && t.reset > Date.now();
  if (live && t.n >= max) return true;
  if (count) tries.set(key, { n: live ? t.n + 1 : 1, reset: live ? t.reset : Date.now() + windowMs });
  return false;
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `login|${ip}|${email}`;
  if (throttled(key, 6, 15 * 60_000, false)) redirect("/suntech/login?err=rate");
  const staff = email ? await getStaffByEmail(email) : null;
  // Always run a hash check so timing doesn't reveal whether the email exists.
  const good = staff ? verifyPassword(password, staff.passwordHash) : (verifyPassword(password, `${"00".repeat(16)}:${"00".repeat(64)}`), false);
  if (!staff || !good || !staff.active) { throttled(key, 6, 15 * 60_000, true); redirect("/suntech/login?err=bad"); }
  await updateStaff(staff.id, { lastLoginAt: new Date().toISOString() });
  await startStaffSession(staff.id, false);
  await audit({ actorId: staff.id, actorName: staff.name, action: "staff.login", targetType: "staff", targetId: staff.id });
  redirect("/suntech/2fa");
}

export async function logoutAction() {
  await endStaffSession();
  redirect("/suntech/login");
}

/** One-time creation of the first owner. Only works while there are no staff, and needs the server's ADMIN_KEY. */
export async function setupAction(formData: FormData) {
  if ((await countStaff()) > 0) redirect("/suntech/login");
  const key = process.env.ADMIN_KEY;
  const given = Buffer.from(String(formData.get("adminKey") ?? "")), want = Buffer.from(key ?? "");
  if (!key || given.length !== want.length || !timingSafeEqual(given, want)) redirect("/suntech/setup?err=key");
  const name = String(formData.get("name") ?? "").trim(), email = String(formData.get("email") ?? "").trim().toLowerCase(), password = String(formData.get("password") ?? "");
  if (name.length < 2 || !emailOk(email)) redirect("/suntech/setup?err=details");
  if (!passwordOk(password)) redirect("/suntech/setup?err=password");
  const s = await createStaff({ name, email, role: "owner", password });
  if (typeof s === "string") redirect("/suntech/setup?err=details");
  await audit({ actorId: s.id, actorName: s.name, action: "staff.create_owner", targetType: "staff", targetId: s.id });
  redirect("/suntech/login?ok=created");
}

/** After a recovery attempt: what went wrong, with the name and email kept (the password and key are typed again). */
export type RecoverState = { error: string; name: string; email: string; n: number } | null;

/**
 * Lost access: with the server's ADMIN_KEY, makes an email an Owner even when staff already exist. An existing account
 * gets the new password, is unlocked, and sets up 2FA again at its next sign-in; otherwise a new Owner is created.
 */
export async function recoverAction(_prev: RecoverState, formData: FormData): Promise<RecoverState> {
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " "), email = String(formData.get("email") ?? "").trim().toLowerCase(), password = String(formData.get("password") ?? "");
  const fail = (error: string): RecoverState => ({ error, name, email, n: Date.now() });
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const tkey = `recover|${ip}`;
  if (throttled(tkey, 5, 15 * 60_000, false)) return fail("Too many attempts. Try again in 15 minutes.");
  const key = process.env.ADMIN_KEY;
  const given = Buffer.from(String(formData.get("adminKey") ?? "")), want = Buffer.from(key ?? "");
  if (!key || given.length !== want.length || !timingSafeEqual(given, want)) { throttled(tkey, 5, 15 * 60_000, true); return fail("That ADMIN_KEY is not correct."); }
  if (name.length < 2 || name.length > 60 || !emailOk(email)) return fail("Enter your name and a valid email.");
  if (!passwordOk(password)) return fail("Password needs at least 10 characters, with a letter and a number.");
  const existing = await getStaffByEmail(email);
  let id: string;
  if (existing) {
    await updateStaff(existing.id, { name, role: "owner", active: true, passwordHash: hashPassword(password), totpSecret: null, totpEnabled: false });
    id = existing.id;
  } else {
    const s = await createStaff({ name, email, role: "owner", password });
    if (typeof s === "string") return fail("That email already has an account. Try again.");
    id = s.id;
  }
  await audit({
    actorId: null, actorName: "Recovery with the server key", action: "staff.recover", targetType: "staff", targetId: id,
    before: existing ? { name: existing.name, role: (await getRole(existing.role))?.name ?? existing.role, active: existing.active, twoFactor: existing.totpEnabled } : undefined,
    after: { name, email, role: "Owner", active: true, twoFactor: "set up again at next sign-in" },
  });
  await endStaffSession(); // this browser signs in afresh with the new details
  redirect("/suntech/login?ok=recovered");
}

/** Step 2 of sign-in (and first-time enrolment): checks the 6-digit code. */
export async function verifyTotpAction(formData: FormData) {
  const cur = await currentStaff();
  if (!cur) redirect("/suntech/login");
  const { staff } = cur;
  if (!staff.totpSecret) redirect("/suntech/2fa");
  const key = `totp|${staff.id}`;
  if (throttled(key, 6, 10 * 60_000, false)) redirect("/suntech/2fa?err=rate");
  if (!verifyTotp(staff.totpSecret, String(formData.get("code") ?? ""))) { throttled(key, 6, 10 * 60_000, true); redirect("/suntech/2fa?err=code"); }
  if (!staff.totpEnabled) {
    await updateStaff(staff.id, { totpEnabled: true });
    await audit({ actorId: staff.id, actorName: staff.name, action: "staff.2fa_enabled", targetType: "staff", targetId: staff.id });
  }
  await startStaffSession(staff.id, true);
  redirect("/suntech");
}

export async function changePasswordAction(formData: FormData) {
  const cur = await currentStaff();
  if (!cur || !cur.mfa) redirect("/suntech/login");
  const current = String(formData.get("current") ?? ""), next = String(formData.get("next") ?? "");
  if (!verifyPassword(current, cur.staff.passwordHash)) redirect("/suntech/account?err=current");
  if (!passwordOk(next)) redirect("/suntech/account?err=password");
  await updateStaff(cur.staff.id, { passwordHash: hashPassword(next) });
  await audit({ actorId: cur.staff.id, actorName: cur.staff.name, action: "staff.password_changed", targetType: "staff", targetId: cur.staff.id });
  redirect("/suntech/account?ok=1");
}
