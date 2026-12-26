import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { fork } from "node:child_process";
import path from "node:path";
import { NextRequest } from "next/server";

const DIR = process.env.DATA_DIR, FILE = path.join(DIR, "scheduled-messages.json"), LOCK = `${FILE}.lock`;
fake.files = true; // no database: accounts and messages are JSON files
const { cancelScheduled, deliverDue, listScheduled, schedule } = await import("@/lib/scheduled");
const by = { id: "s1", name: "Staff" };
const book = (at, body = "Hello") => schedule({ target: { kind: "customer", userId: "u_1" }, body, sendAt: new Date(at), by });
const inbox = async () => { const v = JSON.parse(await fs.readFile(path.join(DIR, "messages.json"), "utf8").catch(() => "[]")); return JSON.stringify(v); };
const times = (text, word) => text.split(word).length - 1;

if (process.argv[2] === "copy") { // another copy of the app, started by the test below
  process.on("message", async () => {
    const t = Date.now();
    await Promise.all([deliverDue(), schedule({ target: { kind: "customer", userId: "u_1" }, body: `new-${process.pid}`, sendAt: new Date(Date.now() + 3600_000), by })]);
    process.send(Date.now() - t); process.disconnect();
  });
  process.send("ready");
} else {
  beforeEach(async () => {
    for (const f of [FILE, LOCK, path.join(DIR, "messages.json")]) await fs.rm(f, { force: true });
    await fs.writeFile(path.join(DIR, "users.json"), JSON.stringify([{ id: "u_1", name: "Ama Test", email: "a@b.co", phone: "", passwordHash: "", createdAt: "2026-01-01" }]));
  });

  test("a due message goes out once; a later one waits", async () => {
    await book(Date.now() - 1000, "due-now"); await book(Date.now() + 3600_000, "for-later");
    assert.equal(await deliverDue(), 1); assert.equal(await deliverDue(), 0);
    const text = await inbox();
    assert.equal(times(text, "due-now"), 1); assert.equal(times(text, "for-later"), 0);
    assert.deepEqual((await listScheduled()).map((s) => s.status), ["scheduled", "sent"]);
  });

  test("a group message reaches the customers in the group", async () => {
    await schedule({ target: { kind: "group", audience: "all", skipOptedOut: false }, title: "Merry Christmas", body: "From all of us", sendAt: new Date(Date.now() - 1000), by });
    assert.equal(await deliverDue(), 1);
    const [s] = await listScheduled();
    assert.deepEqual([s.status, s.sent, s.error], ["sent", 1, undefined]);
    assert.equal(times(await inbox(), "From all of us"), 1);
  });

  test("a cancelled message is never sent", async () => {
    const s = await book(Date.now() - 1000);
    assert.ok(await cancelScheduled(s.id, "Staff"));
    assert.equal(await deliverDue(), 0);
  });

  test("more than a day late: not sent, and staff are told", async () => {
    await book(Date.now() - 25 * 3600_000, "old-offer"); await book(Date.now() - 23 * 3600_000, "yesterday");
    assert.equal(await deliverDue(), 1);
    assert.equal(times(await inbox(), "old-offer"), 0);
    assert.match((await listScheduled((s) => s.body === "old-offer"))[0].error, /more than a day late/);
  });

  test("nothing due: the file isn't rewritten", async () => {
    await book(Date.now() + 3600_000);
    const before = (await fs.stat(FILE)).mtimeMs;
    await new Promise((r) => setTimeout(r, 30));
    await deliverDue();
    assert.equal((await fs.stat(FILE)).mtimeMs, before);
  });

  test("a damaged file is left alone, never replaced by an empty list", async () => {
    await fs.writeFile(FILE, '[{"id":"sch_1"');
    await assert.rejects(deliverDue()); await assert.rejects(book(Date.now() + 3600_000));
    assert.equal(await fs.readFile(FILE, "utf8"), '[{"id":"sch_1"');
    await assert.rejects(fs.stat(LOCK));
  });

  test("a lock left by a stopped copy is removed", async () => {
    await fs.writeFile(LOCK, ""); const old = new Date(Date.now() - 60_000); await fs.utimes(LOCK, old, old);
    await book(Date.now() + 3600_000);
    assert.equal((await listScheduled()).length, 1);
  });

  test("four copies of the app at once: each message is sent once and no booking is lost", async () => {
    for (let i = 0; i < 5; i++) await book(Date.now() - 1000, `due-${i}`);
    const copies = Array.from({ length: 4 }, () => fork(new URL(import.meta.url), ["copy"], { env: { ...process.env, TEST_DATA_DIR: DIR }, execArgv: ["--import", new URL("./setup.mjs", import.meta.url).href] }));
    const next = (c) => new Promise((ok, no) => { c.once("message", ok); c.once("error", no); c.once("exit", (code) => code && no(new Error(`copy stopped: ${code}`))); });
    await Promise.all(copies.map(next));
    const done = copies.map(next); copies.forEach((c) => c.send("go")); console.log("each copy took (ms):", await Promise.all(done));
    const all = await listScheduled();
    assert.equal(all.filter((s) => s.status === "sent" && s.sent === 1).length, 5);
    assert.equal(all.filter((s) => s.body.startsWith("new-")).length, 4);
  });

  test("the cron address needs no key, says nothing about messages, and refuses a wrong key", async () => {
    process.env.ADMIN_KEY = "right-key";
    const { POST } = await import("@/app/api/admin/cron/scheduled/route");
    const call = (ip, headers = {}) => POST(new NextRequest("http://x/api/admin/cron/scheduled", { method: "POST", headers: { "x-real-ip": ip, ...headers } }));
    await book(Date.now() - 1000);
    const r = await call("1.0.0.1"); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
    assert.equal((await listScheduled())[0].status, "sent");
    assert.equal((await call("1.0.0.1", { "x-admin-key": "wrong" })).status, 403);
    assert.deepEqual(await (await call("1.0.0.1", { "x-admin-key": "right-key" })).json(), { sent: 0 });
    let last; for (let i = 0; i < 25; i++) last = await call("1.0.0.2");
    assert.equal(last.status, 429); assert.equal((await call("1.0.0.1")).status, 200);
  });
}
