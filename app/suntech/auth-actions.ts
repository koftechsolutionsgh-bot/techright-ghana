"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "crypto";
import { countStaff, createStaff, getStaffByEmail, updateStaff, verifyPassword, hashPassword } from "@/lib/admin/staff";
import { currentStaff, endStaffSession, startStaffSession } from "@/lib/admin/session";
import { checkCode, checkPassword } from "@/lib/admin/login";
import { audit } from "@/lib/admin/audit";
import { getRole } from "@/lib/admin/roles";
import { noteFailure } from "@/lib/security/log";
import { clientIp, countHit, overLimit } from "@/lib/rateLimit";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const passwordOk = (p: string) => p.length >= 10 && p.length <= 200 && /[A-Za-z]/.test(p) && /\d/.test(p);

// Throttles (per server process). Sign-in and 2FA have theirs in lib/admin/login.ts.
function throttled(key: string, max: number, windowMs: number, count: boolean) {
  if (overLimit(key, max)) return true;
  if (count) countHit(key, windowMs);
  return false;
}

// A limit that doesn't depend on the IP: wrong ADMIN_KEY guesses across the whole site.
const KEY_GUESSES_PER_HOUR = 20, HOUR = 3600_000;

export async function loginAction(formData: FormData) {
  const staff = await checkPassword(await headers(), String(formData.get("email") ?? ""), String(formData.get("password") ?? ""), { where: "/suntech/login" });
  if (typeof staff === "string") redirect(`/suntech/login?err=${staff}`);
  await startStaffSession(staff.id, false);
  redirect("/suntech/2fa");
}

export async function logoutAction() {
  await endStaffSession();
  redirect("/suntech/login");
}

/** One-time creation of the first owner. Only works while there are no staff, and needs the server's ADMIN_KEY. */
export async function setupAction(formData: FormData) {
  if ((await countStaff()) > 0) redirect("/suntech/login");
  const tkey = `setup|${clientIp(await headers())}`;
  if (throttled(tkey, 5, 15 * 60_000, false) || throttled("adminkey|*", KEY_GUESSES_PER_HOUR, HOUR, false)) redirect("/suntech/setup?err=key");
  const key = process.env.ADMIN_KEY;
  const given = Buffer.from(String(formData.get("adminKey") ?? "")), want = Buffer.from(key ?? "");
  if (!key || given.length !== want.length || !timingSafeEqual(given, want)) { noteFailure(await headers(), "adminKey", "/suntech/setup"); throttled(tkey, 5, 15 * 60_000, true); throttled("adminkey|*", KEY_GUESSES_PER_HOUR, HOUR, true); redirect("/suntech/setup?err=key"); }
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
  const tkey = `recover|${clientIp(await headers())}`;
  if (throttled(tkey, 5, 15 * 60_000, false)) return fail("Too many attempts. Try again in 15 minutes.");
  if (throttled("adminkey|*", KEY_GUESSES_PER_HOUR, HOUR, false)) return fail("Too many wrong keys have been tried. Try again in an hour.");
  const key = process.env.ADMIN_KEY;
  const given = Buffer.from(String(formData.get("adminKey") ?? "")), want = Buffer.from(key ?? "");
  if (!key || given.length !== want.length || !timingSafeEqual(given, want)) { noteFailure(await headers(), "adminKey", "/suntech/recover"); throttled(tkey, 5, 15 * 60_000, true); throttled("adminkey|*", KEY_GUESSES_PER_HOUR, HOUR, true); return fail("That ADMIN_KEY is not correct."); }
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
  const r = await checkCode(await headers(), staff, String(formData.get("code") ?? ""), "/suntech/2fa");
  if (r !== "ok") redirect(`/suntech/2fa?err=${r}`);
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
