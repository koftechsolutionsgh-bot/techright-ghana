import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { guard, maxBody, ruleFor } from "@/lib/apiGuard";
import { clientIp } from "@/lib/rateLimit";

const session = (uid, secret = "test-secret") => {
  const p = Buffer.from(JSON.stringify({ uid, exp: Date.now() + 60_000 })).toString("base64url");
  return `${p}.${createHmac("sha256", secret).update(p).digest("base64url")}`;
};
const req = (path, { method = "GET", ip = "1.1.1.1", cookie, headers = {}, body } = {}) =>
  new NextRequest(`http://x${path}`, { method, body, duplex: body ? "half" : undefined, headers: { "x-real-ip": ip, ...(cookie ? { cookie: `trg-session=${cookie}` } : {}), ...headers } });
/** How many of `n` requests are let through. */
const passed = async (n, path, opts) => { let ok = 0; for (let i = 0; i < n; i++) if (!(await guard(req(path, typeof opts === "function" ? opts(i) : opts)))) ok++; return ok; };

test("the visitor is the address the CDN saw, never the one a sender wrote", () => {
  const ip = (h) => clientIp(new Headers(h));
  assert.equal(ip({ "x-real-ip": "5.5.5.5", "x-forwarded-for": "9.9.9.9, 5.5.5.5" }), "5.5.5.5");
  assert.equal(ip({ "x-forwarded-for": "9.9.9.9, 5.5.5.5" }), "5.5.5.5");
  assert.equal(ip({}), "local");
  assert.equal(ip({ "x-real-ip": "2a02:4780:46:0fe9:1::5" }), ip({ "x-real-ip": "2a02:4780:46:fe9:ffff:1:2:3" }));
  assert.notEqual(ip({ "x-real-ip": "2a02:4780:46:1::5" }), ip({ "x-real-ip": "2a02:4780:46:2::5" }));
  assert.equal(ip({ "x-real-ip": "2a02::1" }), "2a02:0:0:0::/64");
});

test("too many requests get 429 with a waiting time, and changing X-Forwarded-For doesn't help", async () => {
  const opts = (i) => ({ ip: "2.0.0.1", headers: { "x-forwarded-for": `10.0.${i >> 8}.${i & 255}, 2.0.0.1` } });
  assert.equal(await passed(320, "/api/products", opts), 300);
  const r = await guard(req("/api/categories", { ip: "2.0.0.1" }));
  assert.equal(r.status, 429); assert.deepEqual(await r.json(), { error: "rate_limited" });
  assert.ok(Number(r.headers.get("retry-after")) >= 1); assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal(await guard(req("/api/products", { ip: "2.0.0.2" })), null);
});

test("customers on one shared IP are counted one by one; a forged session is not", async () => {
  assert.equal(await passed(70, "/api/inbox", { method: "POST", ip: "3.0.0.1", cookie: session("u_a") }), 60);
  assert.equal(await guard(req("/api/inbox", { method: "POST", ip: "3.0.0.1", cookie: session("u_b") })), null);
  assert.equal(await passed(70, "/api/inbox", (i) => ({ method: "POST", ip: "3.0.0.9", cookie: session(`u_${i}`, "wrong") })), 60);
});

test("each kind of request has its own limit", async () => {
  assert.equal(await passed(15, "/api/orders/TRG-1/pay", { method: "POST", ip: "4.0.0.1" }), 10);
  assert.equal(await passed(25, "/api/orders/TRG-1/receipt", { ip: "4.0.0.1" }), 20);
  assert.equal(await guard(req("/api/orders/TRG-1", { ip: "4.0.0.1" })), null);
  assert.equal(ruleFor("GET", "/product/x"), null);
  assert.equal(ruleFor("GET", "/api/uploads/products/a.webp"), null);
  assert.equal(ruleFor("POST", "/api/a-new-route").max, 60);
});

test("bodies over the limit get 413, whether or not their size is stated", async () => {
  const post = (n, headers = {}, path = "/api/contact") => guard(req(path, { method: "POST", ip: `6.0.0.${Math.floor(Math.random() * 250)}`, headers, body: new Uint8Array(n) }));
  const KB = 1024;
  assert.equal(await post(64 * KB), null);
  assert.equal((await post(64 * KB + 1)).status, 413);
  assert.equal((await post(10, { "content-length": String(65 * KB) })).status, 413);
  assert.equal((await post(10, { "content-length": "abc" })).status, 413);
  assert.equal(await post(375 * KB, {}, "/api/voice-search"), null);
  assert.equal((await post(2 * KB * KB, {}, "/signin")).status, 413);
  assert.equal(maxBody("/suntech/inventory/p1"), 10 * KB * KB);
});
