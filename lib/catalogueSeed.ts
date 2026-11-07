import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR, writeData } from "./dataDir";

/**
 * Loads the catalogue and category list that ship with the code (data/products.json, data/categories.seed.json) into
 * DATA_DIR once per `version` in data/catalogue-version.json. Without this, a site that already has products-live.json /
 * categories.json in its DATA_DIR would keep showing the old catalogue after a deploy. The files it replaces are kept
 * next to them as *.before-<version>-<time>.bak. Bump the version only when you want to replace the live catalogue again.
 */
const SHIPPED = path.join(process.cwd(), "data");

/** The date the shipped catalogue was imported, from its version name ("2026-10-18-stock-list" -> "2026-10-18"), or null. */
export async function catalogueImportDate(): Promise<string | null> {
  try {
    const v = String(JSON.parse(await fs.readFile(path.join(SHIPPED, "catalogue-version.json"), "utf8")).version);
    return /^\d{4}-\d{2}-\d{2}/.exec(v)?.[0] ?? null;
  } catch { return null; }
}
let pending: Promise<void> | null = null;
export const ensureCatalogueSeed = () => (pending ??= run().catch((e) => { pending = null; console.error("Catalogue seed failed:", e); }));

async function run() {
  let version: string;
  try { version = String(JSON.parse(await fs.readFile(path.join(SHIPPED, "catalogue-version.json"), "utf8")).version); } catch { return; }
  const stamp = path.join(DATA_DIR, "catalogue-version.txt");
  try { if ((await fs.readFile(stamp, "utf8")).trim() === version) return; } catch {}
  const when = new Date().toISOString().replace(/[:.]/g, "-");
  for (const [seed, live] of [["products.json", "products-live.json"], ["categories.seed.json", "categories.json"]]) {
    let text: string;
    try { text = await fs.readFile(path.join(SHIPPED, seed), "utf8"); } catch { continue; }
    const liveFile = path.join(DATA_DIR, live);
    try { await writeData(`${liveFile}.before-${version}-${when}.bak`, await fs.readFile(liveFile, "utf8")); } catch {}
    await writeData(liveFile, text);
  }
  await writeData(stamp, version);
}
