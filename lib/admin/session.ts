import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";
import { getSecret } from "../auth";
import { getStaff, type Staff } from "./staff";
import { getRole } from "./roles";
import { can, type Perm } from "./perms";

/**
 * Staff sessions: a signed cookie (separate from customer sessions) that lasts 8 hours.
 * `mfa` is false after the password step and only becomes true once the 6-digit code has been entered.
 * Staff are re-read on every request, so deactivating an account locks it out immediately.
 */
export const STAFF_COOKIE = "trg-staff";
const HOURS = 8;
/**
 * Part of every session's signature. Changing it signs every staff member out at once (their cookies stop verifying).
 * Changed on 2026-12-04 when the admin moved from /admin to /suntech, so everyone signed in at the old address was logged out.
 */
const SESSION_GENERATION = "2026-12-04-suntech";

const b64 = (s: string) => Buffer.from(s).toString("base64url");
async function sign(payload: string) {
  return createHmac("sha256", `staff:${SESSION_GENERATION}:${await getSecret()}`).update(payload).digest("base64url");
}

export async function startStaffSession(staffId: string, mfa: boolean) {
  const payload = b64(JSON.stringify({ sid: staffId, mfa, exp: Date.now() + HOURS * 3600_000 }));
  (await cookies()).set(STAFF_COOKIE, `${payload}.${await sign(payload)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: HOURS * 3600,
  });
}
export async function endStaffSession() { (await cookies()).delete(STAFF_COOKIE); }

/** A signed-in staff member plus their role's name and permissions, looked up on every request so a role change applies at once. */
export type StaffMember = Staff & { roleName: string; perms: Perm[] };

/** The signed-in staff member and whether they have passed 2FA, or null. */
export async function currentStaff(): Promise<{ staff: StaffMember; mfa: boolean } | null> {
  const raw = (await cookies()).get(STAFF_COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const good = await sign(payload);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const { sid, mfa, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof exp !== "number" || exp < Date.now()) return null;
    const staff = await getStaff(sid);
    if (!staff || !staff.active) return null;
    const role = await getRole(staff.role);
    return { staff: { ...staff, roleName: role?.name ?? "No role", perms: role?.perms ?? [] }, mfa: !!mfa };
  } catch { return null; }
}

/**
 * Gate for every admin page and server action: must be signed in, past 2FA, and (optionally) hold `perm`.
 * Anything that fails a step redirects (to sign-in, 2FA, or Today with a message), which also stops a server action.
 */
export async function requireStaff(perm?: Perm): Promise<StaffMember> {
  const s = await currentStaff();
  if (!s) redirect("/suntech/login");
  if (!s.mfa || !s.staff.totpEnabled) redirect("/suntech/2fa");
  if (perm && !can(s.staff, perm)) redirect("/suntech?err=noaccess"); // also stops any server action
  return s.staff;
}

export const actorLabel = (s: StaffMember) => `${s.name} (${s.roleName})`;
