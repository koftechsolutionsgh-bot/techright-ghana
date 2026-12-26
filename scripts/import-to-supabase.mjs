// Copies the website's JSON data files (a copy of the live DATA_DIR) into Supabase. Safe to re-run: rows are
// upserted by id and nothing is ever deleted, so running it again just before switching over picks up new orders.
//
//   node --env-file=.env.local scripts/import-to-supabase.mjs <folder with the JSON files> [--dry-run]
//
// Reads users, orders, messages, contact, products-live (the priced catalogue staff edit), categories, staff,
// audit, stock-movements, push_tokens, spin_rewards and subscribers. A missing file is skipped. Files with no
// Supabase table (ai-chats, roles, scheduled-messages, offers-optout, user-activity, typing, uploads/) keep
// working from DATA_DIR on the server and are not touched.
// --dry-run checks everything and prints what would be written, without writing.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const dir = process.argv[2];
const dry = process.argv.includes("--dry-run");
if (!dir || dir.startsWith("--")) { console.error("Usage: node --env-file=.env.local scripts/import-to-supabase.mjs <data folder> [--dry-run]"); process.exit(1); }
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. in .env.local)."); process.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });

async function load(file) {
  try { return JSON.parse(await readFile(path.join(dir, file), "utf8")); }
  catch (e) { if (e.code === "ENOENT") { console.log(`  (no ${file}, skipped)`); return []; } throw new Error(`${file}: ${e.message}`); }
}
const nil = (v) => v ?? null;

const tables = [];
const users = await load("users.json");
tables.push(["users", "id", users.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone ?? "", password_hash: u.passwordHash ?? "", created_at: u.createdAt, avatar_url: u.avatarUrl ?? "" }))]);
const orders = await load("orders.json");
tables.push(["orders", "id", orders.map((o) => ({
  id: o.id, user_id: o.userId, tracking_number: o.trackingNumber, created_at: o.createdAt, status: o.status, history: o.history ?? [],
  payment_status: o.paymentStatus ?? "pending", paid_at: nil(o.paidAt), payment_ref: nil(o.paymentRef), test_payment: o.testPayment ?? false,
  lines: o.lines, subtotal: o.subtotal, delivery: o.delivery, total: o.total, customer: o.customer, payment: o.payment,
  source: o.source ?? "web", discount: nil(o.discount),
}))]);
const messages = await load("messages.json");
tables.push(["messages", "id", messages.map((m) => ({
  id: m.id, user_id: m.userId, type: m.type, dir: m.dir, code: nil(m.code), vars: nil(m.vars), text: nil(m.text), order_id: nil(m.orderId),
  created_at: m.createdAt, read: !!m.read, sender: nil(m.by), needs_human: m.needsHuman ?? false,
}))]);
const contact = await load("contact.json");
tables.push(["contact_messages", "id", contact.map((c) => ({
  id: c.id, created_at: c.createdAt, subject: c.subject, name: c.name, phone: c.phone, email: c.email ?? "", message: c.message, user_id: nil(c.userId),
}))]);
const products = await load("products-live.json");
tables.push(["products", "id", products.map((p, i) => ({
  id: p.id, slug: p.slug, name: p.name, brand: p.brand ?? "", category: p.category, price: Number(p.price) || 0, old_price: Number(p.oldPrice) || 0,
  rating: p.rating ?? 0, reviews: p.reviews ?? 0, stock_left: p.left ?? 0, stock_total: p.stockTotal ?? 1, flash: !!p.flash, tags: p.tags ?? [],
  art: p.art ?? "laptop", color: p.color ?? "#9AA5B8", description: p.description ?? "", specs: p.specs ?? {}, images: p.images ?? [],
  low_stock_threshold: p.lowStockThreshold ?? 0, position: i,
}))]);
const categories = await load("categories.json");
tables.push(["categories", "slug", categories.map((c, i) => ({ slug: c.slug, label: c.label, position: c.position ?? i, visible: c.visible ?? true, ...(c.dept !== undefined && { dept: c.dept }) }))]);
const staff = await load("staff.json");
tables.push(["staff_users", "id", staff.map((s) => ({
  id: s.id, name: s.name, email: s.email, role: s.role, password_hash: s.passwordHash, totp_secret: nil(s.totpSecret),
  totp_enabled: !!s.totpEnabled, active: s.active ?? true, created_at: s.createdAt, last_login_at: nil(s.lastLoginAt),
}))]);
const audit = await load("audit.json");
tables.push(["audit_log", "id", audit.map((a) => ({
  id: a.id, created_at: a.createdAt, actor_id: nil(a.actorId), actor_name: nil(a.actorName), action: a.action, target_type: nil(a.targetType),
  target_id: nil(a.targetId), reason: nil(a.reason), before: nil(a.before), after: nil(a.after),
}))]);
const moves = await load("stock-movements.json");
tables.push(["stock_movements", "id", moves.map((m) => ({
  id: m.id, created_at: m.createdAt, product_id: m.productId, delta: m.delta, qty_after: m.qtyAfter, reason: m.reason, ref: nil(m.ref), actor: nil(m.actor),
}))]);
const tokens = await load("push_tokens.json");
tables.push(["push_tokens", "token", tokens.map((t) => ({ token: t.token, user_id: t.userId, platform: t.platform ?? "android", updated_at: t.updatedAt }))]);
const spins = await load("spin_rewards.json");
tables.push(["spin_rewards", "id", spins.map((s) => ({
  id: s.id, user_id: s.userId, order_id: s.orderId, created_at: s.createdAt, percent: nil(s.percent), spun_at: nil(s.spunAt),
  expires_at: nil(s.expiresAt), uses_left: s.usesLeft ?? 0, used_orders: s.usedOrders ?? [],
}))]);
const subs = await load("subscribers.json");
tables.push(["subscribers", "id", subs.map((s) => ({ id: s.id, email: s.email, created_at: s.created_at ?? s.createdAt }))]);

// Orders and messages must belong to an account that is being imported (the database checks this).
const userIds = new Set(users.map((u) => u.id));
const orphans = [...orders.filter((o) => !userIds.has(o.userId)).map((o) => `order ${o.id}`), ...messages.filter((m) => !userIds.has(m.userId)).map((m) => `message ${m.id}`)];
if (orphans.length) { console.error(`Stopped: ${orphans.length} record(s) belong to no account, e.g. ${orphans.slice(0, 5).join(", ")}.`); process.exit(1); }

console.log(dry ? "Dry run, nothing is written:" : "Importing:");
for (const [table, conflict, rows] of tables) {
  if (!dry) {
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await sb.from(table).upsert(rows.slice(i, i + 200), { onConflict: conflict });
      if (error) { console.error(`  ${table} failed: ${error.message}`); process.exit(1); }
    }
  }
  console.log(`  ${table.padEnd(17)} ${rows.length} row(s)`);
}

// From now on an empty products/categories table means "emptied on purpose", not "not imported yet".
if (!dry) {
  const flags = [...(products.length ? ["catalogue_managed"] : []), ...(categories.length ? ["categories_managed"] : [])];
  if (flags.length) {
    const { error } = await sb.from("app_settings").upsert(flags.map((k) => ({ key: k, value: true })), { onConflict: "key" });
    if (error) { console.error(`  app_settings failed: ${error.message}`); process.exit(1); }
  }
  console.log("\nIn Supabase now:");
  for (const [table, , rows] of tables) {
    const { count, error } = await sb.from(table).select("*", { count: "exact", head: true });
    console.log(`  ${table.padEnd(17)} ${error ? "ERROR " + error.message : count}${!error && count < rows.length ? "  <- fewer than the files!" : ""}`);
  }
}
console.log("Done.");
