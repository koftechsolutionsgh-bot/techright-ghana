import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import path from "node:path";
fake.files = true;
const { readLocalProducts, editProduct } = await import("@/lib/inventory");
const { raisedPrice } = await import("@/lib/priceMath");
const { askForAdvice, cleanAdvice, pricePage, raisePrices, undoLastRise } = await import("@/lib/priceAdvice");
const { createStaff, updateStaff } = await import("@/lib/admin/staff");
const actions = await import("@/app/suntech/price-actions");
const { listAudit } = await import("@/lib/admin/audit");
const { getSecret } = await import("@/lib/auth");
const { createHmac } = await import("node:crypto");

const P = (id, category, price, over = {}) => ({ id, slug: id, name: id, brand: "HP", category, price, oldPrice: price, left: 5, stockTotal: 5, rating: 0, reviews: 0, flash: false, tags: [], art: "laptop", color: "", description: "", specs: {}, ...over });
const live = path.join(process.env.DATA_DIR, "products-live.json");
await readLocalProducts(); // lets the shipped catalogue settle first, so it can't replace the test's
const reset = () => writeFileSync(live, JSON.stringify([P("a", "laptops", 3800), P("b", "laptops", 1000, { oldPrice: 1200 }), P("ask", "laptops", 0), P("m", "monitors", 99, { left: 0 }), P("g", "gift-cards", 100, { art: "giftcard" })]));
const prices = async () => Object.fromEntries((await readLocalProducts()).map((p) => [p.id, [p.price, p.oldPrice]]));
const cat = async (slug) => (await pricePage()).categories.find((c) => c.slug === slug);
const pick = async (slug, percent) => ({ slug, percent, stamp: (await cat(slug)).stamp });

test("a rise always goes up, to a tidy amount", () => {
  assert.deepEqual([[3800, 5], [100, 10], [1000, 1], [99, 1], [5, 1], [7627.5, 5]].map(([p, n]) => raisedPrice(p, n)), [3990, 110, 1010, 100, 5.5, 8010]);
  for (let p = 0.5; p < 20000; p = p * 1.07 + 0.3) for (const n of [1, 2.5, 30]) assert.ok(raisedPrice(p, n) > p);
});

test("sales are counted per category, without cancelled orders; gift cards and unpriced products are left out", async () => {
  reset();
  const o = (days, qty, over = {}) => ({ createdAt: new Date(Date.now() - days * 864e5).toISOString(), status: "delivered", lines: [{ id: "a", qty }], ...over });
  fake.orders = [o(1, 2), o(40, 3), o(90, 50), o(1, 9, { status: "cancelled" })];
  const c = await cat("laptops");
  assert.deepEqual([c.sold, c.soldBefore, c.stock, c.products.length], [2, 3, 10, 2]);
  assert.equal(await cat("gift-cards"), undefined); assert.equal((await cat("monitors")).soldOut, 1);
  fake.orders = [];
});

test("prices go up only in the picked category, and undo puts them back", async () => {
  reset();
  const before = await prices(), r = await raisePrices([await pick("laptops", 10)], "T");
  assert.equal(r.run.changes.length, 2);
  assert.deepEqual(await prices(), { ...before, a: [4180, 4180], b: [1100, 1200] });
  assert.equal((await cat("laptops")).raised.percent, 10);
  const { last } = await pricePage();
  await undoLastRise(last.at);
  assert.deepEqual(await prices(), before); assert.equal((await cat("laptops")).raised, undefined);
  assert.ok("error" in await undoLastRise(last.at), "undoing twice does nothing");
});

test("two clicks raise once, and an edit made meanwhile is respected", async () => {
  reset();
  const p = await pick("laptops", 5), both = await Promise.all([raisePrices([p], "T"), raisePrices([p], "T")]);
  assert.equal(both.filter((r) => "error" in r).length, 1); assert.equal((await prices()).a[0], 3990);
  await editProduct("a", "json", { price: 5000, oldPrice: 5000 }, "x");
  assert.equal((await undoLastRise((await pricePage()).last.at)).missed, 1);
  assert.deepEqual([(await prices()).a[0], (await prices()).b[0]], [5000, 1000]);
});

test("bad percentages and unknown categories change nothing", async () => {
  reset();
  const before = await prices(), good = await pick("laptops", 5);
  for (const bad of [{ percent: 0 }, { percent: -5 }, { percent: 31 }, { percent: NaN }, { slug: "nope" }]) assert.ok("error" in await raisePrices([await pick("monitors", 5), { ...good, ...bad }], "T"));
  assert.ok("error" in await raisePrices([], "T"));
  assert.deepEqual(await prices(), before);
});

test("the AI's answer is checked, and asking changes no price", async (t) => {
  assert.deepEqual(cleanAdvice({ summary: " a  b ", categories: [{ slug: "x", up: true, percent: 90, reason: "r" }, { slug: "y", up: false, percent: 5 }, { slug: "zz", up: true, percent: 5 }, null] }, new Set(["x", "y"])),
    { summary: "a b", items: { x: { up: true, percent: 15, reason: "r" }, y: { up: false, percent: 0, reason: "" } } });
  assert.deepEqual(cleanAdvice(null, new Set()), { summary: "", items: {} });
  reset(); process.env.GEMINI_API_KEY = "k";
  let sent;
  fake.orders = [{ createdAt: new Date().toISOString(), status: "placed", lines: [{ id: "a", qty: 1 }], customer: { name: "Secret Person", phone: "0240000000" } }];
  t.mock.method(globalThis, "fetch", async (_u, o) => { sent = o.body; return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ summary: "ok", categories: [{ slug: "laptops", up: true, percent: 4, reason: "Selling" }] }) }] } }] }); });
  const before = await prices(); await askForAdvice("T", "dollar is up");
  assert.deepEqual(await prices(), before); assert.equal((await pricePage()).advice.items.laptops.percent, 4);
  assert.match(sent, /dollar is up/); assert.doesNotMatch(sent, /Secret Person|0240000000/);
  t.mock.method(globalThis, "fetch", async () => Response.json({ candidates: [{ content: { parts: [{ text: "sorry" }] } }] }));
  await assert.rejects(askForAdvice("T", "")); assert.equal((await pricePage()).advice.items.laptops.percent, 4, "a bad answer keeps the last good one");
  fake.orders = []; delete process.env.GEMINI_API_KEY;
});

test("only staff who may edit products can ask, raise or undo; changes are in the audit log", async () => {
  reset();
  const as = async (role) => {
    const s = await createStaff({ name: role, email: `${role}@prices.test`, role, password: "correct-horse-1" });
    await updateStaff(s.id, { totpEnabled: true, totpSecret: "x" });
    const p = Buffer.from(JSON.stringify({ sid: s.id, mfa: true, exp: Date.now() + 1e6 })).toString("base64url");
    fake.cookies = { "trg-staff": `${p}.${createHmac("sha256", `staff:2026-12-04-suntech:${await getSecret()}`).update(p).digest("base64url")}` };
  };
  const c = await pick("laptops", 5), f = new FormData();
  f.set("slug", "laptops"); f.set("percent:laptops", "5"); f.set("stamp:laptops", c.stamp); f.set("confirm", "yes");
  for (const role of ["support", "finance", "operations"]) { await as(role); for (const a of [actions.askPricesAction, actions.raisePricesAction, actions.undoPricesAction]) await assert.rejects(a(null, f), /noaccess/); }
  fake.cookies = {}; await assert.rejects(actions.raisePricesAction(null, f), /login/);
  assert.equal((await prices()).a[0], 3800);
  await as("inventory");
  f.delete("confirm"); assert.ok("err" in await actions.raisePricesAction(null, f)); f.set("confirm", "yes");
  assert.ok("ok" in await actions.raisePricesAction(null, f)); assert.equal((await prices()).a[0], 3990);
  const [entry] = await listAudit({ targetType: "product" });
  assert.equal(entry.action, "product.prices_up"); assert.ok(entry.after.prices.includes("a: 3800 → 3990"));
});
