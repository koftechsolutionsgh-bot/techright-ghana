import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { readdir } from "node:fs/promises";
import path from "node:path";
fake.files = true;
const { createStaff, updateStaff } = await import("@/lib/admin/staff");
const { generateSecret } = await import("@/lib/admin/totp");
const { issueAppToken } = await import("@/lib/admin/appSession");
const { listAudit } = await import("@/lib/admin/audit");
const list = await import("@/app/api/staff/stock/route");
const options = await import("@/app/api/staff/stock/options/route");
const one = await import("@/app/api/staff/stock/[id]/route");
const details = await import("@/app/api/staff/stock/[id]/details/route");
const pictures = await import("@/app/api/staff/stock/[id]/pictures/route");
const cats = await import("@/app/api/staff/categories/route");
const { maxBody } = await import("@/lib/apiGuard");

let n = 0;
const token = async (role) => { const s = await createStaff({ name: `S${++n}`, email: `s${n}@x.test`, role, password: "correct-horse-1" }); return issueAppToken(await updateStaff(s.id, { totpSecret: generateSecret(), totpEnabled: true })); };
const call = async (fn, t, { id, body, raw, method = body || raw ? "POST" : "GET", q = "" } = {}) => {
  const r = await fn(new NextRequest(`http://x/api/staff/x${q}`, { method, body: raw ?? (body && JSON.stringify(body)), headers: { authorization: `Bearer ${t}`, "content-type": raw ? "image/jpeg" : "application/json" } }), { params: Promise.resolve({ id }) });
  return { status: r.status, ...(await r.json()) };
};
const jpg = (size = 200) => { const b = Buffer.alloc(size, 7); b.set([0xff, 0xd8, 0xff]); return b; };
const owner = await token("owner"), stock = await token("inventory"), support = await token("support");
const uploads = async () => (await readdir(path.join(process.env.DATA_DIR, "uploads", "products")).catch(() => [])).length;
const add = { action: "create", name: "Test Laptop X1", brand: "HP", category: "hp-laptops", price: "4500", oldPrice: "", stock: "4", threshold: "", description: "Fast.", specs: [["Processor", "i5"], ["", ""], ["Memory", "8 GB"]] };

const stockMayDelete = (await call(one.GET, stock, { id: "t001" })).canDelete;

test("a product is added, described, moved, pictured and deleted, as on the website", async () => {
  const o = await call(options.GET, stock);
  assert.ok(o.categories.some((c) => c.slug === "hp-laptops") && o.brands.includes("HP") && o.specNames.includes("Processor"));
  assert.match((await call(list.POST, stock, { body: { ...add, name: "X", category: "nope" } })).message, /name.*category/);
  const { id, message } = await call(list.POST, stock, { body: add });
  assert.match(message, /added/);
  assert.equal((await call(list.POST, stock, { body: add })).status, 409, "the same name twice");
  let p = await call(one.GET, stock, { id });
  assert.deepEqual([p.price, p.oldPrice, p.left, p.specs, p.history[0].delta, p.spinDeal], [4500, 4500, 4, [["Processor", "i5"], ["Memory", "8 GB"]], 4, false]);

  await call(one.POST, stock, { id, body: { category: "dell-laptops", spinDeal: "on" } });
  assert.match((await call(one.POST, stock, { id, body: { category: "nope" } })).message, /category/);
  assert.match((await call(details.POST, stock, { id, body: { description: "New", specs: [["A", ""]] } })).message, /no value/);
  assert.equal((await call(details.POST, stock, { id, body: { description: "New" } })).status, 400, "missing specs must not wipe them");
  assert.equal((await call(details.POST, stock, { id, body: { description: "New", specs: [["Colour", "Black"]] } })).message, "Specification saved");
  p = await call(one.GET, stock, { id });
  assert.deepEqual([p.category, p.spinDeal, p.price, p.left, p.description, p.specs], ["dell-laptops", true, 4500, 4, "New", [["Colour", "Black"]]]);

  assert.match((await call(pictures.POST, stock, { id, raw: Buffer.from("not a picture at all") })).message, /isn't a JPG/);
  assert.match((await call(pictures.POST, stock, { id, raw: jpg(3 * 1024 * 1024 + 1) })).message, /over 3 MB/);
  assert.equal((await call(pictures.POST, stock, { id, raw: jpg() })).status, 200); await call(pictures.POST, stock, { id, raw: jpg(300) });
  const [a, b] = (await call(one.GET, stock, { id })).images;
  await call(pictures.POST, stock, { id, body: { op: "main", url: b } });
  assert.deepEqual((await call(one.GET, stock, { id })).images, [b, a]);
  await call(pictures.POST, stock, { id, body: { op: "remove", url: b } });
  assert.deepEqual((await call(one.GET, stock, { id })).images, [a]); assert.equal(await uploads(), 1);

  assert.equal((await call(one.DELETE, stock, { id, method: "DELETE", body: {} })).status, stockMayDelete ? 409 : 403);
  assert.equal((await call(one.DELETE, owner, { id, method: "DELETE", body: {} })).status, 409, "must be confirmed");
  assert.match((await call(one.DELETE, owner, { id, method: "DELETE", body: { confirm: true } })).message, /deleted/);
  assert.equal((await call(one.GET, stock, { id })).status, 404); assert.equal(await uploads(), 0);
  const log = (await listAudit()).filter((x) => x.targetId === id).map((x) => x.action);
  for (const x of ["product.create", "product.category", "product.specs", "product.images", "product.images_main", "product.images_remove", "product.delete"]) assert.ok(log.includes(x), x);
});

test("the list filters by stock and category, and prices fill in once", async () => {
  const all = await call(list.GET, stock), cat = all.categories[0];
  assert.ok(all.total > 100 && all.canEdit && !all.canBulkDelete);
  assert.equal((await call(list.GET, stock, { q: `?cat=${cat.slug}` })).total, cat.count);
  assert.equal((await call(list.GET, stock, { q: "?view=in" })).total, all.in);
  assert.ok(all.fill.count > 0);
  await call(one.POST, stock, { id: "t001", body: { price: "1234", oldPrice: "" } });
  assert.match((await call(list.POST, stock, { body: { action: "fill_prices" } })).message, /^Filled in \d+/);
  assert.equal((await call(one.GET, stock, { id: "t001" })).price, 1234, "a price already set is left alone");
  assert.equal((await call(list.GET, stock)).fill, undefined);
});

test("categories: add, rename, hide, move, department, delete", async () => {
  const post = (body, t = owner) => call(cats.POST, t, { body });
  const find = async (l) => (await call(cats.GET, owner)).groups.flatMap((g) => g.categories.map((c) => ({ ...c, group: g.label }))).find((c) => c.label === l);
  assert.match((await post({ op: "create", label: "Zebra Printers", dept: "", visible: true })).message, /Printers & Ink/);
  const { slug } = await find("Zebra Printers");
  await post({ op: "rename", slug, label: "Label Makers" }); await post({ op: "hide", slug }); await post({ op: "dept", slug, dept: "office" });
  const c = await find("Label Makers");
  assert.deepEqual([c.visible, c.dept, c.group], [false, "office", "Office Machines"]);
  assert.match((await post({ op: "delete", slug: "hp-laptops" })).message, /still has \d+ product/);
  assert.match((await post({ op: "delete", slug })).message, /deleted/);
  assert.equal((await post({ op: "explode", slug: "hp-laptops" })).status, 409);
});

test("roles and typed confirmations guard every change", async () => {
  for (const [fn, o] of [[list.POST, { body: add }], [list.POST, { body: { action: "fill_prices" } }], [one.POST, { id: "t002", body: { price: "1" } }], [one.DELETE, { id: "t002", method: "DELETE", body: { confirm: true } }], [details.POST, { id: "t002", body: { description: "", specs: [] } }], [pictures.POST, { id: "t002", raw: jpg() }], [options.GET, {}], [cats.GET, {}], [cats.POST, { body: { op: "delete", slug: "hp-laptops" } }]])
    assert.equal((await call(fn, support, o)).status, 403);
  assert.equal((await call(list.POST, stock, { body: { action: "bulk_delete", scope: "all", phrase: "DELETE ALL" } })).status, 403);
  assert.equal((await call(list.POST, owner, { body: { action: "bulk_delete", scope: "all", phrase: "DELETE" } })).status, 409);
  assert.match((await call(cats.POST, owner, { body: { op: "purge", mode: "categories", phrase: "DELETE ALL" } })).message, /still filed/);
  const before = await call(list.GET, owner), c = before.categories[0];
  assert.match((await call(list.POST, owner, { body: { action: "bulk_delete", scope: `cat:${c.slug}`, phrase: "DELETE" } })).message, new RegExp(`^${c.count} product`));
  assert.equal((await call(list.GET, owner)).products, before.products - c.count);
  assert.match((await call(cats.POST, owner, { body: { op: "purge", mode: "everything", phrase: "DELETE ALL" } })).message, /Every product/);
  assert.equal((await call(list.GET, owner)).products, 0);
});

test("only the picture address accepts a big upload", () => {
  assert.ok(maxBody("/api/staff/stock/t001/pictures") > 3 * 1024 * 1024);
  for (const p of ["/api/staff/stock/t001", "/api/staff/stock/t001/pictures/x", "/api/staff/login"]) assert.equal(maxBody(p), 64 * 1024);
});
