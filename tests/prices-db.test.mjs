import test from "node:test";
import assert from "node:assert/strict";
const { setPrices } = await import("@/lib/inventory");

test("in the database, only rows still at the expected price change, and one failed row doesn't hide the rest", async (t) => {
  t.mock.method(console, "error", () => {});
  const rows = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`p${i}`, { price: 100, old_price: 100 }]));
  rows.p3.price = 250;
  fake.sb = { from: (table) => ({ update: (v) => { const w = {}; const q = { eq: (k, x) => { w[k] = x; return q; }, select: async () => {
    assert.equal(table, "products");
    if (w.id === "p7") return { error: { message: "down" } };
    if (rows[w.id]?.price !== w.price) return { data: [] };
    Object.assign(rows[w.id], v); return { data: [{ id: w.id }] };
  } }; return q; } }) };
  const saved = await setPrices("sb", [...Object.keys(rows), "gone"].map((id) => ({ id, from: 100, price: 105, oldPrice: 105 })));
  assert.equal(saved.size, 23);
  assert.deepEqual([rows.p0, rows.p3, rows.p7], [{ price: 105, old_price: 105 }, { price: 250, old_price: 100 }, { price: 100, old_price: 100 }]);
});
