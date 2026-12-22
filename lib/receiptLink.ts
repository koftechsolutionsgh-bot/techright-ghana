import { createHmac, timingSafeEqual } from "crypto";
import { getSecret } from "@/lib/auth";

/**
 * Private receipt links for the mobile app. The app signs in with its own copy of the session cookie, which the
 * phone's browser does not have, so it asks for a link that opens the receipt PDF without a session. The link names
 * one order and its owner and stops working after a few minutes.
 */
const LIFETIME_MS = 10 * 60 * 1000;

async function keyFor(orderId: string, userId: string, exp: number) {
  return createHmac("sha256", `receipt:${await getSecret()}`).update(`${orderId}.${userId}.${exp}`).digest("base64url");
}

export async function receiptLink(orderId: string, userId: string) {
  const exp = Date.now() + LIFETIME_MS;
  return `/api/orders/${encodeURIComponent(orderId)}/receipt?exp=${exp}&key=${await keyFor(orderId, userId, exp)}`;
}

/** True when `key` is a link made by [receiptLink] for this order and owner, and it has not expired. */
export async function receiptKeyValid(orderId: string, userId: string, expRaw: string | null, key: string | null) {
  const exp = Number(expRaw);
  if (!key || !Number.isFinite(exp) || exp < Date.now() || exp > Date.now() + LIFETIME_MS) return false;
  const good = await keyFor(orderId, userId, exp);
  return key.length === good.length && timingSafeEqual(Buffer.from(key), Buffer.from(good));
}
