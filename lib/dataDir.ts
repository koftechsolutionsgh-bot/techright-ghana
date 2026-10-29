import "server-only";
import { promises as fs } from "fs";
import path from "path";

/**
 * Where accounts, orders, messages and contact requests are saved.
 * In production set DATA_DIR to a folder OUTSIDE the deployed app (e.g. /home/<user>/trg-data),
 * because a redeploy replaces the app folder and would erase anything stored inside it.
 * products.json is part of the code and always read from ./data.
 */
export const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), "data");

/** Writes a file under DATA_DIR, creating the folder on first use (never at import/build time). */
export async function writeData(file: string, content: string, options?: { mode?: number }) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content, options);
}
