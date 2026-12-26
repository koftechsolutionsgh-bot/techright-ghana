import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { cookies } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { notify } from "./inbox";
import { toE164 } from "./phone";
import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";
import { clearHits, countHit, overLimit } from "./rateLimit";
import { markJoined, touchActivity } from "./activity";

/**
 * Minimal auth: scrypt-hashed passwords, HMAC-signed session cookie, users in data/users.json.
 * Like lib/db.ts, this is the only file to rewrite when moving to a real database / auth provider.
 */
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SECRET_FILE = path.join(DATA_DIR, ".auth-secret");
export const SESSION_COOKIE = "trg-session";
const SESSION_DAYS = 30;

/** avatarUrl: the Google profile photo, refreshed at every Google sign-in ("" when there is none). */
interface StoredUser { id: string; name: string; email: string; phone: string; passwordHash: string; createdAt: string; avatarUrl?: string }
export interface PublicUser { id: string; name: string; email: string; phone: string; avatarUrl: string }
export type AuthError = "invalid" | "weak_password" | "email_taken" | "bad_login" | "rate_limited";

const toPublic = (u: StoredUser): PublicUser => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, avatarUrl: u.avatarUrl ?? "" });

async function readUsers(): Promise<StoredUser[]> {
  try { return JSON.parse(await fs.readFile(USERS_FILE, "utf8")); } catch { return []; }
}

// Storage: Supabase when configured, otherwise users.json. Everything below goes through these four helpers.
const rowToUser = (r: Record<string, string>): StoredUser => ({ id: r.id, name: r.name, email: r.email, phone: r.phone, passwordHash: r.password_hash, createdAt: r.created_at, avatarUrl: r.avatar_url ?? "" });
const userToRow = (u: StoredUser) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, password_hash: u.passwordHash, created_at: u.createdAt, avatar_url: u.avatarUrl ?? "" });

async function userById(id: string): Promise<StoredUser | null> {
  if (!sb) return (await readUsers()).find((x) => x.id === id) ?? null;
  const r = ok(await sb.from("users").select("*").eq("id", id).maybeSingle());
  return r ? rowToUser(r) : null;
}
async function userByEmail(email: string): Promise<StoredUser | null> {
  if (!sb) return (await readUsers()).find((x) => x.email === email) ?? null;
  const r = ok(await sb.from("users").select("*").eq("email", email).maybeSingle());
  return r ? rowToUser(r) : null;
}
/** Returns false when the email is already taken. */
async function addUser(u: StoredUser): Promise<boolean> {
  if (!sb) {
    const users = await readUsers();
    if (users.some((x) => x.email === u.email)) return false;
    await writeData(USERS_FILE, JSON.stringify([...users, u], null, 2));
    return true;
  }
  const { error } = await sb.from("users").insert(userToRow(u));
  if (error?.code === "23505") return false;
  if (error) throw new Error(`Supabase: ${error.message}`);
  return true;
}
async function saveUser(u: StoredUser) {
  if (!sb) {
    const users = await readUsers();
    await writeData(USERS_FILE, JSON.stringify(users.map((x) => (x.id === u.id ? u : x)), null, 2));
    return;
  }
  ok(await sb.from("users").update({ name: u.name, phone: u.phone, avatar_url: u.avatarUrl ?? "" }).eq("id", u.id).select("id"));
}

let secretCache: string | null = null;
export async function getSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (secretCache) return secretCache;
  try { secretCache = (await fs.readFile(SECRET_FILE, "utf8")).trim(); }
  catch {
    secretCache = randomBytes(32).toString("hex");
    await writeData(SECRET_FILE, secretCache, { mode: 0o600 });
  }
  return secretCache;
}

function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
function verifyPassword(pw: string, stored: string) {
  if (!stored.includes(":")) return false; // social-only account: no password set
  const [saltHex, hashHex] = stored.split(":");
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(pw, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");
async function sign(payload: string) {
  return createHmac("sha256", await getSecret()).update(payload).digest("base64url");
}

async function startSession(userId: string) {
  const payload = b64(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_DAYS * 864e5 }));
  (await cookies()).set(SESSION_COOKIE, `${payload}.${await sign(payload)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The customer id in a genuine, unexpired session cookie, else null. Never touches the database. */
export async function sessionUserId(): Promise<string | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const good = await sign(payload);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof uid === "string" && typeof exp === "number" && exp >= Date.now() ? uid : null;
  } catch { return null; }
}

/** The customer a session belongs to, or null when the account is gone. Throws when the database can't be reached. */
export async function loadSessionUser(uid: string): Promise<PublicUser | null> {
  const u = await userById(uid);
  if (!u) return null;
  void touchActivity(u.id); // app or website, for the admin's Customers page
  return toPublic(u);
}

/** The signed-in customer, or null. A database problem also counts as nobody signed in. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const uid = await sessionUserId(); // outside the try: Next.js must see what cookies() throws while it builds pages
  if (!uid) return null;
  try { return await loadSessionUser(uid); } catch { return null; }
}

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export async function signUp(input: { name?: string; email?: string; phone?: string; password?: string }): Promise<{ user: PublicUser } | { error: AuthError }> {
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  const name = s(input.name).trim(), email = s(input.email).trim().toLowerCase(), phone = s(input.phone).trim(), password = s(input.password);
  if (email.length > 120 || phone.length > 30) return { error: "invalid" };
  // Every field is required: a first and last name, a valid email and Ghana phone, and a password with a letter and a number.
  if (name.split(/\s+/).filter(Boolean).length < 2 || name.length > 80 || !emailOk(email) || !toE164(phone)) return { error: "invalid" };
  if (password.length < 8 || password.length > 200 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return { error: "weak_password" };
  const user: StoredUser = { id: `u_${randomBytes(8).toString("hex")}`, name, email, phone: toE164(phone)!, passwordHash: hashPassword(password), createdAt: new Date().toISOString() };
  if (!(await addUser(user))) return { error: "email_taken" };
  await markJoined(user.id);
  await notify(user.id, "welcome", { name: user.name.split(" ")[0] });
  await startSession(user.id);
  return { user: toPublic(user) };
}

// Failed sign-ins: 8 per 15 minutes per IP+email, and 30 per 15 minutes per email from anywhere (so changing IPs
// doesn't allow guessing one account's password).
const FAIL_WINDOW = 15 * 60_000;

export async function signIn(emailRaw: string | undefined, password: string | undefined, throttleKey: string): Promise<{ user: PublicUser } | { error: AuthError }> {
  const email = (typeof emailRaw === "string" ? emailRaw : "").trim().toLowerCase().slice(0, 200);
  const pw = typeof password === "string" ? password.slice(0, 200) : "";
  const key = `signin|${throttleKey}|${email}`, emailKey = `signin|*|${email}`;
  if (overLimit(key, 8) || overLimit(emailKey, 30)) return { error: "rate_limited" };
  const u = await userByEmail(email);
  // Always run a hash check so response time doesn't reveal whether the email exists.
  const ok = u ? verifyPassword(pw, u.passwordHash) : (verifyPassword(pw, `${"00".repeat(16)}:${"00".repeat(64)}`), false);
  if (!u || !ok) {
    countHit(key, FAIL_WINDOW); countHit(emailKey, FAIL_WINDOW);
    return { error: "bad_login" };
  }
  clearHits(key);
  await startSession(u.id);
  return { user: toPublic(u) };
}

/**
 * A Google profile photo address, or null when it isn't one: only https images on Google's own photo hosts are kept,
 * since the address is shown to the customer on the website and in the app. "=s96-c" (96 px) becomes 256 px, sharp
 * enough for the account page.
 */
function googleAvatar(url: string | undefined): string | null {
  if (!url || url.length > 1000) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !/(^|\.)googleusercontent\.com$/.test(u.hostname)) return null;
  } catch { return null; }
  return url.replace(/=s\d+(-c)?$/, "=s256-c");
}

/**
 * Sign in (or create an account) from a verified social-login profile.
 * An existing account with the same email is reused, so one person never ends up with two accounts.
 * The provider's profile is the account's profile: at every sign-in the name and photo are copied from it again, so a
 * change made on Google shows on TechRight the next time the customer signs in. The phone number is never touched.
 */
export async function signInWithProvider(profile: { email: string; name: string; picture?: string }, opts: { session?: boolean } = {}): Promise<{ user: PublicUser } | { error: AuthError }> {
  const email = profile.email.trim().toLowerCase();
  if (!emailOk(email)) return { error: "invalid" };
  const name = profile.name.trim().slice(0, 80);
  const avatarUrl = googleAvatar(profile.picture);
  let u = await userByEmail(email);
  if (!u) {
    u = { id: `u_${randomBytes(8).toString("hex")}`, name: name || email.split("@")[0], email, phone: "", passwordHash: "", createdAt: new Date().toISOString(), avatarUrl: avatarUrl ?? "" };
    if (!(await addUser(u))) u = (await userByEmail(email))!; // lost a race with a parallel sign-in
    else {
      // The app's Google sign-in runs in a browser tab without a session (see below), so it says which client it is.
      await markJoined(u.id, opts.session === false ? "app" : "web");
      await notify(u.id, "welcome", { name: u.name.split(" ")[0] });
    }
  }
  const fresh: StoredUser = { ...u, name: name || u.name, avatarUrl: avatarUrl ?? u.avatarUrl ?? "" };
  if (fresh.name !== u.name || fresh.avatarUrl !== (u.avatarUrl ?? "")) {
    await saveUser(fresh);
    u = fresh;
  }
  // The mobile app signs in through a browser tab: that tab gets no session, the app gets one from redeemAppSignInCode.
  if (opts.session !== false) await startSession(u.id);
  return { user: toPublic(u) };
}

/*
 * Google sign-in for the mobile app. The app opens the normal Google flow in a browser tab; when it comes back, the
 * callback hands the app a short-lived, one-time code (in a techright:// link) instead of setting a cookie in the tab.
 * The app then posts the code to /api/app/signin and receives its own session cookie.
 * Codes are signed with a different HMAC key from sessions, so one can never be used as the other.
 */
const APP_CODE_MS = 2 * 60_000;
const usedAppCodes = new Map<string, number>(); // nonce -> expiry, so each code works once

async function signAppCode(payload: string) {
  return createHmac("sha256", `app-signin:${await getSecret()}`).update(payload).digest("base64url");
}

export async function issueAppSignInCode(userId: string) {
  const payload = b64(JSON.stringify({ uid: userId, exp: Date.now() + APP_CODE_MS, n: randomBytes(12).toString("hex") }));
  return `${payload}.${await signAppCode(payload)}`;
}

/** Checks a code from issueAppSignInCode and, if it is valid, unused and not expired, starts a session for its user. */
export async function redeemAppSignInCode(code: unknown): Promise<PublicUser | null> {
  if (typeof code !== "string" || code.length > 400) return null;
  const [payload, sig] = code.split(".");
  if (!payload || !sig) return null;
  const good = await signAppCode(payload);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  let data: { uid?: unknown; exp?: unknown; n?: unknown };
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
  const now = Date.now();
  if (typeof data.uid !== "string" || typeof data.n !== "string" || typeof data.exp !== "number" || data.exp < now) return null;
  for (const [n, exp] of usedAppCodes) if (exp < now) usedAppCodes.delete(n);
  if (usedAppCodes.has(data.n)) return null;
  usedAppCodes.set(data.n, data.exp);
  const u = await userById(data.uid);
  if (!u) return null;
  await startSession(u.id);
  return toPublic(u);
}

/** Lets a signed-in customer update their name and phone (same rules as sign-up). */
export async function updateProfile(userId: string, input: { name?: string; phone?: string }): Promise<{ user: PublicUser } | { error: AuthError }> {
  const name = typeof input.name === "string" ? input.name.trim() : "", phone = typeof input.phone === "string" ? input.phone.trim().slice(0, 30) : "";
  if (name.split(/\s+/).filter(Boolean).length < 2 || name.length > 80 || !toE164(phone)) return { error: "invalid" };
  const u = await userById(userId);
  if (!u) return { error: "invalid" };
  u.name = name; u.phone = toE164(phone)!;
  await saveUser(u);
  return { user: toPublic(u) };
}

/** For staff tools: look a customer up by id. */
export async function findUserById(id: string): Promise<PublicUser | null> {
  const u = await userById(id);
  return u ? toPublic(u) : null;
}

/** For staff tools: every customer account's id (for messages sent to all customers). */
export async function listUserIds(): Promise<string[]> {
  if (!sb) return (await readUsers()).map((u) => u.id);
  const ids: string[] = [];
  // Supabase returns at most 1,000 rows per request, so read in pages.
  for (let from = 0; ; from += 1000) {
    const rows = ok(await sb.from("users").select("id").order("created_at").range(from, from + 999)) ?? [];
    ids.push(...rows.map((r: { id: string }) => r.id));
    if (rows.length < 1000) return ids;
  }
}

/** A customer account as staff see it on the Customers page. */
export interface CustomerRow extends PublicUser { createdAt: string }

/** For staff tools: every customer account, newest first. */
export async function listUsers(): Promise<CustomerRow[]> {
  const row = (u: StoredUser): CustomerRow => ({ ...toPublic(u), createdAt: u.createdAt });
  if (!sb) return (await readUsers()).map(row).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const out: CustomerRow[] = [];
  // Supabase returns at most 1,000 rows per request, so read in pages. The password hash is never fetched.
  for (let from = 0; ; from += 1000) {
    const rows = ok(await sb.from("users").select("id,name,email,phone,created_at,avatar_url").order("created_at", { ascending: false }).range(from, from + 999)) ?? [];
    out.push(...rows.map((r: Record<string, string>) => row(rowToUser({ ...r, password_hash: "" }))));
    if (rows.length < 1000) return out;
  }
}

/** For staff tools: look a customer up by email. */
export async function findUserByEmail(email: string): Promise<PublicUser | null> {
  const u = await userByEmail(email.trim().toLowerCase());
  return u ? toPublic(u) : null;
}
