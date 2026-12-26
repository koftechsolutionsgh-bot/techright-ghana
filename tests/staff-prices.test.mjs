import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
fake.files = true;
const { readLocalProducts } = await import("@/lib/inventory");
const { createStaff, updateStaff } = await import("@/lib/admin/staff");
const { issueAppToken } = await import("@/lib/admin/appSession");
const { listAudit } = await import("@/lib/admin/audit");
const { GET, POST } = await import("@/app/api/staff/prices/route");

const P = (id, category, price) => ({ id, slug: id, name: id, brand: "HP", category, price, oldPrice: price, left: 5, stockTotal: 5, rating: 0, reviews: 0, flash: false, tags: [], art: "laptop", color: "", description: "", specs: {} });
await readLocalProducts(); // lets the shipped catalogue settle first, so it can't replace the test's
writeFileSync(path.join(process.env.DATA_DIR, "products-live.json"), JSON.stringify([P("m", "monitors", 1000), P("a", "laptops", 3800), P("b", "laptops", 100)]));
const priceOf = async (id) => (await readLocalProducts()).find((p) => p.id === id).price;
const token = async (role) => {
  const s = await createStaff({ name: role, email: `${role}@app-prices.test`, role, password: "correct-horse-1" });
  return issueAppToken(await updateStaff(s.id, { totpEnabled: true, totpSecret: "x" }));
};
const call = async (t, body) => {
  const r = await (body ? POST : GET)(new NextRequest("http://x/api/staff/prices", { method: body ? "POST" : "GET", body: body && JSON.stringify(body), headers: t ? { authorization: `Bearer ${t}` } : {} }), { params: Promise.resolve({}) });
  return { status: r.status, ...(await r.json()) };
};
const boss = await token("inventory"), viewer = await token("support");
const cat = async (slug) => (await call(boss)).categories.find((c) => c.slug === slug);

test("the app shows the AI's picks first; asking changes no price", async (t) => {
  assert.equal((await call(boss, { action: "ask", note: "" })).status, 409, "no AI key: says so");
  process.env.GEMINI_API_KEY = "k";
  let sent;
  t.mock.method(globalThis, "fetch", async (_u, o) => { sent = o.body; return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ summary: "Laptops are selling", categories: [{ slug: "monitors", up: false, percent: 0, reason: "Slow" }, { slug: "laptops", up: true, percent: 4, reason: "Selling" }] }) }] } }] }); });
  const r = await call(boss, { action: "ask", note: "toner is up 8%" });
  assert.match(r.message, /raising 1 category/); assert.match(sent, /toner is up 8%/); assert.equal(await priceOf("a"), 3800);
  const page = await call(boss);
  assert.deepEqual([page.categories[0].slug, page.categories[0].advice, page.advice.summary, page.canEdit, page.aiOn, page.usual, page.max], ["laptops", { up: true, percent: 4, reason: "Selling" }, "Laptops are selling", true, true, 5, 30]);
  delete process.env.GEMINI_API_KEY;
});

test("raising needs the confirmation and prices nobody has changed; undo puts them back", async () => {
  const seen = await cat("laptops"), picks = [{ slug: "laptops", percent: 5, stamp: seen.stamp }];
  assert.equal((await call(boss, { action: "raise", picks })).status, 409);
  assert.equal((await call(boss, { action: "raise", picks: [{ ...picks[0], percent: "5" }], confirm: true })).status, 409, "a percentage must be a number");
  assert.equal((await call(boss, { action: "raise", picks: "laptops", confirm: true })).status, 409);
  assert.equal(await priceOf("a"), 3800);
  assert.match((await call(boss, { action: "raise", picks, confirm: true })).message, /Prices raised: 2 products/);
  assert.deepEqual([await priceOf("a"), await priceOf("b"), await priceOf("m")], [3990, 105, 1000]);
  assert.match((await call(boss, { action: "raise", picks, confirm: true })).message, /have changed since/, "the same tap twice raises once");
  const page = await call(boss), up = page.categories.find((c) => c.slug === "laptops");
  assert.equal(up.raised.percent, 5); assert.equal(up.advice, null, "advice is spent once followed"); assert.equal(page.last.count, 2);
  assert.match((await call(boss, { action: "undo", at: page.last.at })).message, /Undone: 2 products/);
  assert.equal(await priceOf("a"), 3800); assert.equal((await call(boss, { action: "undo", at: page.last.at })).status, 409);
  assert.deepEqual((await listAudit({ targetType: "product" })).slice(0, 2).map((e) => e.action).sort(), ["product.prices_undo", "product.prices_up"]);
});

test("other workers can look but not change; signed out sees nothing", async () => {
  const page = await call(viewer);
  assert.equal(page.status, 200); assert.equal(page.canEdit, false);
  const picks = [{ slug: "laptops", percent: 5, stamp: page.categories.find((c) => c.slug === "laptops").stamp }];
  for (const b of [{ action: "ask" }, { action: "raise", picks, confirm: true }, { action: "undo", at: "x" }]) { assert.equal((await call(viewer, b)).status, 403); assert.equal((await call(null, b)).status, 401); }
  assert.equal((await call(null)).status, 401); assert.equal((await call(boss, { action: "nope" })).status, 409); assert.equal(await priceOf("a"), 3800);
});
