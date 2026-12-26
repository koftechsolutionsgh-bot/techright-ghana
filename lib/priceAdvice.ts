import "server-only";
import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { askJson } from "./ai/provider";
import { listCategories } from "./categoryStore";
import { DATA_DIR, writeData } from "./dataDir";
import { getCatalogue, listOrders, type Order } from "./db";
import { setPrices } from "./inventory";
import { MAX_RISE, MIN_RISE, canRaise, raisedPrice } from "./priceMath";
import type { Product } from "./types";

/**
 * The AI prices page: the AI reads each category's stock and sales and says which should go up; staff decide, and only
 * then do prices change. The AI gets category totals and the note staff type, never customers or orders.
 */
const FILE = path.join(DATA_DIR, "price-advice.json");
const DAY = 86_400_000;
/** The most the AI may suggest in one go. Staff can type up to MAX_RISE. */
const MAX_ADVICE = 15;

export interface AdviceItem { up: boolean; percent: number; reason: string }
export interface Advice { at: string; by: string; note: string; summary: string; items: Record<string, AdviceItem> }
export interface PriceChange { id: string; name: string; from: number; to: number; oldFrom: number }
/** The last price rise, kept so it can be undone. */
export interface PriceRun { at: string; by: string; label: string; slugs: string[]; changes: PriceChange[] }
interface Stored { advice?: Advice; last?: PriceRun; raised?: Record<string, { at: string; percent: number }> }

export interface CategoryPrices {
  slug: string; label: string; stock: number; soldOut: number; sold: number; soldBefore: number;
  /** Changes whenever a price in the category does, so a rise is never worked out from prices nobody has seen. */
  stamp: string;
  raised?: { at: string; percent: number };
  products: { id: string; name: string; price: number }[];
}

async function read(): Promise<Stored> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")) as Stored; } catch { return {}; }
}
/** Merges into what is saved now, not what was read before a slow AI call. */
const save = async (s: Stored) => writeData(FILE, JSON.stringify({ ...(await read()), ...s }, null, 2));

/** Each category that has prices to raise, with its stock and what it sold in the last 30 days and the 30 before. */
export function categoryPrices(products: Product[], orders: Order[], cats: { slug: string; label: string }[], raised: Stored["raised"] = {}, now = Date.now()): CategoryPrices[] {
  const sold = new Map<string, [number, number]>();
  for (const o of orders) {
    const days = (now - new Date(o.createdAt).getTime()) / DAY;
    if (o.status === "cancelled" || o.testPayment || !(days < 60)) continue;
    for (const l of o.lines) { const s = sold.get(l.id) ?? [0, 0]; s[days < 30 ? 0 : 1] += l.qty; sold.set(l.id, s); }
  }
  const known = new Set(cats.map((c) => c.slug));
  const strays = [...new Set(products.map((p) => p.category))].filter((s) => !known.has(s)).map((slug) => ({ slug, label: slug }));
  return [...cats, ...strays].flatMap(({ slug, label }) => {
    const list = products.filter((p) => p.category === slug && canRaise(p));
    if (!list.length) return [];
    const sum = (f: (p: Product) => number) => list.reduce((n, p) => n + f(p), 0);
    return [{
      slug, label, stock: sum((p) => Math.max(0, p.left)), soldOut: sum((p) => Number(p.left <= 0)),
      sold: sum((p) => sold.get(p.id)?.[0] ?? 0), soldBefore: sum((p) => sold.get(p.id)?.[1] ?? 0),
      stamp: createHash("sha256").update(list.map((p) => `${p.id}:${p.price}`).sort().join("|")).digest("base64url").slice(0, 16),
      ...(Object.hasOwn(raised, slug) ? { raised: raised[slug] } : {}),
      products: list.map((p) => ({ id: p.id, name: p.name, price: p.price })),
    }];
  });
}

async function load() {
  const [{ products, source }, orders, cats, stored] = await Promise.all([getCatalogue(), listOrders(), listCategories(), read()]);
  return { products, source, stored, categories: categoryPrices(products, orders, cats, stored.raised) };
}

export async function pricePage() {
  const { source, stored, categories } = await load();
  return { source, categories, advice: stored.advice ?? null, last: stored.last ?? null };
}

const SYSTEM = `You help TechRight Ghana, a computer and electronics shop in Accra, decide which product categories should go up in price. Prices are in Ghana cedis.
You get each category's numbers: products with a price, average price, units in stock, products sold out, units sold in the last 30 days, units sold in the 30 days before, and when prices last went up. Staff may add a note about costs, the dollar rate or suppliers.
Rules:
- Return every category once, using its exact slug.
- up=true only with a reason in the numbers or the note: strong or growing sales, stock running low against sales, or a cost rise the note describes.
- up=false, percent 0, when sales are weak or falling, stock is high, or prices went up in the last 30 days, unless the note gives a clear cost reason.
- Little or no sales is not a reason to raise prices. If nothing justifies a rise, say so and raise nothing.
- percent is a whole number from 1 to ${MAX_ADVICE}. Prefer small rises.
- reason: one short, plain English sentence naming the number or the part of the note it rests on. Never invent market prices, exchange rates or competitors.
- summary: one or two short sentences for the whole shop.`;

const SCHEMA = {
  type: "OBJECT", required: ["summary", "categories"], properties: {
    summary: { type: "STRING" },
    categories: { type: "ARRAY", items: { type: "OBJECT", required: ["slug", "up", "percent", "reason"], properties: { slug: { type: "STRING" }, up: { type: "BOOLEAN" }, percent: { type: "INTEGER" }, reason: { type: "STRING" } } } },
  },
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Keeps only what makes sense from the AI's answer: known categories, whole percentages within the limit. */
export function cleanAdvice(raw: unknown, slugs: Set<string>): Pick<Advice, "summary" | "items"> {
  const r = (raw ?? {}) as { summary?: unknown; categories?: unknown };
  const items: Advice["items"] = {};
  for (const c of Array.isArray(r.categories) ? r.categories as Record<string, unknown>[] : []) {
    const slug = c?.slug, n = Math.round(Number(c?.percent));
    if (typeof slug !== "string" || !slugs.has(slug)) continue;
    const up = c.up === true && n >= MIN_RISE;
    items[slug] = { up, percent: up ? Math.min(MAX_ADVICE, n) : 0, reason: text(c.reason, 240) };
  }
  return { summary: text(r.summary, 400), items };
}

/** Asks the AI about every category and keeps its answer for all staff to see. */
export async function askForAdvice(by: string, note: string): Promise<Advice> {
  const { categories } = await load();
  const rows = categories.map((c) => ({
    slug: c.slug, name: c.label, products: c.products.length, average_price: Math.round(c.products.reduce((n, p) => n + p.price, 0) / c.products.length),
    in_stock: c.stock, products_sold_out: c.soldOut, sold_last_30_days: c.sold, sold_30_days_before: c.soldBefore,
    last_price_rise: c.raised ? `${c.raised.percent}% on ${c.raised.at.slice(0, 10)}` : "none recorded",
  }));
  const raw = await askJson(SYSTEM, JSON.stringify({ today: new Date().toISOString().slice(0, 10), staff_note: note || "none", categories: rows }), SCHEMA);
  const clean = cleanAdvice(raw, new Set(categories.map((c) => c.slug)));
  if (!Object.keys(clean.items).length) throw new Error("The AI's answer named no category");
  const advice: Advice = { at: new Date().toISOString(), by, note, ...clean };
  await save({ advice });
  return advice;
}

// One price change at a time, so two quick clicks can't both start from the same prices.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

export interface RisePick { slug: string; percent: number; stamp: string }
export type RiseResult = { error: string } | { run: PriceRun; missed: number };

/** Raises every price in the picked categories, unless one of them has changed since staff looked at it. */
export const raisePrices = (picks: RisePick[], by: string) => inTurn(async (): Promise<RiseResult> => {
  if (!picks.length) return { error: "Tick at least one category." };
  const { products, source, stored, categories } = await load();
  if (source === "wc") return { error: "Products are managed in WooCommerce. Change prices there." };
  const byId = new Map(products.map((p) => [p.id, p])), changes: PriceChange[] = [], labels: string[] = [], raised = { ...stored.raised }, at = new Date().toISOString();
  for (const pick of new Map(picks.map((p) => [p.slug, p])).values()) {
    const c = categories.find((x) => x.slug === pick.slug);
    if (!c) return { error: "One of the categories no longer has prices to raise. Reload the page and pick again." };
    if (!(pick.percent >= MIN_RISE && pick.percent <= MAX_RISE)) return { error: `${c.label}: enter a rise from ${MIN_RISE}% to ${MAX_RISE}%.` };
    if (pick.stamp !== c.stamp) return { error: `Prices in ${c.label} have changed since you opened this page. Nothing was raised. Check the new prices, then try again.` };
    for (const p of c.products) changes.push({ id: p.id, name: p.name, from: p.price, to: raisedPrice(p.price, pick.percent), oldFrom: byId.get(p.id)!.oldPrice });
    labels.push(`${c.label} +${pick.percent}%`);
    raised[c.slug] = { at, percent: pick.percent };
  }
  // A crossed-out old price stays unless the new price has passed it.
  const saved = await setPrices(source, changes.map((c) => ({ id: c.id, from: c.from, price: c.to, oldPrice: Math.max(c.oldFrom || 0, c.to) })));
  const run: PriceRun = { at, by, label: labels.join(", "), slugs: picks.map((p) => p.slug), changes: changes.filter((c) => saved.has(c.id)) };
  if (run.changes.length) await save({ last: run, raised });
  return { run, missed: changes.length - run.changes.length };
});

/** Puts the last rise's prices back. A product whose price was edited since then keeps the newer price. */
export const undoLastRise = (at: string) => inTurn(async (): Promise<RiseResult> => {
  const [{ source }, { last, raised = {} }] = await Promise.all([getCatalogue(), read()]);
  if (!last || last.at !== at) return { error: "That price rise was already undone, or a newer one was made. Reload the page." };
  if (source === "wc") return { error: "Products are managed in WooCommerce. Change prices there." };
  const saved = await setPrices(source, last.changes.map((c) => ({ id: c.id, from: c.to, price: c.from, oldPrice: c.oldFrom })));
  await save({ last: undefined, raised: Object.fromEntries(Object.entries(raised).filter(([slug, r]) => !(last.slugs.includes(slug) && r.at === last.at))) });
  return { run: { ...last, changes: last.changes.filter((c) => saved.has(c.id)) }, missed: last.changes.length - saved.size };
});
