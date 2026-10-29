import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

/** Standard time-based one-time passwords (RFC 6238, 6 digits, 30 s), compatible with Google Authenticator, Authy, etc. */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateSecret() {
  const bytes = randomBytes(20);
  let bits = "", out = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}

function decode(secret: string) {
  let bits = "";
  for (const c of secret.replace(/=+$/, "").toUpperCase()) { const v = ALPHABET.indexOf(c); if (v >= 0) bits += v.toString(2).padStart(5, "0"); }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function codeAt(secret: string, step: number) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** Accepts the current code and one step either side to allow for clock drift. */
export function verifyTotp(secret: string, token: string) {
  const t = token.replace(/\s/g, "");
  if (!/^\d{6}$/.test(t)) return false;
  const now = Math.floor(Date.now() / 30_000);
  return [-1, 0, 1].some((d) => {
    const a = Buffer.from(codeAt(secret, now + d)), b = Buffer.from(t);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export const otpauthUri = (email: string, secret: string) =>
  `otpauth://totp/${encodeURIComponent(`TechRight Admin:${email}`)}?secret=${secret}&issuer=${encodeURIComponent("TechRight Admin")}&digits=6&period=30`;

/** Test helper / CLI: the code valid right now. */
export const currentCode = (secret: string) => codeAt(secret, Math.floor(Date.now() / 30_000));
