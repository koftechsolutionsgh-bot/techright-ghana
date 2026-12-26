import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import { addresses, detect, systemOf } from "@/lib/security/detect";
import { noteFailure, securityReport, watch } from "@/lib/security/log";
import { HOST_REPORTS, hostReportsSince } from "@/lib/security/hostReports";
import { ALL_PERMS, OWNER_ONLY, cleanPerms } from "@/lib/admin/perms";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const h = (ip, ua = CHROME) => new Headers({ "x-forwarded-for": ip, "user-agent": ua });

test("attacks are recognised", () => {
  for (const [p, q, re] of [
    ["/.env", "", /secret/], ["/.git/config", "", /secret/], ["/wp-login.php", "", /WordPress/], ["/db.sql", "", /backup/], ["/phpmyadmin/", "", /panel/], ["/x.php", "", /scripts/],
    ["/search", "?q=1%27%20OR%201=1--", /SQL/], ["/search", "?q=1+union+select+1", /SQL/], ["/search", "?q=%253Cscript%253Ealert(1)", /XSS/],
    ["/a/..%2f..%2fetc/passwd", "", /files/], ["/", "?x=${jndi:ldap://e}", /commands/],
  ]) assert.match(detect(p, q, CHROME)?.what ?? "none", re, p + q);
  assert.match(detect("/", "", "sqlmap/1.8").what, /tool/);
});

test("ordinary shopping, search engines and the app are not listed", () => {
  for (const [p, q] of [["/", ""], ["/product/hp-250-g10", ""], ["/search", "?q=dell+15%22+and+16gb"], ["/search", "?q=men's+or+women's+bag"], ["/search", "?q=100%"], ["/search", "?q=select+union+cable"], ["/search", "?q=usb;+sh"], ["/department/laptops", "?sort=price&_rsc=ab"], ["/.well-known/mcp/server-card.json", ""], ["/wp-content/uploads/a.jpg", ""], ["/products/hp-15.jpg", ""], ["/signin", "?next=/account"], ["/suntech/security", "?days=7&show=ai"]])
    assert.equal(detect(p, q, CHROME), null, p + q);
  for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Dart/3.5 (dart:io)", ""]) assert.equal(detect("/", "", ua), null);
});

test("AI bots, systems and addresses", () => {
  assert.match(detect("/", "", "Mozilla/5.0; compatible; GPTBot/1.2; +https://openai.com/gptbot").what, /OpenAI/);
  assert.deepEqual(systemOf(CHROME), { system: "Windows 10 or 11", program: "Chrome 140", device: "Computer" });
  assert.deepEqual(systemOf("Mozilla/5.0 (Linux; Android 14; SM-A15) AppleWebKit/537.36 Chrome/139.0 Mobile Safari/537.36"), { system: "Android 14", program: "Chrome 139", device: "Phone" });
  assert.equal(systemOf("python-requests/2.32").device, "Program or server");
  assert.deepEqual(addresses(h("1.2.3.4, 9.9.9.9:443, 5.6.7.8")), { ip: "5.6.7.8", via: ["1.2.3.4", "9.9.9.9"] });
  assert.equal(addresses(h("<script>")).ip, "unknown");
});

test("a private query value is never kept", () => {
  assert.equal(detect("/", "?bypass=k<script>x", CHROME).path, "/?bypass=…");
});

test("hits are counted, saved, grouped by IP, and old days are deleted", async () => {
  const dir = path.join(process.env.DATA_DIR, "security");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "2020-01-01.jsonl"), "{}\n");
  for (let i = 0; i < 3; i++) watch(h("9.9.9.9"), "/.env", "");
  watch(h("9.9.9.9"), "/", "");
  watch(h("8.8.4.4", "GPTBot/1.2"), "/about", "");
  noteFailure(h("9.9.9.9"), "staffLogin", "/suntech/login");
  await new Promise((r) => setTimeout(r, 5600));
  const r = await securityReport(1);
  assert.deepEqual([r.attackers, r.attacks, r.highRisk, r.aiBots, r.aiVisits], [1, 4, 1, 1, 1]);
  const a = r.visitors.find((v) => v.kind === "attack");
  assert.equal(a.ip, "9.9.9.9"); assert.equal(a.system, "Windows 10 or 11"); assert.equal(a.what[0].count, 3);
  assert.deepEqual((await fs.readdir(dir)).length, 1);
});

test("only the owner can hold the permission", () => {
  assert.ok(ALL_PERMS.includes("security.view") && OWNER_ONLY.includes("security.view"));
  assert.deepEqual(cleanPerms(["security.view", "audit.view"]), ["audit.view"]);
});

test("Hostinger reports drop out once the chosen period has passed", () => {
  const r = HOST_REPORTS.find((x) => x.id === "2026-12-26-flood"), end = Date.parse(r.end);
  assert.ok(Date.parse(r.start) < end);
  assert.ok(hostReportsSince(end - 1).includes(r));
  assert.ok(!hostReportsSince(end + 1).includes(r));
});
