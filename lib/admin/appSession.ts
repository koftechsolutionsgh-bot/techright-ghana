import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSecret } from "../auth";
import { getStaff, type Staff } from "./staff";
import { getRole } from "./roles";
import { can, type Perm } from "./perms";
import type { StaffMember } from "./session";

/**
 * Sign-in for the staff phone app (TechRight Admin). The app sends a signed token in the Authorization header; the
 * admin website's cookie is not accepted here, nor the token there.
 *
 * The signature includes the person's password hash and 2FA secret, so changing or resetting either one signs their
 * phones out at once. Staff and roles are re-read on every request, so a deactivated account or a changed role also
 * applies at once. The token lasts 14 days because the app itself asks for the phone's fingerprint or PIN when opened.
 */
const DAYS = 14, TICKET_MINUTES = 10;
type Purpose = "app" | "ticket";

const b64 = (s: string) => Buffer.from(s).toString("base64url");
async function sign(purpose: Purpose, payload: string, s: Staff) {
  return createHmac("sha256", `staff-${purpose}:${await getSecret()}`).update(`${payload}|${s.passwordHash}|${s.totpSecret ?? ""}`).digest("base64url");
}
async function issue(purpose: Purpose, s: Staff, ms: number) {
  const payload = b64(JSON.stringify({ sid: s.id, exp: Date.now() + ms }));
  return `${payload}.${await sign(purpose, payload, s)}`;
}

/** Full access, given once the 6-digit code was right. */
export const issueAppToken = (s: Staff) => issue("app", s, DAYS * 864e5);
/** Proof of the password step only; all it can do is enter the code. */
export const issueTicket = (s: Staff) => issue("ticket", s, TICKET_MINUTES * 60_000);

/** The active staff member a token or ticket belongs to, or null. */
export async function readToken(purpose: Purpose, raw: unknown): Promise<Staff | null> {
  if (typeof raw !== "string" || raw.length > 1000) return null;
  const [payload, sig, extra] = raw.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  let sid: unknown, exp: unknown;
  try { ({ sid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString())); } catch { return null; }
  if (typeof sid !== "string" || typeof exp !== "number" || exp < Date.now()) return null;
  const staff = await getStaff(sid);
  if (!staff || !staff.active) return null;
  const given = Buffer.from(sig), good = Buffer.from(await sign(purpose, payload, staff));
  return given.length === good.length && timingSafeEqual(given, good) ? staff : null;
}

/** A refusal with a message staff can read. Throw it anywhere inside a staff route. */
export class StaffError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
export function errorReply(e: unknown) {
  if (e instanceof StaffError) return reply({ error: e.code, message: e.message }, e.status);
  console.error("staff api:", e);
  return reply({ error: "server_error", message: "Something went wrong on the server. Try again." }, 500);
}

interface Ctx { req: NextRequest; staff: StaffMember; params: Record<string, string>; query: URLSearchParams; body: Record<string, unknown> }

/** Wraps a staff route: signed in past 2FA, holding `perm` (when one is given), with the body read and errors as JSON. */
export function staffRoute(perm: Perm | null, run: (c: Ctx) => Promise<unknown>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (req: NextRequest, ctx: { params: Promise<any> }) => {
    try {
      const s = await readToken("app", /^Bearer (\S+)$/.exec(req.headers.get("authorization") ?? "")?.[1]);
      if (!s || !s.totpEnabled) throw new StaffError(401, "signed_out", "Please sign in again.");
      const role = await getRole(s.role);
      const staff: StaffMember = { ...s, roleName: role?.name ?? "No role", perms: role?.perms ?? [] };
      if (perm && !can(staff, perm)) throw new StaffError(403, "no_access", "Your role doesn't have access to this.");
      return reply(await run({ req, staff, params: (await ctx?.params) ?? {}, query: req.nextUrl.searchParams, body: await readBody(req) }));
    } catch (e) { return errorReply(e); }
  };
}

export async function readBody(req: NextRequest): Promise<Record<string, unknown>> {
  if (req.method === "GET" || req.headers.get("content-type")?.startsWith("image/")) return {}; // the route reads a picture itself
  const b = await req.json().catch(() => null);
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}
export const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
