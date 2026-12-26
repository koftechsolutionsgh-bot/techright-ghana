import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/inbox/unread/route";
import { getCurrentUser } from "@/lib/auth";

const session = (uid, exp = Date.now() + 60_000) => {
  const p = Buffer.from(JSON.stringify({ uid, exp })).toString("base64url");
  return `${p}.${createHmac("sha256", "test-secret").update(p).digest("base64url")}`;
};
const ask = (ip = "1.1.1.1") => GET(new NextRequest("http://x/api/inbox/unread", { headers: { "x-forwarded-for": ip } }));

/** A database with one customer per id and `unread` messages; counts its queries. */
function db({ unread = 3, users = true, failOn } = {}) {
  const d = { queries: 0, from(table) {
    d.queries++;
    const error = failOn === table ? { message: "down" } : null;
    const q = { select: () => q, eq: (k, v) => { if (k === "id") q.id = v; return q; },
      maybeSingle: async () => ({ error, data: users && !error ? { id: q.id, name: "Ama Test", email: "a@b.co", phone: "" } : null }),
      then: (res) => res({ error, count: error ? null : unread }) };
    return q;
  } };
  return d;
}
beforeEach(() => { fake.cookies = {}; fake.sb = db(); fake.resumed = 0; });

test("signed in: the unread count, never cached", async () => {
  fake.cookies = { "trg-session": session("u_ok") };
  const r = await ask();
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { count: 3 });
  assert.equal(r.headers.get("cache-control"), "no-store");
});

test("no session, a forged one and an expired one: 401 without touching the database", async () => {
  for (const c of [undefined, "x.y", `${session("u_a").split(".")[0]}.bad`, session("u_a", Date.now() - 1)]) {
    fake.cookies = c ? { "trg-session": c } : {};
    const r = await ask("2.2.2.2");
    assert.equal(r.status, 401);
    assert.deepEqual(await r.json(), { error: "auth_required" });
  }
  assert.equal(fake.sb.queries, 0);
});

test("a deleted account: 401", async () => {
  fake.sb = db({ users: false });
  fake.cookies = { "trg-session": session("u_gone") };
  assert.equal((await ask()).status, 401);
});

test("database down: 503, never 401 (the app would sign the customer out)", async (t) => {
  t.mock.method(console, "error", () => {});
  fake.cookies = { "trg-session": session("u_down") };
  for (const failOn of ["users", "messages"]) {
    fake.sb = db({ failOn });
    const r = await ask();
    assert.equal(r.status, 503);
    assert.ok(Number(r.headers.get("retry-after")) > 0);
  }
});

test("getCurrentUser still answers null when the database is down", async () => {
  fake.cookies = { "trg-session": session("u_down2") };
  assert.equal((await getCurrentUser()).id, "u_down2");
  fake.sb = db({ failOn: "users" });
  assert.equal(await getCurrentUser(), null);
});

test("a customer over the limit gets 429 with Retry-After and no database work; others are unaffected", async () => {
  fake.cookies = { "trg-session": session("u_flood") };
  for (let i = 0; i < 30; i++) assert.equal((await ask()).status, 200);
  const before = fake.sb.queries, r = await ask("9.9.9.9");
  assert.equal(r.status, 429);
  const wait = Number(r.headers.get("retry-after"));
  assert.ok(wait >= 1 && wait <= 60);
  assert.equal(fake.sb.queries, before);
  fake.cookies = { "trg-session": session("u_other") };
  assert.equal((await ask()).status, 200);
});

test("a signed-out flood is limited by IP, without blocking signed-in customers on that IP", async () => {
  for (let i = 0; i < 30; i++) assert.equal((await ask("3.3.3.3")).status, 401);
  assert.equal((await ask("3.3.3.3")).status, 429);
  fake.cookies = { "trg-session": session("u_shared") };
  assert.equal((await ask("3.3.3.3")).status, 200);
});

test("the unanswered-conversation check runs at most once a minute per customer", async () => {
  fake.cookies = { "trg-session": session("u_resume") };
  for (let i = 0; i < 5; i++) await ask();
  assert.equal(fake.resumed, 1);
});
