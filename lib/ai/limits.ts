import "server-only";

/**
 * Simple in-memory limits for the chat assistant: per-visitor message rate and a daily cap for the whole site.
 * They reset when the server restarts, which is fine as a cost guard (the provider's own spending limit is the hard stop).
 */
const WINDOW_MS = 10 * 60_000;
const PER_VISITOR = Number(process.env.AI_MESSAGES_PER_10_MIN ?? 20);
const DAILY_CAP = Number(process.env.AI_DAILY_LIMIT ?? 400);

const hits = new Map<string, number[]>();
let day = "", today = 0;

export function checkLimits(visitor: string): "ok" | "slow_down" | "daily_cap" {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; }
  if (today >= DAILY_CAP) return "daily_cap";
  const now = Date.now();
  const recent = (hits.get(visitor) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_VISITOR) { hits.set(visitor, recent); return "slow_down"; }
  recent.push(now);
  hits.set(visitor, recent);
  today++;
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return "ok";
}
