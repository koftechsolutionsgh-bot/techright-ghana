import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR, writeData } from "./dataDir";

/**
 * Customers who turned off "Product offers" (product recommendations sent from the admin). Order updates and
 * support replies always arrive. Kept as a list of user ids in DATA_DIR, outside the deployed app, so it needs
 * no database change and survives every deploy. Anyone not on the list gets offers.
 */
const FILE = path.join(DATA_DIR, "offers-optout.json");

async function read(): Promise<string[]> {
  try {
    const v = JSON.parse(await fs.readFile(FILE, "utf8"));
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function optedOut(): Promise<Set<string>> {
  return new Set(await read());
}

export async function wantsOffers(userId: string): Promise<boolean> {
  return !(await read()).includes(userId);
}

export async function setOffers(userId: string, on: boolean) {
  const list = await read();
  const next = on ? list.filter((id) => id !== userId) : list.includes(userId) ? list : [...list, userId];
  if (next.length !== list.length) await writeData(FILE, JSON.stringify(next));
}
