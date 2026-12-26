import test, { beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { retryAfterMs, startPolling } from "@/lib/poll";

const EVERY = 30_000;
let page, calls, result, poll;
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
/** Moves the clock on in one-second steps, letting each check finish. */
const pass = async (s) => { for (let i = 0; i < s; i++) { mock.timers.tick(1000); await flush(); } };
const start = (run) => { poll = startPolling({ every: EVERY, page, run: run ?? (async () => { calls++; if (result === "throw") throw new Error("network"); return result; }) }); return flush(); };
const show = (visible) => { page.hidden = !visible; page.dispatchEvent(new Event("visibilitychange")); return flush(); };

beforeEach(() => { mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 }); page = new EventTarget(); page.hidden = false; calls = 0; result = "ok"; });
afterEach(() => { poll.stop(); mock.timers.reset(); });

test("checks at once, then every 30 seconds", async () => {
  await start();
  assert.equal(calls, 1);
  await pass(90);
  assert.equal(calls, 4);
});

test("sends nothing while hidden and checks on return", async () => {
  await start();
  await show(false);
  await pass(3600);
  assert.equal(calls, 1);
  await show(true);
  assert.equal(calls, 2);
});

test("a page opened in the background waits until it is seen", async () => {
  page.hidden = true;
  await start();
  await pass(120);
  assert.equal(calls, 0);
  await show(true);
  assert.equal(calls, 1);
});

test("now: false waits for the first check, also when the page is hidden and shown", async () => {
  poll = startPolling({ every: EVERY, now: false, page, run: async () => { calls++; return "ok"; } });
  await flush();
  await show(false); await show(true);
  await pass(29);
  assert.equal(calls, 0);
  await pass(1);
  assert.equal(calls, 1);
});

test("flicking between tabs doesn't add requests", async () => {
  await start();
  for (let i = 0; i < 20; i++) { await show(false); await show(true); }
  assert.equal(calls, 1);
  await pass(30);
  assert.equal(calls, 2);
});

test("failures back off to 5 minutes, and recovery goes back to normal", async () => {
  for (const bad of ["throw", { retryAfterMs: 0 }]) {
    calls = 0; result = bad;
    await start();
    await pass(3600);
    assert.ok(calls >= 10 && calls <= 16, `${calls} calls in an hour (120 without back-off)`);
    result = "ok";
    await pass(360);
    calls = 0;
    await pass(60);
    assert.equal(calls, 2);
    poll.stop();
  }
});

test("waits as long as the server's Retry-After asks, even if the tab is reopened", async () => {
  result = { retryAfterMs: 600_000 };
  await start();
  await pass(300);
  await show(false); await show(true);
  poll.refresh(); await flush();
  await pass(299);
  assert.equal(calls, 1);
  await pass(2);
  assert.equal(calls, 2);
});

test("signed out: stops until the customer comes back to the tab", async () => {
  result = "stop";
  await start();
  await pass(3600);
  poll.refresh(); await flush();
  assert.equal(calls, 1);
  await show(false); await show(true);
  assert.equal(calls, 2);
  await pass(3600);
  assert.equal(calls, 2);
});

test("one request at a time; refreshes during it become a single follow-up", async () => {
  const waiting = [];
  await start(() => { calls++; return new Promise((r) => waiting.push(r)); });
  for (let i = 0; i < 10; i++) poll.refresh();
  assert.equal(calls, 1);
  waiting[0]("ok"); await flush();
  assert.equal(calls, 2);
  waiting[1]("ok"); await flush();
  assert.equal(calls, 2);
});

test("a request that hangs is given up after 15 seconds and counts as a failure", async () => {
  await start((signal) => { calls++; return new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("aborted")))); });
  await pass(40);
  assert.equal(calls, 1);
  await pass(60);
  assert.equal(calls, 2);
});

test("stop cancels the request in flight and everything after it", async () => {
  let signal;
  await start((s) => { calls++; signal = s; return new Promise(() => {}); });
  poll.stop();
  assert.ok(signal.aborted);
  await show(false); await show(true);
  await pass(600);
  assert.equal(calls, 1);
});

test("Retry-After is read in seconds, capped at an hour", () => {
  const h = (v) => retryAfterMs(new Headers(v ? { "retry-after": v } : {}));
  assert.deepEqual([h("30"), h("999999"), h("soon"), h("-5"), h()], [30_000, 3_600_000, 0, 0, 0]);
});
