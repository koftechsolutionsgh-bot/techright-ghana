import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import type { Product } from "./types";
import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";
import { setFlag } from "./settings";
import { ensureCatalogueSeed } from "./catalogueSeed";

/**
 * Stock and price storage for products kept in Supabase or in the local files (not WooCommerce, which manages its own stock).
 * Stock is taken when an order is placed, put back when it is cancelled or expires, and every change leaves a row in the
 * stock ledger. Local dev without Supabase edits a copy of the catalogue in DATA_DIR/products-live.json.
 */
export type CatalogueSource = "wc" | "sb" | "json";

const CODE_FILE = path.join(process.cwd(), "data", "products.json");
const LIVE_FILE = path.join(DATA_DIR, "products-live.json");
const MOVES_FILE = path.join(DATA_DIR, "stock-movements.json");

export interface StockMove { id: string; createdAt: string; productId: string; delta: number; qtyAfter: number; reason: string; ref?: string; actor?: string }

/** Changes whenever the local catalogue files change; lets readers reuse a parsed copy instead of re-reading the files on every request. */
export async function catalogueStamp(): Promise<string> {
  await ensureCatalogueSeed();
  const m = async (f: string) => (await fs.stat(f).then((s) => s.mtimeMs, () => 0));
  return `${await m(LIVE_FILE)}:${await m(CODE_FILE)}`;
}

export async function readLocalProducts(): Promise<Product[]> {
  await ensureCatalogueSeed();
  for (const f of [LIVE_FILE, CODE_FILE]) {
    try { return JSON.parse(await fs.readFile(f, "utf8")) as Product[]; } catch {}
  }
  return [];
}
const writeLocalProducts = (p: Product[]) => writeData(LIVE_FILE, JSON.stringify(p, null, 2));

async function logMove(m: Omit<StockMove, "id" | "createdAt">) {
  const move: StockMove = { id: `sm_${randomBytes(6).toString("hex")}`, createdAt: new Date().toISOString(), ...m };
  if (sb) {
    ok(await sb.from("stock_movements").insert({ id: move.id, created_at: move.createdAt, product_id: m.productId, delta: m.delta, qty_after: m.qtyAfter, reason: m.reason, ref: m.ref ?? null, actor: m.actor ?? null }).select("id"));
    return;
  }
  let all: StockMove[] = [];
  try { all = JSON.parse(await fs.readFile(MOVES_FILE, "utf8")); } catch {}
  all.push(move);
  await writeData(MOVES_FILE, JSON.stringify(all, null, 2));
}

export async function listMoves(productId?: string, limit = 100): Promise<StockMove[]> {
  if (sb) {
    let q = sb.from("stock_movements").select("*").order("created_at", { ascending: false }).limit(limit);
    if (productId) q = q.eq("product_id", productId);
    return (ok(await q) ?? []).map((r) => ({ id: r.id, createdAt: r.created_at, productId: r.product_id, delta: r.delta, qtyAfter: r.qty_after, reason: r.reason, ref: r.ref ?? undefined, actor: r.actor ?? undefined }));
  }
  let all: StockMove[] = [];
  try { all = JSON.parse(await fs.readFile(MOVES_FILE, "utf8")); } catch {}
  return all.filter((m) => !productId || m.productId === productId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export class OutOfStockError extends Error {
  constructor(public productName: string) { super(`out_of_stock:${productName}`); }
}

interface Line { id: string; name: string; qty: number }

/** Takes stock for an order, all or nothing. Throws OutOfStockError naming the first product that is short. */
export async function reserveStock(lines: Line[], source: CatalogueSource, ref: string) {
  if (source === "wc") return; // WooCommerce reduces its own stock when the order is pushed
  const taken: Line[] = [];
  try {
    for (const l of lines) {
      if (sb && source === "sb") {
        const okTaken = ok(await sb.rpc("reserve_stock", { p_id: l.id, p_qty: l.qty }));
        if (!okTaken) throw new OutOfStockError(l.name);
        taken.push(l);
        const left = ok(await sb.from("products").select("stock_left").eq("id", l.id).maybeSingle())?.stock_left ?? 0;
        await logMove({ productId: l.id, delta: -l.qty, qtyAfter: left, reason: "order", ref });
      } else {
        const all = await readLocalProducts();
        const p = all.find((x) => x.id === l.id);
        if (!p || p.left < l.qty) throw new OutOfStockError(l.name);
        p.left -= l.qty;
        await writeLocalProducts(all);
        taken.push(l);
        await logMove({ productId: l.id, delta: -l.qty, qtyAfter: p.left, reason: "order", ref });
      }
    }
  } catch (e) {
    await releaseStock(taken, source, ref, "order_failed");
    throw e;
  }
}

/** Puts stock back, e.g. for a cancelled or expired order. */
export async function releaseStock(lines: Line[], source: CatalogueSource, ref: string, reason: string, actor?: string) {
  if (source === "wc") return;
  for (const l of lines) {
    if (sb && source === "sb") {
      ok(await sb.rpc("release_stock", { p_id: l.id, p_qty: l.qty }));
      const left = ok(await sb.from("products").select("stock_left").eq("id", l.id).maybeSingle())?.stock_left ?? 0;
      await logMove({ productId: l.id, delta: l.qty, qtyAfter: left, reason, ref, actor });
    } else {
      const all = await readLocalProducts();
      const p = all.find((x) => x.id === l.id);
      if (!p) continue;
      p.left += l.qty;
      await writeLocalProducts(all);
      await logMove({ productId: l.id, delta: l.qty, qtyAfter: p.left, reason, ref, actor });
    }
  }
}

export interface ProductEdit { price?: number; oldPrice?: number; lowStockThreshold?: number; stockSet?: number; stockReason?: string; category?: string }

/** Applies a staff edit and returns the before/after values for the audit log. */
export async function editProduct(id: string, source: CatalogueSource, e: ProductEdit, actor: string) {
  if (source === "wc") throw new Error("managed_in_woocommerce");
  const read = async (): Promise<Product | null> => {
    if (sb && source === "sb") {
      const r = ok(await sb.from("products").select("*").eq("id", id).maybeSingle());
      return r ? ({ id: r.id, name: r.name, category: r.category, price: Number(r.price), oldPrice: Number(r.old_price), left: r.stock_left, lowStockThreshold: r.low_stock_threshold } as Product) : null;
    }
    return (await readLocalProducts()).find((p) => p.id === id) ?? null;
  };
  const before = await read();
  if (!before) return null;
  const after = { price: e.price ?? before.price, oldPrice: e.oldPrice ?? before.oldPrice, lowStockThreshold: e.lowStockThreshold ?? before.lowStockThreshold ?? 5, left: e.stockSet ?? before.left, category: e.category ?? before.category };
  if (sb && source === "sb") {
    ok(await sb.from("products").update({ price: after.price, old_price: after.oldPrice, low_stock_threshold: after.lowStockThreshold, stock_left: after.left, category: after.category }).eq("id", id).select("id"));
  } else {
    const all = await readLocalProducts();
    const p = all.find((x) => x.id === id)!;
    p.price = after.price; p.oldPrice = after.oldPrice; p.lowStockThreshold = after.lowStockThreshold; p.left = after.left; p.category = after.category;
    await writeLocalProducts(all);
  }
  if (after.left !== before.left) await logMove({ productId: id, delta: after.left - before.left, qtyAfter: after.left, reason: e.stockReason ?? "recount", actor });
  return {
    before: { price: before.price, oldPrice: before.oldPrice, lowStockThreshold: before.lowStockThreshold ?? 5, stock: before.left, category: before.category },
    after: { price: after.price, oldPrice: after.oldPrice, lowStockThreshold: after.lowStockThreshold, stock: after.left, category: after.category },
  };
}

/** Replaces a product's description and specification table (shown under "Specifications" on the product page). */
export async function setProductDetails(id: string, source: CatalogueSource, d: { description: string; specs: Record<string, string> }) {
  if (source === "wc") throw new Error("managed_in_woocommerce");
  if (sb && source === "sb") {
    const r = ok(await sb.from("products").select("description, specs").eq("id", id).maybeSingle());
    if (!r) return null;
    ok(await sb.from("products").update({ description: d.description, specs: d.specs }).eq("id", id).select("id"));
    return { before: { description: r.description ?? "", specs: (r.specs ?? {}) as Record<string, string> }, after: d };
  }
  const all = await readLocalProducts();
  const p = all.find((x) => x.id === id);
  if (!p) return null;
  const before = { description: p.description ?? "", specs: p.specs ?? {} };
  p.description = d.description; p.specs = d.specs;
  await writeLocalProducts(all);
  return { before, after: d };
}

/** Replaces a product's list of pictures (first one is the main picture). */
export async function setProductImages(id: string, source: CatalogueSource, images: string[]) {
  if (source === "wc") throw new Error("managed_in_woocommerce");
  if (sb && source === "sb") {
    const r = ok(await sb.from("products").update({ images }).eq("id", id).select("id"));
    return !!r?.length;
  }
  const all = await readLocalProducts();
  const p = all.find((x) => x.id === id);
  if (!p) return false;
  p.images = images;
  await writeLocalProducts(all);
  return true;
}

/** Removes products from the shop. Orders already placed keep their own copy of the name and price. */
export async function deleteProducts(ids: string[], source: CatalogueSource) {
  if (source === "wc") throw new Error("managed_in_woocommerce");
  if (ids.length === 0) return 0;
  if (sb && source === "sb") {
    const r = ok(await sb.from("products").delete().in("id", ids).select("id"));
    await setFlag("catalogue_managed");
    return r?.length ?? 0;
  }
  const all = await readLocalProducts();
  const keep = all.filter((p) => !ids.includes(p.id));
  await writeLocalProducts(keep);
  return all.length - keep.length;
}
