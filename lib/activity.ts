import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { headers } from "next/headers";
import { DATA_DIR, writeData } from "./dataDir";

/**
 * Where each customer uses TechRight: the mobile app, the website, or both. For the admin's Customers page.
 * Every signed-in request (lib/auth.ts getCurrentUser) notes whether it came from the app or a browser, at most once
 * per 15 minutes per customer and client, plus how the account was created. Kept in DATA_DIR, outside the deployed app,
 * so it needs no database change and survives every deploy.
 */
export type Client = "app" | "web";
export interface Activity { app?: string; web?: string; joinedVia?: Client }

const FILE = path.join(DATA_DIR, "user-activity.json");
const EVERY_MS = 15 * 60_000;

/** The Flutter app talks to the API with Dart's HTTP client, whose User-Agent starts "Dart/"; browsers never do. */
export const clientOf = (userAgent: string | null | undefined): Client => (/^Dart\//.test(userAgent ?? "") ? "app" : "web");

async function read(): Promise<Record<string, Activity>> {
  try {
    const v = JSON.parse(await fs.readFile(FILE, "utf8"));
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

// One change at a time, so two requests at once can't overwrite each other's update.
let queue: Promise<unknown> = Promise.resolve();
function update(change: (all: Record<string, Activity>) => boolean) {
  const run = queue.then(async () => {
    const all = await read();
    if (change(all)) await writeData(FILE, JSON.stringify(all));
  });
  queue = run.catch(() => {});
  return run;
}

export async function readActivity(): Promise<Record<string, Activity>> {
  await queue;
  return read();
}

const lastWrite = new Map<string, number>();

/** Notes that this customer is using the app or the website now. Never throws and never slows the request down. */
export async function touchActivity(userId: string) {
  try {
    const client = clientOf((await headers()).get("user-agent"));
    const key = `${userId}|${client}`, now = Date.now();
    if (now - (lastWrite.get(key) ?? 0) < EVERY_MS) return;
    lastWrite.set(key, now);
    void update((all) => { all[userId] = { ...all[userId], [client]: new Date(now).toISOString() }; return true; }).catch((e) => console.error("activity:", e));
  } catch {
    // Not inside a request (a script or build step): nothing to record.
  }
}

/** Records how a new account was created. `client` given: that one; otherwise worked out from the request. */
export async function markJoined(userId: string, client?: Client) {
  try {
    const via = client ?? clientOf((await headers()).get("user-agent"));
    const at = new Date().toISOString();
    await update((all) => { all[userId] = { ...all[userId], joinedVia: via, [via]: at }; return true; });
  } catch (e) {
    console.error("activity:", e);
  }
}
