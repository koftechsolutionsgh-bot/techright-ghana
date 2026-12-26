import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
fake.files = true;
const { createStaff, updateStaff, getStaff, hashPassword } = await import("@/lib/admin/staff");
const { currentCode, generateSecret } = await import("@/lib/admin/totp");
const { issueAppToken, issueTicket, staffRoute } = await import("@/lib/admin/appSession");
const { listAudit } = await import("@/lib/admin/audit");
const login = await import("@/app/api/staff/login/route");
const code = await import("@/app/api/staff/code/route");
const me = await import("@/app/api/staff/me/route");
const team = await import("@/app/api/staff/team/route");
const teamOne = await import("@/app/api/staff/team/[id]/route");
const security = await import("@/app/api/staff/security/route");
const alerts = await import("@/lib/staffAlerts");

const PW = "correct-horse-1";
let n = 0;
const person = async (role, over = {}) => {
  const s = await createStaff({ name: `P${++n}`, email: `p${n}@x.test`, role, password: PW });
  return updateStaff(s.id, { totpSecret: generateSecret(), totpEnabled: true, ...over });
};
const call = async (fn, { token, body, method = body ? "POST" : "GET", ip = `9.0.0.${n}`, params = {}, headers = {}, url = "http://x/api/staff/x" } = {}) => {
  const r = await fn(new NextRequest(url, { method, body: body && JSON.stringify(body), headers: { "x-real-ip": ip, ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers } }), { params: Promise.resolve(params) });
  return { status: r.status, ...(await r.json()) };
};

test("sign-in needs the password, then the code; the password alone opens nothing", async () => {
  const s = await person("support");
  assert.equal((await call(login.POST, { body: { email: s.email, password: "wrong" } })).status, 401);
  const one = await call(login.POST, { body: { email: s.email.toUpperCase(), password: PW } });
  assert.equal(one.status, 200); assert.equal(one.setup, undefined, "the 2FA key is never sent once it is set up");
  assert.equal((await call(me.GET, { token: one.ticket })).status, 401);
  assert.equal((await call(code.POST, { body: { ticket: one.ticket, code: "000000" } })).error, "code");
  const two = await call(code.POST, { body: { ticket: one.ticket, code: currentCode(s.totpSecret) } });
  const who = await call(me.GET, { token: two.token });
  assert.equal(who.email, s.email); assert.ok(who.perms.includes("messages.reply")); assert.ok(!JSON.stringify(who).includes(s.passwordHash));
  assert.equal((await call(code.POST, { body: { ticket: two.token, code: currentCode(s.totpSecret) } })).error, "expired", "an app token is not a ticket");
});

test("a new worker sets up 2FA at first sign-in", async () => {
  const s = await person("support", { totpSecret: null, totpEnabled: false });
  const one = await call(login.POST, { body: { email: s.email, password: PW } });
  assert.match(one.setup.key, /^[A-Z2-7]{32}$/);
  assert.equal((await call(code.POST, { body: { ticket: one.ticket, code: currentCode(one.setup.key) } })).status, 200);
  assert.equal((await getStaff(s.id)).totpEnabled, true);
});

test("guessing is stopped, for the password and the code", async () => {
  const s = await person("support");
  for (let i = 0; i < 6; i++) await call(login.POST, { body: { email: s.email, password: "nope" } });
  assert.equal((await call(login.POST, { body: { email: s.email, password: PW } })).status, 429);
  const t = await person("support"), ticket = await issueTicket(t);
  for (let i = 0; i < 6; i++) await call(code.POST, { body: { ticket, code: "000000" } });
  assert.equal((await call(code.POST, { body: { ticket, code: currentCode(t.totpSecret) } })).status, 429);
});

test("forged, altered and missing tokens are refused, and the website's cookie is not enough", async () => {
  const s = await person("owner"), good = await issueAppToken(s), [p, sig] = good.split(".");
  const other = Buffer.from(JSON.stringify({ sid: (await person("support")).id, exp: Date.now() + 1e9 })).toString("base64url");
  const old = Buffer.from(JSON.stringify({ sid: s.id, exp: Date.now() - 1 })).toString("base64url");
  for (const token of [undefined, "x", `${p}.`, `${other}.${sig}`, `${old}.${sig}`, `${p}.${sig}.x`, `${p}.${sig.slice(0, -2)}AA`]) assert.equal((await call(me.GET, { token })).status, 401, String(token));
  assert.equal((await call(me.GET, { headers: { cookie: `trg-staff=${good}` } })).status, 401);
  assert.equal((await call(me.GET, { token: good })).status, 200);
});

test("deactivating, or resetting the password or 2FA, signs the phone out at once", async () => {
  for (const change of [{ active: false }, { passwordHash: hashPassword("another-pass-1") }, { totpSecret: null, totpEnabled: false }]) {
    const s = await person("support"), token = await issueAppToken(s);
    assert.equal((await call(me.GET, { token })).status, 200);
    fake.forgotten = [];
    await updateStaff(s.id, { lastLoginAt: new Date().toISOString() });
    assert.deepEqual(fake.forgotten, [], "an ordinary change keeps the phone");
    await updateStaff(s.id, change);
    assert.equal((await call(me.GET, { token })).status, 401);
    assert.deepEqual(fake.forgotten, [`staff:${s.id}`], "and its alerts stop");
  }
});

test("each role only reaches what it may", async () => {
  const support = await issueAppToken(await person("support")), boss = await person("owner"), owner = await issueAppToken(boss);
  for (const r of [security.GET, team.GET]) { assert.equal((await call(r, { token: support })).status, 403); assert.equal((await call(r, { token: owner })).status, 200); }
  assert.equal((await call(team.POST, { token: support, body: { name: "Evil", email: "e@x.test", role: "owner" } })).status, 403);
  assert.equal((await call(teamOne.POST, { token: support, params: { id: boss.id }, body: { op: "deactivate" } })).status, 403);
  const paid = staffRoute("orders.markpaid", async () => ({ reached: true }));
  assert.equal((await call(paid, { token: support, body: {} })).status, 403);
  assert.equal((await call(paid, { token: await issueAppToken(await person("finance")), body: {} })).reached, true);
});

test("the owner adds a worker, who can then sign in; secrets are not listed; it is all in the audit log", async () => {
  const boss = await person("owner"), token = await issueAppToken(boss);
  const made = await call(team.POST, { token, body: { name: "New Worker", email: "new@x.test", role: "support" } });
  assert.equal((await call(login.POST, { body: { email: "new@x.test", password: made.password } })).status, 200);
  const list = await call(team.GET, { token });
  assert.ok(!/passwordHash|totpSecret/.test(JSON.stringify(list)));
  assert.equal((await call(teamOne.POST, { token, params: { id: boss.id }, body: { op: "deactivate" } })).status, 409, "not your own account");
  const id = list.team.find((s) => s.email === "new@x.test").id;
  assert.equal((await call(teamOne.POST, { token, params: { id }, body: { op: "delete" } })).status, 409, "a delete must be confirmed");
  assert.equal((await call(teamOne.POST, { token, params: { id }, body: { op: "deactivate" } })).status, 200);
  assert.equal((await call(login.POST, { body: { email: "new@x.test", password: made.password } })).status, 401);
  const log = (await listAudit()).filter((a) => a.targetId === id).map((a) => a.action);
  for (const a of ["staff.create", "staff.login", "staff.deactivate"]) assert.ok(log.includes(a), a);
});

test("alerts reach active staff whose role covers them, and nobody else", async () => {
  const support = await person("support"), stock = await person("inventory"), gone = await person("support", { active: false });
  fake.staffPushes = [];
  await alerts.alertNewOrder({ id: "TRG-1", total: 4500, status: "placed", paymentStatus: "pending", payment: { method: "pod" }, customer: { name: "Ama", city: "Accra" }, lines: [{ qty: 1, name: "HP Laptop" }, { qty: 2, name: "Mouse" }] });
  const [p] = fake.staffPushes;
  assert.ok(p.ids.includes(support.id)); assert.ok(!p.ids.includes(stock.id)); assert.ok(!p.ids.includes(gone.id));
  assert.equal(p.payload, "order:TRG-1"); assert.match(p.body, /Ama, Accra: 1 × HP Laptop and 1 more\. Pay on delivery\./);
});

test("a customer's message alerts staff; the assistant's ordinary replies and staff replies don't", async () => {
  await person("support");
  const { sendSupport } = await import("@/lib/inbox");
  const settle = () => new Promise((r) => setTimeout(r, 300));
  fake.staffPushes = [];
  await sendSupport("u_1", "Is the HP in stock?"); await settle();
  await sendSupport("u_1", "Yes it is", "in", { by: "ai" }); await sendSupport("u_1", "Hello", "in", { by: "staff" }); await settle();
  assert.deepEqual(fake.staffPushes.map((p) => p.body), ["Is the HP in stock?"]);
  await sendSupport("u_1", "Passing you to the team", "in", { by: "ai", needsHuman: true }); await settle();
  assert.match(fake.staffPushes[1].title, /needs the team/); assert.equal(fake.staffPushes[1].payload, "chat:u_1");
});
