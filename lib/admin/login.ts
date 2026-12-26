import "server-only";
import { getStaffByEmail, updateStaff, verifyPassword, type Staff } from "./staff";
import { verifyTotp } from "./totp";
import { audit } from "./audit";
import { noteFailure } from "../security/log";
import { clientIp, countHit, overLimit } from "../rateLimit";

/**
 * The two steps of a staff sign-in, shared by the admin website (app/suntech/auth-actions.ts) and the staff app
 * (/api/staff/login and /code), so both have the same limits, security log and audit entries.
 */
const WINDOW = 15 * 60_000, PER_IP_AND_EMAIL = 6;
/** Doesn't depend on the IP: failed sign-ins for one staff email from anywhere. */
const PER_EMAIL = 20;

/** Step 1: email and password. */
export async function checkPassword(headers: Headers, emailRaw: string, passwordRaw: string, via: { where: string; app?: boolean }): Promise<Staff | "rate" | "bad"> {
  const email = emailRaw.trim().toLowerCase().slice(0, 200), password = passwordRaw.slice(0, 200);
  const key = `login|${clientIp(headers)}|${email}`, emailKey = `login|*|${email}`;
  if (overLimit(key, PER_IP_AND_EMAIL) || overLimit(emailKey, PER_EMAIL)) { noteFailure(headers, "staffBlocked", via.where); return "rate"; }
  const staff = email ? await getStaffByEmail(email) : null;
  // Always run a hash check so timing doesn't reveal whether the email exists.
  const good = staff ? verifyPassword(password, staff.passwordHash) : (verifyPassword(password, `${"00".repeat(16)}:${"00".repeat(64)}`), false);
  if (!staff || !good || !staff.active) {
    noteFailure(headers, "staffLogin", via.where);
    countHit(key, WINDOW);
    countHit(emailKey, WINDOW);
    return "bad";
  }
  await updateStaff(staff.id, { lastLoginAt: new Date().toISOString() });
  await audit({ actorId: staff.id, actorName: staff.name, action: "staff.login", targetType: "staff", targetId: staff.id, ...(via.app ? { reason: "Staff app" } : {}) });
  return staff;
}

/** Step 2: the 6-digit code. The first right code also turns two-factor sign-in on. */
export async function checkCode(headers: Headers, staff: Staff, code: string, where: string): Promise<"ok" | "rate" | "code"> {
  const key = `totp|${staff.id}`;
  if (overLimit(key, 6)) return "rate";
  if (!staff.totpSecret || !verifyTotp(staff.totpSecret, code)) {
    noteFailure(headers, "staffCode", where);
    countHit(key, 10 * 60_000);
    return "code";
  }
  if (!staff.totpEnabled) {
    await updateStaff(staff.id, { totpEnabled: true });
    await audit({ actorId: staff.id, actorName: staff.name, action: "staff.2fa_enabled", targetType: "staff", targetId: staff.id });
  }
  return "ok";
}
