import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { DATA_DIR } from "./dataDir";

/**
 * Product pictures uploaded in the admin. They live in DATA_DIR/uploads/products, outside the deployed app, so a
 * redeploy never erases them, and are served by /api/uploads/products/<file>.
 */
const DIR = path.join(DATA_DIR, "uploads", "products");
export const UPLOAD_URL = "/api/uploads/products/";
export const MAX_BYTES = 3 * 1024 * 1024;
export const MAX_PER_UPLOAD = 3;
export const MAX_PER_PRODUCT = 8;
export const FILE_RE = /^[a-z0-9_-]+\.(jpg|png|webp)$/;
export const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Works out the real type from the file's first bytes (the browser-supplied type and name can't be trusted). */
export function sniff(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

export async function saveProductImage(productId: string, bytes: Buffer): Promise<string> {
  const ext = sniff(bytes);
  if (!ext) throw new Error("not_an_image");
  const name = `${productId.toLowerCase().replace(/[^a-z0-9]/g, "")}-${randomBytes(6).toString("hex")}.${ext}`;
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, name), bytes, { mode: 0o644 });
  return UPLOAD_URL + name;
}

export async function readUpload(name: string): Promise<Buffer | null> {
  if (!FILE_RE.test(name)) return null;
  try { return await fs.readFile(path.join(DIR, name)); } catch { return null; }
}

/** Deletes the file behind an uploaded picture URL. Pictures that ship with the site are never touched. */
export async function deleteUpload(url: string) {
  if (!url.startsWith(UPLOAD_URL)) return;
  const name = url.slice(UPLOAD_URL.length);
  if (!FILE_RE.test(name)) return;
  try { await fs.unlink(path.join(DIR, name)); } catch {}
}
