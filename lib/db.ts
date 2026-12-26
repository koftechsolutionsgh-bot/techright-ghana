import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { LOW_STOCK_DEFAULT, type Product, type OrderInput } from "./types";
import { notify, type SystemCode } from "./inbox";
import { sb, ok } from "./supabase";
import { getFlag } from "./settings";
import { COLLECTIONS, inCollection, dailyRank, todayKey } from "./collections";
import { readLocalProducts, catalogueStamp, reserveStock, releaseStock, OutOfStockError, type CatalogueSource } from "./inventory";
import { wcEnabled, fetchWcProducts, pushOrderToWc } from "./woocommerce";
import { grantSpin, releaseReward, useReward } from "./spin";
import { alertNewOrder, alertOrderPaid } from "./staffAlerts";

/**
 * Data access layer. Everything reads/writes through the functions below, so
 * swapping the JSON files for Postgres/SQLite later only means rewriting this file.
 */
import { DATA_DIR, writeData } from "./dataDir";
// Products ship with the code; everything customers create is saved under DATA_DIR.
const PRODUCTS_FILE = path.join(process.cwd(), "data", "products.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

const IMAGE_DIR = path.join(process.cwd(), "public", "products");
const IMAGE_RE = /\.(jpe?g|png|webp|avif)$/i;

/**
 * Photos are matched by filename: drop `<slug>.jpg`, `<slug>-2.jpg`, ... into public/products.
 * Products without photos fall back to the SVG illustration.
 */
async function imagesBySlug(): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  let files: string[] = [];
  try { files = (await fs.readdir(IMAGE_DIR)).filter((f) => IMAGE_RE.test(f)).sort(); } catch {}
  for (const f of files) {
    const slug = f.replace(IMAGE_RE, "").replace(/-\d+$/, "");
    map.set(slug, [...(map.get(slug) ?? []), `/products/${f}`]);
  }
  return map;
}

/** Catalogue from the Supabase `products` table, or null (table empty / not configured / unreachable) to use products.json. */
async function sbProducts(): Promise<Product[] | null> {
  if (!sb) return null;
  const { data, error } = await sb.from("products").select("*").order("position").order("name");
  if (error) { console.error("Supabase products unavailable, using local catalogue:", error.message); return null; }
  if (!data?.length) return (await getFlag("catalogue_managed")) ? [] : null; // emptied on purpose vs. not imported yet
  return data.map((r): Product => ({
    id: r.id, slug: r.slug, name: r.name, brand: r.brand, category: r.category, price: Number(r.price), oldPrice: Number(r.old_price),
    rating: Number(r.rating), reviews: r.reviews, left: r.stock_left, stockTotal: r.stock_total, flash: r.flash, tags: r.tags ?? [],
    art: r.art, color: r.color, description: r.description, specs: r.specs ?? {}, images: r.images ?? [], lowStockThreshold: r.low_stock_threshold ?? LOW_STOCK_DEFAULT,
  }));
}

// Parsed local catalogue, reused until products-live.json, products.json or the photo folder changes (stock edits and uploads show at once).
let localCache: { key: string; products: Product[] } | null = null;
async function localCatalogue(): Promise<Product[]> {
  const key = `${await catalogueStamp()}:${await fs.stat(IMAGE_DIR).then((s) => s.mtimeMs, () => 0)}`;
  if (localCache?.key !== key) {
    const images = await imagesBySlug();
    localCache = { key, products: (await readLocalProducts()).map((p) => ({ ...p, images: p.images?.length ? p.images : images.get(p.slug) ?? [] })) };
  }
  return localCache.products.map((p) => ({ ...p }));
}

/** The catalogue and where it came from (WooCommerce, Supabase table, or the local files). */
export async function getCatalogue(): Promise<{ products: Product[]; source: CatalogueSource }> {
  if (wcEnabled) {
    try { return { products: await fetchWcProducts(), source: "wc" }; } catch (e) { console.error("WooCommerce unreachable, using local catalogue:", e); }
  }
  const fromSb = await sbProducts();
  if (fromSb) {
    const images = await imagesBySlug();
    return { products: fromSb.map((p) => ({ ...p, images: p.images?.length ? p.images : images.get(p.slug) ?? [] })), source: "sb" };
  }
  return { products: await localCatalogue(), source: "json" };
}

export async function getAllProducts(): Promise<Product[]> {
  return (await getCatalogue()).products;
}

/** A hand-picked-looking mix for the home page: one product from each of several categories, preferring ones with a photo. */
const FEATURED_CATEGORIES = ["hp-laptops", "lenovo-laptops", "dell-laptops", "open-box-laptops", "hp-desktops", "hp-aio", "monitors", "hp-printers", "canon", "dlink-tplink", "external-storage", "projectors", "apple", "accessories"];
export async function getFeaturedProducts(limit = 12) {
  const all = await getAllProducts();
  const picks: Product[] = [];
  for (const c of FEATURED_CATEGORIES) {
    const inCat = all.filter((p) => p.category === c);
    const p = inCat.find((x) => x.images?.length) ?? inCat[0];
    if (p) picks.push(p);
  }
  // Keep photo products first, then top up from anything else with a photo.
  picks.sort((a, b) => Number(!!b.images?.length) - Number(!!a.images?.length));
  for (const p of all) if (picks.length < limit && !picks.includes(p) && p.images?.length) picks.push(p);
  return picks.slice(0, limit);
}

/** Gaming laptops for the home-page hero, ones with a photo first. */
export async function getGamingProducts(limit = 4) {
  const hits = (await getAllProducts()).filter((p) => /gaming|victus|omen|\brtx\b/i.test(p.name));
  const withHero = await Promise.all(hits.map(async (p) => {
    const file = path.join(IMAGE_DIR, "hero", `${p.slug}.png`);
    return (await fs.access(file).then(() => true, () => false)) ? { ...p, heroImage: `/products/hero/${p.slug}.png` } : p;
  }));
  return withHero.sort((a, b) => Number(!!b.heroImage || !!b.images?.length) - Number(!!a.heroImage || !!a.images?.length)).slice(0, limit);
}

/** The headset/headphones shown in the home-page "Audio week" banner: the Logitech H340 if stocked, else any with a photo. */
export async function getAudioProduct() {
  const hits = (await getAllProducts()).filter((p) => /headset|headphone/i.test(p.name));
  const pick = hits.find((p) => /H340/i.test(p.name)) ?? hits.find((p) => p.images?.length) ?? hits[0];
  if (!pick) return null;
  const file = path.join(IMAGE_DIR, "hero", `${pick.slug}.png`);
  return (await fs.access(file).then(() => true, () => false)) ? { ...pick, heroImage: `/products/hero/${pick.slug}.png` } : pick;
}

/** The monitor shown in the home-page work-from-home banner: the Dell SE2425HM if stocked, else any monitor with a photo. */
export async function getMonitorProduct() {
  const hits = (await getAllProducts()).filter((p) => p.category === "monitors");
  const pick = hits.find((p) => /SE2425HM/i.test(p.name)) ?? hits.find((p) => p.images?.length) ?? hits[0];
  if (!pick) return null;
  const file = path.join(IMAGE_DIR, "hero", `${pick.slug}.png`);
  return (await fs.access(file).then(() => true, () => false)) ? { ...pick, heroImage: `/products/hero/${pick.slug}.png` } : pick;
}

export async function getProductBySlug(slug: string) {
  return (await getAllProducts()).find((p) => p.slug === slug) ?? null;
}

export async function getProductsByIds(ids: string[]) {
  const all = await getAllProducts();
  return ids.map((id) => all.find((p) => p.id === id)).filter(Boolean) as Product[];
}

export async function getFlashSaleProducts() {
  return (await getAllProducts()).filter((p) => p.flash);
}

/** The home page's deals strip: products marked flash sale first, then other price cuts, each in today's order. */
export async function getTodaysDeals(limit = 6) {
  const day = todayKey();
  return (await getProductsByCategory("deals"))
    .sort((a, b) => Number(b.flash) - Number(a.flash) || dailyRank(a.id, day) - dailyRank(b.id, day))
    .slice(0, limit);
}

export async function getRelated(product: Product, limit = 6) {
  return (await getAllProducts())
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, limit);
}

export async function searchProducts(q: string, limit?: number) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits = (await getAllProducts()).filter((p) => {
    const hay = `${p.name} ${p.brand} ${p.category} ${p.tags.join(" ")}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  return limit ? hits.slice(0, limit) : hits;
}

export async function getProductsByCategory(slug: string) {
  const all = await getAllProducts();
  if (slug === "all") return all;
  if (COLLECTIONS[slug]) return all.filter((p) => inCollection(slug, p));
  return all.filter((p) => p.category === slug);
}

export const ORDER_STEPS = ["placed", "confirmed", "packed", "out_for_delivery", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STEPS)[number] | "cancelled";
export type PaymentStatus = "pending" | "paid";

export interface Order {
  id: string;
  userId: string;
  trackingNumber: string;
  createdAt: string;
  /** Fulfilment progress, shown as the tracking timeline. */
  status: OrderStatus;
  history: { status: OrderStatus; at: string; note?: string; by?: string }[];
  /** Receipts are only issued once this is "paid". */
  paymentStatus: PaymentStatus;
  paidAt?: string;
  /** MoMo transaction ID (or card/other reference), set when payment is confirmed. */
  paymentRef?: string;
  /** True when "paid" came from the built-in test mode rather than a real payment. */
  testPayment?: boolean;
  lines: { id: string; name: string; price: number; qty: number }[];
  subtotal: number;
  delivery: number;
  /** Spin & Win discount (mobile app), taken off the total: total = subtotal - discount.amount + delivery. */
  discount?: { percent: number; amount: number; rewardId: string };
  total: number;
  customer: OrderInput["customer"];
  payment: OrderInput["payment"];
  /** Where the order came from. Web orders are the default. */
  source?: "web" | "phone" | "whatsapp";
}

export const FREE_DELIVERY_MIN = 1000;
/** No fee is added to orders: delivery is arranged with the customer and shown as "Available at a fee". */
export const DELIVERY_FEE = 0;

async function readOrders() {
  return readJson<Order[]>(ORDERS_FILE, []);
}
const writeOrders = (o: Order[]) => writeData(ORDERS_FILE, JSON.stringify(o, null, 2));

// Supabase rows use snake_case; these two convert to and from the Order shape.
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rowToOrder = (r: Row): Order => ({
  id: r.id, userId: r.user_id, trackingNumber: r.tracking_number, createdAt: r.created_at, status: r.status, history: r.history,
  paymentStatus: r.payment_status, ...(r.paid_at ? { paidAt: r.paid_at } : {}), ...(r.payment_ref ? { paymentRef: r.payment_ref } : {}),
  ...(r.test_payment ? { testPayment: true } : {}), lines: r.lines, subtotal: Number(r.subtotal), delivery: Number(r.delivery),
  total: Number(r.total), customer: r.customer, payment: r.payment, ...(r.discount ? { discount: r.discount } : {}),
});
const orderToRow = (o: Order): Row => ({
  id: o.id, user_id: o.userId, tracking_number: o.trackingNumber, created_at: o.createdAt, status: o.status, history: o.history,
  payment_status: o.paymentStatus, paid_at: o.paidAt ?? null, payment_ref: o.paymentRef ?? null, test_payment: o.testPayment ?? false,
  lines: o.lines, subtotal: o.subtotal, delivery: o.delivery, total: o.total, customer: o.customer, payment: o.payment,
  // Only sent when there is one, so orders keep working on a database that doesn't have the column yet.
  ...(o.discount ? { discount: o.discount } : {}),
});

async function trackingTaken(code: string, jsonOrders: Order[] | null) {
  if (!sb) return jsonOrders!.some((o) => o.trackingNumber === code);
  return ok(await sb.from("orders").select("id").eq("tracking_number", code).maybeSingle()) !== null;
}
async function newTrackingNumber(jsonOrders: Order[] | null) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading
  for (;;) {
    const code = `TRK-${Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("")}`;
    if (!(await trackingTaken(code, jsonOrders))) return code;
  }
}

export async function createOrder(input: OrderInput, userId: string): Promise<Order> {
  const { products, source } = await getCatalogue();
  // Prices always come from the database, never from the client.
  const lines = input.items.map((i) => {
    const p = products.find((x) => x.id === i.id);
    if (!p) throw new Error(`Unknown product ${i.id}`);
    return { id: p.id, name: p.name, price: p.price, qty: Math.max(1, Math.min(20, Math.floor(i.qty))) };
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const delivery = subtotal >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE;
  const orders = sb ? null : await readOrders();
  const now = new Date().toISOString();
  // The old demo MoMo/card methods had no gateway: outside production they were marked paid as a clearly labelled
  // test payment so receipts could be tried. Paystack orders stay "pending" until Paystack confirms the payment
  // (lib/paystack.ts), and pay-on-delivery orders are paid when delivered.
  const testPaid = process.env.NODE_ENV !== "production" && (input.payment.method === "momo" || input.payment.method === "card");
  const id = `TRG-${Date.now().toString(36).toUpperCase()}`;
  // A Spin & Win reward takes one of its uses now (throws SpinError if it can't be used); it is given back below if
  // the order isn't saved.
  const reward = input.rewardId ? await useReward(userId, input.rewardId, id, lines, products) : null;
  const discount = reward ? { percent: reward.percent, amount: reward.amount, rewardId: input.rewardId! } : undefined;
  const giveBack = () => (discount ? releaseReward(discount.rewardId, id) : Promise.resolve());
  // Take the stock first (all or nothing). If anything is short, no order is created.
  try {
    await reserveStock(lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty })), source, id);
  } catch (e) {
    await giveBack();
    throw e;
  }
  const order: Order = {
    id,
    userId,
    trackingNumber: await newTrackingNumber(orders),
    createdAt: now,
    status: "placed",
    history: [{ status: "placed", at: now }],
    paymentStatus: testPaid ? "paid" : "pending",
    ...(testPaid ? { paidAt: now, testPayment: true, paymentRef: `TEST-${Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join("")}` } : {}),
    lines, subtotal, delivery, ...(discount ? { discount } : {}),
    total: Math.round((subtotal - (discount?.amount ?? 0) + delivery) * 100) / 100,
    customer: input.customer, payment: input.payment,
  };
  try {
    if (sb) {
      ok(await sb.from("orders").insert(orderToRow(order)).select("id"));
    } else {
      orders!.push(order);
      await writeOrders(orders!);
    }
  } catch (e) {
    await releaseStock(lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty })), source, id, "order_failed");
    await giveBack();
    throw e;
  }
  await pushOrderToWc({
    id: order.id, trackingNumber: order.trackingNumber, paid: order.paymentStatus === "paid",
    paymentLabel: input.payment.method === "momo" ? input.payment.network : input.payment.method === "card" ? "Card" : input.payment.method === "paystack" ? "Paystack (Mobile Money or card)" : "Pay on delivery",
    lines: lines.map((l) => ({ id: l.id, qty: l.qty })), customer: input.customer,
  });
  void alertNewOrder(order); // the staff app; never throws
  await notify(userId, "order_placed", { id: order.id, tracking: order.trackingNumber }, order.id);
  if (testPaid) await notify(userId, "payment_confirmed", { id: order.id }, order.id);
  return order;
}

export async function getOrder(id: string) {
  if (sb) { const r = ok(await sb.from("orders").select("*").eq("id", id).maybeSingle()); return r ? rowToOrder(r) : null; }
  return (await readOrders()).find((o) => o.id === id) ?? null;
}

export async function getOrdersByUser(userId: string) {
  if (sb) return (ok(await sb.from("orders").select("*").eq("user_id", userId).order("created_at", { ascending: false })) ?? []).map(rowToOrder);
  return (await readOrders()).filter((o) => o.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getOrderByTracking(code: string) {
  const c = code.trim().toUpperCase();
  if (sb) {
    if (!/^[A-Z0-9-]+$/.test(c)) return null; // keeps odd characters out of the filter below
    const r = ok(await sb.from("orders").select("*").or(`tracking_number.eq.${c},id.eq.${c}`).limit(1).maybeSingle()); return r ? rowToOrder(r) : null;
  }
  return (await readOrders()).find((o) => o.trackingNumber === c || o.id === c) ?? null;
}

/**
 * Moves an order forward: used by the admin, the staff API and Paystack (lib/paystack.ts). `paymentInfo` adds the
 * Paystack reference / channel / label to a Paystack order; `testPayment` marks a payment made with Paystack test keys.
 */
export async function updateOrder(id: string, change: {
  status?: OrderStatus; paymentStatus?: PaymentStatus; paymentRef?: string; note?: string; by?: string;
  paymentInfo?: { reference?: string; channel?: string; detail?: string }; testPayment?: boolean;
}) {
  const orders = sb ? null : await readOrders();
  const o = sb ? await getOrder(id) : orders!.find((x) => x.id === id);
  if (!o) return null;
  const now = new Date().toISOString();
  const prevStatus = o.status, wasPaid = o.paymentStatus === "paid";
  if (change.status && change.status !== o.status) {
    o.status = change.status;
    o.history.push({ status: change.status, at: now, ...(change.note ? { note: change.note } : {}), ...(change.by ? { by: change.by } : {}) });
    // Pay-on-delivery is settled when the rider hands over the order.
    if (change.status === "delivered" && o.paymentStatus === "pending") { o.paymentStatus = "paid"; o.paidAt = now; }
  }
  if (change.paymentStatus === "paid" && o.paymentStatus !== "paid") { o.paymentStatus = "paid"; o.paidAt = now; delete o.testPayment; }
  // A real transaction ID replaces any test one.
  if (change.paymentRef && o.paymentStatus === "paid") { o.paymentRef = change.paymentRef; delete o.testPayment; }
  if (change.paymentInfo && o.payment.method === "paystack") o.payment = { ...o.payment, ...change.paymentInfo };
  if (change.testPayment && o.paymentStatus === "paid") o.testPayment = true;
  if (sb) ok(await sb.from("orders").update(orderToRow(o)).eq("id", o.id).select("id"));
  else await writeOrders(orders!);
  // A cancelled order gives its stock back.
  if (change.status === "cancelled" && prevStatus !== "cancelled") {
    const { source } = await getCatalogue();
    await releaseStock(o.lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty })), source, o.id, "order_cancelled", change.by);
    // ...and its Spin & Win use, if it had one.
    if (o.discount) await releaseReward(o.discount.rewardId, o.id).catch((e) => console.error(`Spin reward not given back for ${o.id}:`, e));
  }
  // Tell the customer, in their inbox, what just happened.
  if (change.status && change.status !== prevStatus && change.status !== "placed") await notify(o.userId, `order_${change.status}` as SystemCode, { id: o.id, tracking: o.trackingNumber }, o.id);
  // Staff only need telling about payments that came in by themselves, not ones a colleague marked.
  if (o.paymentStatus === "paid" && !wasPaid && change.by === "Paystack") void alertOrderPaid(o);
  if (o.paymentStatus === "paid" && !wasPaid) await notify(o.userId, "payment_confirmed", { id: o.id }, o.id);
  // A big order delivered earns a Spin & Win spin (lib/spin.ts checks the amount).
  if (change.status === "delivered" && prevStatus !== "delivered") await grantSpin(o, true).catch((e) => console.error(`Spin not granted for ${o.id}:`, e));
  return o;
}

/** Every order, newest first (staff dashboard). */
export async function listOrders(limit = 1000): Promise<Order[]> {
  if (sb) return (ok(await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(limit)) ?? []).map(rowToOrder);
  return (await readOrders()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export { OutOfStockError };

/**
 * Cancels online-payment orders that are still unpaid after `hours` and gives their stock back, so unpaid carts can't
 * hold flash-sale stock forever. Pay-on-delivery orders are never expired. `stillUnpaid` gets the last word on each
 * order (lib/paystack.ts asks Paystack first, so a payment approved late is kept). Returns the ids it cancelled.
 */
export async function expireUnpaidOrders(stillUnpaid: (o: Order) => Promise<boolean> = async () => true, hours = Number(process.env.UNPAID_EXPIRY_HOURS ?? 24)) {
  const cutoff = Date.now() - hours * 3600_000;
  const stale = (await listOrders()).filter((o) => o.paymentStatus === "pending" && o.payment.method !== "pod" && o.status === "placed" && new Date(o.createdAt).getTime() < cutoff);
  const cancelled: string[] = [];
  for (const o of stale) {
    if (!(await stillUnpaid(o))) continue;
    await updateOrder(o.id, { status: "cancelled", note: `Expired: unpaid after ${hours} hours`, by: "system" });
    cancelled.push(o.id);
  }
  return cancelled;
}
