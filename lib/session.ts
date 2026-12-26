import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { createHmac, timingSafeEqual } from "crypto";
import { DATA_DIR } from "./dataDir";

/** Checking a customer's session cookie, without the database: shared by lib/auth.ts and lib/apiGuard.ts (proxy.ts). */
export const SESSION_COOKIE = "trg-session";
export const SECRET_FILE = path.join(DATA_DIR, ".auth-secret");

/** The secret sessions are signed with, or null when none has been made yet (lib/auth.ts makes it). */
export async function readSecret(): Promise<string | null> {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  try { return (await fs.readFile(SECRET_FILE, "utf8")).trim() || null; } catch { return null; }
}

export const signSession = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

/** The customer id in a genuine, unexpired session cookie, else null. */
export function verifySession(raw: string | undefined, secret: string): string | null {
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const good = Buffer.from(signSession(payload, secret)), given = Buffer.from(sig);
  if (given.length !== good.length || !timingSafeEqual(given, good)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof uid === "string" && typeof exp === "number" && exp >= Date.now() ? uid : null;
  } catch { return null; }
}
