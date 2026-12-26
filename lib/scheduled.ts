import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { DATA_DIR } from "./dataDir";
import { AUDIENCES, audienceIds, prepareGroupMessage, sendGroupMessage, type Audience } from "./groupMessage";
import { sendSupport } from "./inbox";
import { findUserById } from "./auth";
import { audit } from "./admin/audit";

/**
 * Messages staff write now and send later: a group message (app users, website users or everyone) or a message to one
 * customer. Kept in DATA_DIR, outside the deployed app, so they survive deploys. deliverDue() sends whatever is due;
 * a Hostinger cron job calls it every minute through /api/admin/cron/scheduled, and the admin pages call it when opened.
 * A group is worked out when the message goes out, so customers who start using the app before then get it too.
 */
export type Target = { kind: "group"; audience: Audience; skipOptedOut: boolean } | { kind: "customer"; userId: string };
export type ScheduledStatus = "scheduled" | "sending" | "sent" | "cancelled" | "failed";
export interface Scheduled {
  id: string;
  target: Target;
  /** Group messages have a title; a message to one customer is a plain chat message. */
  title?: string;
  body: string;
  sendAt: string;
  createdAt: string;
  createdBy: { id: string; name: string };
  status: ScheduledStatus;
  sentAt?: string;
  sent?: number;
  error?: string;
  cancelledBy?: string;
}

const FILE = path.join(DATA_DIR, "scheduled-messages.json");
/** How far ahead a message may be scheduled. */
export const MAX_AHEAD_DAYS = 60;
/** A message stuck in "sending" this long (the server restarted mid-send) is marked failed rather than sent twice. */
const STUCK_MS = 15 * 60_000;
/** A message this late (the site or the cron job was down) isn't sent: an old offer or greeting would confuse customers. */
const TOO_LATE_MS = 24 * 3600_000;

/** Throws when the file is there but can't be read, so a bad read is never taken for "no messages" and saved over them. */
async function read(): Promise<Scheduled[]> {
  let text: string;
  try { text = await fs.readFile(FILE, "utf8"); }
  catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return []; throw e; }
  const v = JSON.parse(text);
  if (!Array.isArray(v)) throw new Error("scheduled-messages.json is damaged");
  return v;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Hostinger runs several copies of the app at once, all using this file. Only the copy that manages to create the lock
 * file may change it, so two copies can't send the same message or lose each other's changes. A change takes
 * milliseconds: a lock older than 30 seconds was left by a copy that was stopped, and is removed.
 */
const LOCK = `${FILE}.lock`, LOCK_STALE_MS = 30_000, LOCK_WAIT_MS = 40_000;
async function locked<T>(fn: () => Promise<T>): Promise<T> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  for (const start = Date.now(); ; await pause(20 + Math.random() * 40)) {
    try { await (await fs.open(LOCK, "wx")).close(); break; }
    catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (code !== "EEXIST" && code !== "EPERM") throw e; // EPERM: Windows, while the lock is being removed
      if (Date.now() - start > LOCK_WAIT_MS) throw new Error("scheduled messages are locked");
      const made = await fs.stat(LOCK).then((s) => s.mtimeMs, () => null);
      if (made !== null && Date.now() - made > LOCK_STALE_MS) await fs.rm(LOCK, { force: true });
    }
  }
  try { return await fn(); } finally { await fs.rm(LOCK, { force: true }); }
}

/** Replaces the file in one step, so a reader never sees half of it. */
async function save(all: Scheduled[]) {
  const tmp = `${FILE}.${randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(all, null, 2));
  for (let i = 0; ; i++) {
    try { return await fs.rename(tmp, FILE); }
    catch (e) { // Windows refuses while another copy is reading
      if (i === 20) { await fs.rm(tmp, { force: true }); throw e; }
      await pause(25);
    }
  }
}

// One change at a time, in this copy of the app (the queue) and across all of them (the lock).
let queue: Promise<unknown> = Promise.resolve();
function change<T>(fn: (all: Scheduled[]) => T | Promise<T>): Promise<T> {
  const run = queue.then(() => locked(async () => {
    const all = await read();
    const out = await fn(all);
    await save(all);
    return out;
  }));
  queue = run.catch(() => {});
  return run;
}

/** Upcoming first (soonest first), then the rest newest first. */
export async function listScheduled(filter?: (s: Scheduled) => boolean): Promise<Scheduled[]> {
  await queue;
  const all = (await read().catch((e) => { console.error("scheduled messages:", e); return [] as Scheduled[]; })).filter(filter ?? (() => true));
  const upcoming = all.filter((s) => s.status === "scheduled").sort((a, b) => a.sendAt.localeCompare(b.sendAt));
  const done = all.filter((s) => s.status !== "scheduled").sort((a, b) => (b.sentAt ?? b.sendAt).localeCompare(a.sentAt ?? a.sendAt));
  return [...upcoming, ...done];
}

/**
 * Reads the "Send later" date and time from the admin forms: a datetime-local value in Ghana time, which is GMT all year.
 * Returns the moment, or what is wrong with it.
 */
export function parseSendAt(value: string, now = Date.now()): { at: Date } | { error: string } {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return { error: "Choose the date and time to send it." };
  const at = new Date(`${value}:00Z`);
  if (Number.isNaN(at.getTime())) return { error: "That date and time isn't valid." };
  if (at.getTime() < now + 60_000) return { error: "Choose a time at least a minute from now, or send it now." };
  if (at.getTime() > now + MAX_AHEAD_DAYS * 86400_000) return { error: `Choose a time within the next ${MAX_AHEAD_DAYS} days.` };
  return { at };
}

/** The forms' "Send later" bounds: from two minutes from now, starting at the next full hour after the next one. */
export function sendWhenBounds(now = Date.now()) {
  const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 16);
  const hour = 3600_000;
  return { min: fmt(now + 2 * 60_000), start: fmt(Math.floor(now / hour) * hour + 2 * hour) };
}

export async function schedule(input: { target: Target; title?: string; body: string; sendAt: Date; by: { id: string; name: string } }): Promise<Scheduled> {
  const item: Scheduled = {
    id: `sch_${randomBytes(6).toString("hex")}`, target: input.target, ...(input.title ? { title: input.title } : {}), body: input.body,
    sendAt: input.sendAt.toISOString(), createdAt: new Date().toISOString(), createdBy: input.by, status: "scheduled",
  };
  await change((all) => { all.push(item); });
  return item;
}

/** Cancels a message that hasn't gone out yet. False when it was already sent (or is going out right now). */
export async function cancelScheduled(id: string, by: string): Promise<Scheduled | null> {
  return change((all) => {
    const s = all.find((x) => x.id === id);
    if (!s || s.status !== "scheduled") return null;
    s.status = "cancelled";
    s.cancelledBy = by;
    return s;
  });
}

/** Who a scheduled message goes to, in words for the admin. */
export async function targetLabel(t: Target) {
  if (t.kind === "group") return `${AUDIENCES[t.audience].label}${t.skipOptedOut ? " (not those who turned off offers)" : ""}`;
  return (await findUserById(t.userId))?.name ?? "A deleted customer";
}

async function send(s: Scheduled): Promise<number> {
  if (s.target.kind === "customer") {
    if (!(await findUserById(s.target.userId))) throw new Error("The customer's account no longer exists.");
    await sendSupport(s.target.userId, s.body, "in", { by: "staff" });
    await audit({ actorId: s.createdBy.id, actorName: `${s.createdBy.name}, scheduled`, action: "support.reply", targetType: "customer", targetId: s.target.userId, reason: s.body.slice(0, 200) });
    return 1;
  }
  const prepared = prepareGroupMessage({ title: s.title ?? "", body: s.body });
  if ("error" in prepared) throw new Error(prepared.error);
  const ids = await audienceIds(s.target.audience, s.target.skipOptedOut);
  const sent = ids.length ? await sendGroupMessage(ids, prepared.vars) : 0;
  await audit({
    actorId: s.createdBy.id, actorName: `${s.createdBy.name}, scheduled`, action: "group.message", targetType: "customers", targetId: s.target.audience,
    reason: `${AUDIENCES[s.target.audience].label}${s.target.skipOptedOut ? " (offers on)" : ""}, ${sent} customers: ${prepared.vars.title}: ${prepared.vars.body}`.slice(0, 500),
  });
  return sent;
}

const isDue = (s: Scheduled, now: number) => s.status === "scheduled" && new Date(s.sendAt).getTime() <= now;
const isStuck = (s: Scheduled, now: number) => s.status === "sending" && now - new Date(s.sentAt ?? s.sendAt).getTime() > STUCK_MS;

let running: Promise<number> | null = null;

/** Sends every message whose time has come. Safe to call often and from several places at once. Returns how many went out. */
export function deliverDue(now = Date.now()): Promise<number> {
  running ??= (async () => {
    try {
      // Nearly every check finds nothing to do: it then only reads.
      if (!(await read()).some((s) => isDue(s, now) || isStuck(s, now))) return 0;
      // Claim the due ones first (status "sending"), so a second call or a restart never sends them twice.
      const due = await change((all) => {
        for (const s of all) {
          if (isStuck(s, now)) {
            s.status = "failed";
            s.error = "The server restarted while sending. Some customers may have got it; check before sending again.";
          }
          if (isDue(s, now) && now - new Date(s.sendAt).getTime() > TOO_LATE_MS) {
            s.status = "failed";
            s.error = "Not sent: it was more than a day late. Send it again if you still want it to go out.";
          }
        }
        const ready = all.filter((s) => isDue(s, now));
        for (const s of ready) { s.status = "sending"; s.sentAt = new Date(now).toISOString(); }
        return ready.map((s) => ({ ...s }));
      });
      for (const s of due) {
        let result: Partial<Scheduled>;
        try {
          result = { status: "sent", sent: await send(s), sentAt: new Date().toISOString() };
        } catch (e) {
          result = { status: "failed", error: e instanceof Error ? e.message : String(e) };
          console.error(`scheduled message ${s.id}:`, e);
        }
        await change((all) => { const x = all.find((y) => y.id === s.id); if (x) Object.assign(x, result); });
      }
      return due.length;
    } finally {
      running = null;
    }
  })();
  return running;
}
