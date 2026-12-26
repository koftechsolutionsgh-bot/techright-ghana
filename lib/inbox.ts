import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";

/**
 * Customer inbox. Two kinds of message:
 *  - "system": automatic notices (welcome, order updates, payment). Stored as a `code` + `vars`
 *    and translated when displayed, so each customer reads them in their own language.
 *  - "support": free text, either from the customer (dir "out") or from staff (dir "in").
 * Like the other lib files, this is the only place to change when moving to a real database.
 */
const FILE = path.join(DATA_DIR, "messages.json");

import type { Message, SystemCode } from "./inboxTypes";
import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";
import { pushForMessage, sendPush } from "./push";
import { alertCustomerMessage } from "./staffAlerts";
export type { Message, SystemCode };

async function read(): Promise<Message[]> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return []; }
}
const write = (m: Message[]) => writeData(FILE, JSON.stringify(m, null, 2));
const rowToMsg = (r: Record<string, unknown>): Message => ({
  id: r.id as string, userId: r.user_id as string, type: r.type as Message["type"], dir: r.dir as Message["dir"],
  ...(r.code ? { code: r.code as Message["code"] } : {}), ...(r.vars ? { vars: r.vars as Record<string, string> } : {}),
  ...(r.text ? { text: r.text as string } : {}), ...(r.order_id ? { orderId: r.order_id as string } : {}),
  ...(r.sender ? { by: r.sender as Message["by"] } : {}), ...(r.needs_human ? { needsHuman: true } : {}),
  createdAt: r.created_at as string, read: r.read as boolean,
});
const msgToRow = (m: Message) => ({
  id: m.id, user_id: m.userId, type: m.type, dir: m.dir, code: m.code ?? null, vars: m.vars ?? null,
  text: m.text ?? null, order_id: m.orderId ?? null, created_at: m.createdAt, read: m.read, sender: m.by ?? null, needs_human: m.needsHuman ?? false,
});
async function add(m: Message) {
  if (sb) ok(await sb.from("messages").insert(msgToRow(m)).select("id"));
  else {
    const all = await read();
    all.push(m);
    await write(all);
  }
  // Tell the customer's phones (mobile app). Not awaited: the message is saved whether or not the push goes out.
  const push = pushForMessage(m);
  if (push) void sendPush(m.userId, push);
}
const newId = () => `m_${randomBytes(6).toString("hex")}`;

export async function notify(userId: string, code: SystemCode, vars: Record<string, string> = {}, orderId?: string) {
  await add({ id: newId(), userId, type: "system", dir: "in", code, vars, ...(orderId ? { orderId } : {}), createdAt: new Date().toISOString(), read: false });
}

/** Sends the same notice to many customers, a few at a time. Returns how many got it. */
export async function notifyMany(userIds: string[], code: SystemCode, vars: Record<string, string>) {
  let sent = 0;
  // Without a database the inbox is one file, so messages are saved one after another to never overwrite each other.
  const size = sb ? 10 : 1;
  for (let i = 0; i < userIds.length; i += size) {
    const results = await Promise.allSettled(userIds.slice(i, i + size).map((id) => notify(id, code, vars)));
    sent += results.filter((r) => r.status === "fulfilled").length;
  }
  return sent;
}

export async function listMessages(userId: string) {
  if (sb) return (ok(await sb.from("messages").select("*").eq("user_id", userId).order("created_at")) ?? []).map(rowToMsg);
  return (await read()).filter((m) => m.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function unreadCount(userId: string) {
  if (sb) {
    const { count, error } = await sb.from("messages").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("dir", "in").eq("read", false);
    if (error) throw new Error(`Supabase: ${error.message}`);
    return count ?? 0;
  }
  return (await read()).filter((m) => m.userId === userId && m.dir === "in" && !m.read).length;
}

export async function sendSupport(userId: string, text: string, dir: "in" | "out" = "out", opts: { by?: Message["by"]; needsHuman?: boolean } = {}) {
  const clean = text.trim().slice(0, dir === "in" ? 2000 : 1000);
  if (!clean) return null;
  const by = opts.by ?? (dir === "out" ? "customer" : "staff");
  const msg: Message = { id: newId(), userId, type: "support", dir, text: clean, by, ...(opts.needsHuman ? { needsHuman: true } : {}), createdAt: new Date().toISOString(), read: dir === "out" };
  await add(msg);
  // Tell the staff app about customers' messages, and when the assistant hands one over. Not awaited, like the push above.
  if (by === "customer" || opts.needsHuman) void alertCustomerMessage(userId, clean, by !== "customer").catch((e) => console.error("staff alert:", e));
  return msg;
}

/** Marks the given messages (or all of the user's, when `ids` is omitted) as read. */
export async function markRead(userId: string, ids?: string[]) {
  if (sb) {
    let q = sb.from("messages").update({ read: true }).eq("user_id", userId).eq("read", false);
    if (ids) q = q.in("id", ids);
    ok(await q.select("id"));
    return;
  }
  const all = await read();
  let changed = false;
  for (const m of all) if (m.userId === userId && !m.read && (!ids || ids.includes(m.id))) { m.read = true; changed = true; }
  if (changed) await write(all);
}

// ---- support conversations, for the AI assistant and the admin "Messages" page ----

export type ThreadState = "ai" | "needs_team" | "team_active";
export interface SupportThread { userId: string; messages: Message[]; state: ThreadState; lastAt: string; waitingForTeam: boolean }

export const whoWrote = (m: Message): "customer" | "ai" | "staff" => m.by ?? (m.dir === "out" ? "customer" : "staff");
const TEAM_ACTIVE_MS = 24 * 3600_000;
/** How long a hand-over may wait for a staff reply before the AI assistant takes the conversation back. */
export const HANDOFF_MS = 24 * 3600_000;

/**
 * Where a customer's support conversation stands:
 *  - "needs_team": the AI handed it over and no staff member has replied since, for less than 24 hours (after 24 hours without a reply the AI takes it back);
 *  - "team_active": a staff member replied in the last 24 hours, so the AI stays out of it (the team answers any follow-up);
 *  - "ai": the assistant may answer.
 */
export function threadState(support: Message[], now = Date.now()): ThreadState {
  let lastStaff = -1, lastFlag = -1;
  support.forEach((m, i) => {
    if (whoWrote(m) === "staff") lastStaff = i;
    if (m.needsHuman) lastFlag = i;
  });
  if (lastFlag > lastStaff && now - new Date(support[lastFlag].createdAt).getTime() < HANDOFF_MS) return "needs_team";
  if (lastStaff >= 0 && now - new Date(support[lastStaff].createdAt).getTime() < TEAM_ACTIVE_MS) return "team_active";
  return "ai";
}

/** A hand-over that waited 24 hours with no staff reply (so the AI may answer again). */
export function handoffExpired(support: Message[], now = Date.now()): boolean {
  let lastStaff = -1, lastFlag = -1;
  support.forEach((m, i) => { if (whoWrote(m) === "staff") lastStaff = i; if (m.needsHuman) lastFlag = i; });
  return lastFlag > lastStaff && now - new Date(support[lastFlag].createdAt).getTime() >= HANDOFF_MS;
}

/** A customer message nobody has answered yet (the AI is off, or it failed). */
const unanswered = (support: Message[]) => support.length > 0 && whoWrote(support[support.length - 1]) === "customer";

export async function listSupportThreads(): Promise<SupportThread[]> {
  const all = sb ? (ok(await sb.from("messages").select("*").eq("type", "support").order("created_at")) ?? []).map(rowToMsg) : (await read()).filter((m) => m.type === "support");
  const by = new Map<string, Message[]>();
  for (const m of all.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) by.set(m.userId, [...(by.get(m.userId) ?? []), m]);
  return [...by.entries()].map(([userId, messages]) => {
    const state = threadState(messages);
    return { userId, messages, state, lastAt: messages[messages.length - 1].createdAt, waitingForTeam: state === "needs_team" || unanswered(messages) };
  }).sort((a, b) => Number(b.waitingForTeam) - Number(a.waitingForTeam) || b.lastAt.localeCompare(a.lastAt));
}

export async function waitingThreadCount() {
  return (await listSupportThreads()).filter((t) => t.waitingForTeam).length;
}

/** Changes whenever a support message is added (count and newest time); the admin Messages pages poll it to update live. */
export async function supportStamp(threads?: SupportThread[]) {
  const all = threads ?? (await listSupportThreads());
  return `${all.reduce((n, t) => n + t.messages.length, 0)}:${all.reduce((m, t) => (t.lastAt > m ? t.lastAt : m), "")}`;
}
