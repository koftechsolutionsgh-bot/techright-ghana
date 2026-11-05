import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR, writeData } from "./dataDir";

/**
 * "Is typing…" for Support conversations, keyed by the customer's user id. Each side pings while it types and says when it
 * stops; if that last word never arrives (a closed tab) the flag lapses a few seconds after the last ping. Kept in a small file rather than in memory because the host runs
 * several app processes and they all need to see the same flags. Losing an update to a race only costs a ping.
 */
export type Typist = "customer" | "staff" | "ai";
type Entry = Partial<Record<Typist, number>>;

const FILE = path.join(DATA_DIR, "typing.json");
const TTL = 4000;

async function read(): Promise<Record<string, Entry>> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return {}; }
}
async function write(all: Record<string, Entry>) {
  const now = Date.now();
  // Drop lapsed flags so the file stays a handful of lines.
  for (const [id, e] of Object.entries(all)) {
    for (const k of Object.keys(e) as Typist[]) if (now - (e[k] ?? 0) > TTL) delete e[k];
    if (!Object.keys(e).length) delete all[id];
  }
  await writeData(FILE, JSON.stringify(all));
}

export async function setTyping(userId: string, who: Typist) {
  const all = await read();
  all[userId] = { ...all[userId], [who]: Date.now() };
  await write(all);
}

/** Called when that side stops typing or sends, so the dots vanish at once. */
export async function clearTyping(userId: string, who: Typist) {
  const all = await read();
  if (!all[userId]?.[who]) return;
  delete all[userId][who];
  await write(all);
}

export async function getTyping(userId: string): Promise<Record<Typist, boolean>> {
  const e = (await read())[userId] ?? {};
  const live = (who: Typist) => Date.now() - (e[who] ?? 0) < TTL;
  return { customer: live("customer"), staff: live("staff"), ai: live("ai") };
}
