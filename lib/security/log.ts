import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR } from "../dataDir";
import { addresses, clean, detect, HIGH_RISK, isHighRisk, systemOf, type Hit, type Kind } from "./detect";

/**
 * The record behind /suntech/security: attack attempts and AI bots, one file per day in DATA_DIR/security, deleted
 * after 30 days. Hits are counted in memory and added to the file every few seconds, so a flood of requests costs
 * almost nothing. Lines are only ever appended, so proxy.ts and the pages (separate copies of this module) can both write.
 */
const DIR = path.join(DATA_DIR, "security");
export const KEEP_DAYS = 30;
const FLUSH_MS = 5_000, MAX_PENDING = 500, MAX_DAY_BYTES = 3_000_000;
const DAY = 864e5;

interface Line { t: string; ip: string; via?: string[]; ua: string; k: Kind; w: string; p: string; n: number }
const pending = new Map<string, Line>();
let timer: ReturnType<typeof setTimeout> | null = null;
let cleanedOn = "";

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function flush() {
  timer = null;
  const lines = [...pending.values()];
  pending.clear();
  const today = dayOf(Date.now()), file = path.join(DIR, `${today}.jsonl`);
  try {
    await fs.mkdir(DIR, { recursive: true });
    if (cleanedOn !== today) {
      cleanedOn = today;
      const oldest = dayOf(Date.now() - (KEEP_DAYS - 1) * DAY);
      for (const f of await fs.readdir(DIR)) if (/^\d{4}-\d\d-\d\d\.jsonl$/.test(f) && f.slice(0, 10) < oldest) await fs.rm(path.join(DIR, f), { force: true });
    }
    if ((await fs.stat(file).then((s) => s.size, () => 0)) > MAX_DAY_BYTES) return; // a flood can't fill the disk
    await fs.appendFile(file, lines.map((l) => JSON.stringify(l) + "\n").join(""), { mode: 0o600 });
  } catch (e) {
    console.error("security log:", e);
  }
}

function add(headers: Headers, hit: Hit) {
  const { ip, via } = addresses(headers), ua = clean(headers.get("user-agent") ?? "", 300);
  const key = `${ip}|${hit.kind}|${hit.what}|${ua}`, seen = pending.get(key);
  if (seen) { seen.n++; seen.p = hit.path; seen.t = new Date().toISOString(); return; }
  if (pending.size >= MAX_PENDING) return;
  pending.set(key, { t: new Date().toISOString(), ip, ...(via.length ? { via } : {}), ua, k: hit.kind, w: hit.what, p: hit.path, n: 1 });
  if (!timer) { timer = setTimeout(() => void flush(), FLUSH_MS); timer.unref?.(); }
}

/** Called by proxy.ts for every request. Never throws and never makes the visitor wait. */
export function watch(headers: Headers, pathname: string, search: string) {
  try {
    const hit = detect(pathname, search, headers.get("user-agent") ?? "");
    if (hit) add(headers, hit);
  } catch (e) { console.error("security watch:", e); }
}

/** Notes a failed sign-in or wrong key. What was typed (email, password, key) is never recorded. */
export function noteFailure(headers: Headers, what: keyof typeof HIGH_RISK, where: string) {
  try { add(headers, { kind: "attack", what: HIGH_RISK[what], path: where }); } catch (e) { console.error("security note:", e); }
}

export interface Visitor {
  kind: Kind; ip: string; via: string[]; userAgents: string[]; system: string; program: string; device: string;
  what: { name: string; count: number }[]; paths: string[]; count: number; high: boolean; first: string; last: string;
}
export interface Report { visitors: Visitor[]; attacks: number; attackers: number; highRisk: number; aiVisits: number; aiBots: number; full: boolean }

/** Everything recorded in the last `days` x 24 hours, grouped by IP address, most recent first. */
export async function securityReport(days: number, now = Date.now()): Promise<Report> {
  const since = new Date(now - days * DAY).toISOString();
  const groups = new Map<string, Visitor & { counts: Map<string, number> }>();
  let full = false;
  for (let i = Math.min(days, KEEP_DAYS); i >= 0; i--) {
    const text = await fs.readFile(path.join(DIR, `${dayOf(now - i * DAY)}.jsonl`), "utf8").catch(() => "");
    if (text.length > MAX_DAY_BYTES * 0.98) full = true;
    for (const row of text.split("\n")) {
      let l: Line;
      try { l = JSON.parse(row); } catch { continue; } // blank or half-written line
      if (l.t < since) continue;
      const key = `${l.k}|${l.ip}`;
      let g = groups.get(key);
      if (!g) groups.set(key, g = { kind: l.k, ip: l.ip, via: [], userAgents: [], system: "", program: "", device: "", what: [], paths: [], count: 0, high: false, first: l.t, last: l.t, counts: new Map() });
      g.count += l.n;
      g.counts.set(l.w, (g.counts.get(l.w) ?? 0) + l.n);
      g.high ||= l.k === "attack" && isHighRisk(l.w);
      if (l.t < g.first) g.first = l.t;
      if (l.t >= g.last) { g.last = l.t; Object.assign(g, systemOf(l.ua)); }
      for (const v of l.via ?? []) if (!g.via.includes(v) && g.via.length < 5) g.via.push(v);
      if (!g.userAgents.includes(l.ua) && g.userAgents.length < 5) g.userAgents.push(l.ua);
      g.paths = [l.p, ...g.paths.filter((p) => p !== l.p)].slice(0, 8);
    }
  }
  const visitors = [...groups.values()].map(({ counts, ...g }): Visitor => ({ ...g, what: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count) }))
    .sort((a, b) => b.last.localeCompare(a.last));
  const attackers = visitors.filter((v) => v.kind === "attack"), ai = visitors.filter((v) => v.kind === "ai");
  const sum = (list: Visitor[]) => list.reduce((s, v) => s + v.count, 0);
  return { visitors, attacks: sum(attackers), attackers: attackers.length, highRisk: attackers.filter((v) => v.high).length, aiVisits: sum(ai), aiBots: new Set(ai.flatMap((v) => v.what.map((w) => w.name))).size, full };
}
