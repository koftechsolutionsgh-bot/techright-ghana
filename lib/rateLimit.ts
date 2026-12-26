import "server-only";
import { visitorIp } from "./visitorIp";

/**
 * In-memory rate limits (per server process), shared by every form and API that needs one.
 * Old counters are pruned, so a flood of requests with made-up IPs can't grow memory without end.
 */
type Bucket = { n: number; reset: number };
const buckets = new Map<string, Bucket>();
const PRUNE_AT = 5_000, HARD_CAP = 50_000;

function live(key: string) {
  const b = buckets.get(key);
  return b && b.reset > Date.now() ? b : undefined;
}

function prune() {
  if (buckets.size < PRUNE_AT) return;
  const now = Date.now();
  for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
  // Still huge (an attack): drop the oldest counters. Maps iterate in insertion order.
  if (buckets.size >= HARD_CAP) for (const k of [...buckets.keys()].slice(0, buckets.size - HARD_CAP / 2)) buckets.delete(k);
}

/** True when `key` has already been counted `max` times in its current window. */
export function overLimit(key: string, max: number) {
  return (live(key)?.n ?? 0) >= max;
}

/** Counts one hit against `key`; a new window of `windowMs` starts when the last one has run out. */
export function countHit(key: string, windowMs: number) {
  const b = live(key);
  if (b) { b.n++; return; }
  prune();
  buckets.set(key, { n: 1, reset: Date.now() + windowMs });
}

/** Checks and counts in one step: false when over the limit (nothing counted), true otherwise. */
export function allowHit(key: string, max: number, windowMs: number) {
  if (overLimit(key, max)) return false;
  countHit(key, windowMs);
  return true;
}

/** Whole seconds until `key`'s window ends (at least 1), for a 429's Retry-After header. */
export function retryAfter(key: string) {
  return Math.max(1, Math.ceil(((live(key)?.reset ?? 0) - Date.now()) / 1000));
}

export function clearHits(key: string) {
  buckets.delete(key);
}

/**
 * Who a limit counts: the address that connected to Hostinger's CDN, which the CDN puts in X-Real-IP and at the END of
 * X-Forwarded-For. Anything before that was written by the sender, so using it would let one person look like thousands.
 * An IPv6 connection gets a whole /64 block of addresses, so those count as one.
 * https://www.hostinger.com/support/hostinger-cdn-visitor-ip-addresses-in-logs-and-analytics/
 */
export function clientIp(headers: Headers) {
  const ip = visitorIp(headers);
  if (!ip) return "local";
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::"), left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
