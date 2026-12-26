import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes, randomInt } from "crypto";

import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";
import { notify } from "./inbox";
import type { Order } from "./db";
import type { Product } from "./types";

/**
 * Spin & Win (mobile app).
 *
 * Every order of SPIN_MIN_ORDER or more (goods, after any discount) earns one spin once it is marked delivered.
 * The server draws the prize (the app only animates the wheel to it), so it can't be picked on the phone.
 * The prize is a percentage off every product tagged SPIN_TAG in the admin, for REWARD_USES orders within
 * REWARD_HOURS of the spin. Cancelling an order that used it gives that use back.
 */
export const SPIN_MIN_ORDER = 10_000;
export const SPIN_TAG = "spin-deal";
export const REWARD_HOURS = 48;
export const REWARD_USES = 2;
/** The wheel, in drawing order: each prize and its chance out of 100. */
export const SPIN_PRIZES = [
  { percent: 5, weight: 35 },
  { percent: 10, weight: 30 },
  { percent: 15, weight: 20 },
  { percent: 20, weight: 10 },
  { percent: 30, weight: 5 },
] as const;
/** Only orders delivered from this day on earn spins (the day Spin & Win started). */
const SPIN_START = "2026-12-20T00:00:00Z";

export interface SpinReward {
  id: string;
  userId: string;
  /** The delivered order that earned the spin (one spin per order). */
  orderId: string;
  createdAt: string;
  /** Set once spun. */
  percent?: number;
  spunAt?: string;
  expiresAt?: string;
  usesLeft: number;
  /** Orders the discount was used on. */
  usedOrders: string[];
}

/** Why a reward can't be used at checkout; the code is returned to the app as the `error`. */
export class SpinError extends Error {
  code: "reward_invalid" | "reward_expired" | "reward_used_up" | "no_spin_items";
  constructor(code: "reward_invalid" | "reward_expired" | "reward_used_up" | "no_spin_items") {
    super(code);
    this.code = code;
  }
}

const FILE = path.join(DATA_DIR, "spin_rewards.json");
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function readFile(): Promise<SpinReward[]> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return []; }
}
const writeFile = (all: SpinReward[]) => writeData(FILE, JSON.stringify(all, null, 2));

const fromRow = (r: Row): SpinReward => ({
  id: r.id, userId: r.user_id, orderId: r.order_id, createdAt: r.created_at,
  ...(r.percent != null ? { percent: Number(r.percent) } : {}),
  ...(r.spun_at ? { spunAt: r.spun_at } : {}), ...(r.expires_at ? { expiresAt: r.expires_at } : {}),
  usesLeft: Number(r.uses_left ?? 0), usedOrders: (r.used_orders ?? []) as string[],
});
const toRow = (s: SpinReward): Row => ({
  id: s.id, user_id: s.userId, order_id: s.orderId, created_at: s.createdAt, percent: s.percent ?? null,
  spun_at: s.spunAt ?? null, expires_at: s.expiresAt ?? null, uses_left: s.usesLeft, used_orders: s.usedOrders,
});

async function listFor(userId: string): Promise<SpinReward[]> {
  if (sb) return (ok(await sb.from("spin_rewards").select("*").eq("user_id", userId).order("created_at")) ?? []).map(fromRow);
  return (await readFile()).filter((s) => s.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

async function getReward(id: string): Promise<SpinReward | null> {
  if (sb) { const r = ok(await sb.from("spin_rewards").select("*").eq("id", id).maybeSingle()); return r ? fromRow(r) : null; }
  return (await readFile()).find((s) => s.id === id) ?? null;
}

/**
 * Saves `next` only if the reward still has `expectUses` uses left (Supabase), so two checkouts at once can't both
 * take the last use. Returns false when someone else changed it first.
 */
async function saveIf(next: SpinReward, expectUses: number, expectSpun: boolean): Promise<boolean> {
  if (sb) {
    let q = sb.from("spin_rewards").update(toRow(next)).eq("id", next.id).eq("uses_left", expectUses);
    q = expectSpun ? q.not("spun_at", "is", null) : q.is("spun_at", null);
    return (ok(await q.select("id")) ?? []).length === 1;
  }
  const all = await readFile();
  const i = all.findIndex((s) => s.id === next.id);
  if (i < 0 || all[i].usesLeft !== expectUses || !!all[i].spunAt !== expectSpun) return false;
  all[i] = next;
  await writeFile(all);
  return true;
}

/** The goods value that counts towards a spin: subtotal less any discount. */
const goodsPaid = (o: Order) => o.subtotal - (o.discount?.amount ?? 0);
const deliveredAt = (o: Order) => [...o.history].reverse().find((h) => h.status === "delivered")?.at;

function qualifies(o: Order) {
  const at = deliveredAt(o);
  return o.status === "delivered" && !o.testPayment && goodsPaid(o) >= SPIN_MIN_ORDER && !!at && at >= SPIN_START;
}

/**
 * Gives the customer a spin for a delivered order of SPIN_MIN_ORDER or more (once per order), and with
 * `tell` sends them an inbox message (and a push to the app) about it.
 */
export async function grantSpin(o: Order, tell: boolean) {
  if (!qualifies(o)) return;
  const s: SpinReward = { id: `spin_${randomBytes(6).toString("hex")}`, userId: o.userId, orderId: o.id, createdAt: new Date().toISOString(), usesLeft: 0, usedOrders: [] };
  let added: boolean;
  if (sb) {
    added = (ok(await sb.from("spin_rewards").upsert(toRow(s), { onConflict: "order_id", ignoreDuplicates: true }).select("id")) ?? []).length > 0;
  } else {
    const all = await readFile();
    added = !all.some((x) => x.orderId === o.id);
    if (added) { all.push(s); await writeFile(all); }
  }
  if (added && tell) await notify(o.userId, "spin_unlocked", {});
}

/** Catches up on any qualifying delivered orders that don't have their spin yet (no message for these). */
export async function syncSpins(orders: Order[]) {
  for (const o of orders) if (qualifies(o)) await grantSpin(o, false);
}

const active = (s: SpinReward, now = Date.now()) => !!s.spunAt && s.usesLeft > 0 && !!s.expiresAt && new Date(s.expiresAt).getTime() > now;
const publicReward = (s: SpinReward) => ({ id: s.id, percent: s.percent!, expiresAt: s.expiresAt!, usesLeft: s.usesLeft });

/** What the app shows: spins waiting, rewards that can still be used, and the rules. */
export async function spinState(userId: string) {
  const all = await listFor(userId);
  return {
    spins: all.filter((s) => !s.spunAt).length,
    rewards: all.filter((s) => active(s)).map(publicReward),
    rules: {
      minOrder: SPIN_MIN_ORDER, hours: REWARD_HOURS, uses: REWARD_USES, tag: SPIN_TAG, prizes: SPIN_PRIZES.map((p) => p.percent),
      // Shown in the app under the wheel, so customers can see their real chances.
      chances: SPIN_PRIZES.map((p) => ({ percent: p.percent, chance: p.weight })),
    },
  };
}

function drawPercent() {
  const total = SPIN_PRIZES.reduce((s, p) => s + p.weight, 0);
  let n = randomInt(total);
  for (const p of SPIN_PRIZES) {
    if (n < p.weight) return p.percent;
    n -= p.weight;
  }
  return SPIN_PRIZES[0].percent;
}

/** Uses one of the customer's waiting spins. Returns the new reward, or null when there is no spin to use. */
export async function spinNow(userId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const next = (await listFor(userId)).find((s) => !s.spunAt);
    if (!next) return null;
    const now = new Date();
    const won: SpinReward = { ...next, percent: drawPercent(), spunAt: now.toISOString(), expiresAt: new Date(now.getTime() + REWARD_HOURS * 3600_000).toISOString(), usesLeft: REWARD_USES };
    if (await saveIf(won, next.usesLeft, false)) return publicReward(won);
  }
  return null;
}

/**
 * Checkout: takes one use of the reward for order `orderId` and returns the discount on the order's Spin & Win
 * products. Throws SpinError when it can't be used. Call releaseReward if the order then isn't saved.
 */
export async function useReward(userId: string, rewardId: string, orderId: string, lines: { id: string; price: number; qty: number }[], products: Product[]) {
  const eligible = lines.reduce((sum, l) => (products.find((p) => p.id === l.id)?.tags.includes(SPIN_TAG) ? sum + l.price * l.qty : sum), 0);
  for (let attempt = 0; attempt < 3; attempt++) {
    const s = await getReward(rewardId);
    if (!s || s.userId !== userId || !s.spunAt || !s.percent) throw new SpinError("reward_invalid");
    if (new Date(s.expiresAt!).getTime() <= Date.now()) throw new SpinError("reward_expired");
    if (s.usesLeft <= 0) throw new SpinError("reward_used_up");
    if (eligible <= 0) throw new SpinError("no_spin_items");
    const next = { ...s, usesLeft: s.usesLeft - 1, usedOrders: [...s.usedOrders, orderId] };
    if (await saveIf(next, s.usesLeft, true)) return { percent: s.percent, amount: Math.round(eligible * s.percent) / 100 };
  }
  throw new SpinError("reward_used_up");
}

/** Gives back the use an order took (the order failed or was cancelled). */
export async function releaseReward(rewardId: string, orderId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const s = await getReward(rewardId);
    if (!s || !s.usedOrders.includes(orderId)) return;
    const next = { ...s, usesLeft: s.usesLeft + 1, usedOrders: s.usedOrders.filter((x) => x !== orderId) };
    if (await saveIf(next, s.usesLeft, true)) return;
  }
}
