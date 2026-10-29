// Copies the JSON data files into Supabase. Safe to re-run (upserts by id); never deletes anything.
//
//   node --env-file=.env.local scripts/import-to-supabase.mjs <folder with the JSON files> [--products]
//
// <folder> holds users.json, orders.json, messages.json, contact.json (the live DATA_DIR copy).
// --products also loads data/products.json into the products table.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. in .env.local)."); process.exit(1); }
const dir = process.argv[2];
if (!dir || dir.startsWith("--")) { console.error("Usage: node --env-file=.env.local scripts/import-to-supabase.mjs <data folder> [--products]"); process.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });

const load = async (file) => { try { return JSON.parse(await readFile(path.join(dir, file), "utf8")); } catch { console.log(`  (no ${file}, skipped)`); return []; } };
async function put(table, rows) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 200), { onConflict: "id" });
    if (error) { console.error(`  ${table} failed: ${error.message}`); process.exit(1); }
  }
  console.log(`  ${table}: ${rows.length} row(s)`);
}

const users = await load("users.json");
await put("users", users.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone ?? "", password_hash: u.passwordHash ?? "", created_at: u.createdAt })));
const orders = await load("orders.json");
await put("orders", orders.map((o) => ({
  id: o.id, user_id: o.userId, tracking_number: o.trackingNumber, created_at: o.createdAt, status: o.status, history: o.history ?? [],
  payment_status: o.paymentStatus, paid_at: o.paidAt ?? null, payment_ref: o.paymentRef ?? null, test_payment: o.testPayment ?? false,
  lines: o.lines, subtotal: o.subtotal, delivery: o.delivery, total: o.total, customer: o.customer, payment: o.payment,
})));
const messages = await load("messages.json");
await put("messages", messages.map((m) => ({
  id: m.id, user_id: m.userId, type: m.type, dir: m.dir, code: m.code ?? null, vars: m.vars ?? null, text: m.text ?? null,
  order_id: m.orderId ?? null, created_at: m.createdAt, read: !!m.read,
})));
const contact = await load("contact.json");
await put("contact_messages", contact.map((c) => ({
  id: c.id, created_at: c.createdAt, subject: c.subject, name: c.name, phone: c.phone, email: c.email ?? "", message: c.message, user_id: c.userId ?? null,
})));

if (process.argv.includes("--products")) {
  const products = JSON.parse(await readFile(path.join(process.cwd(), "data", "products.json"), "utf8"));
  await put("products", products.map((p, i) => ({
    id: p.id, slug: p.slug, name: p.name, brand: p.brand ?? "", category: p.category, price: p.price, old_price: p.oldPrice, rating: p.rating,
    reviews: p.reviews, stock_left: p.left, stock_total: p.stockTotal, flash: p.flash, tags: p.tags ?? [], art: p.art, color: p.color,
    description: p.description, specs: p.specs ?? {}, images: [], position: i,
  })));
}
if (process.argv.includes("--products")) await sb.from("app_settings").upsert({ key: "catalogue_managed", value: true }, { onConflict: "key" });
console.log("Done.");
