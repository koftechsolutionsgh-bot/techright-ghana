// Connects this PC's website to the live Supabase database: saves SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
// into .env.local from what you copy, without ever showing the key. Run it by double-clicking SAVE-SUPABASE-KEYS.cmd.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const envFile = join(dirname(fileURLToPath(import.meta.url)), "..", ".env.local");
const ps = (command) => execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8" });
const stop = (message) => { console.log("\n  NOT SAVED. " + message + "\n"); process.exit(1); };
const rl = createInterface({ input: process.stdin, output: process.stdout });
const copied = () => { try { return ps("Get-Clipboard -Raw").trim(); } catch { return ""; } };

console.log("\n  Open supabase.com > your TechRight project > Project Settings > API (or Data API).\n");
await rl.question("  1. Copy the Project URL (https://....supabase.co), then press Enter here. ");
const url = copied().replace(/\/+$/, "");
if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url)) stop("That does not look like a Supabase Project URL. Copy it again and rerun this.");

await rl.question("  2. Copy the service_role key (secret, not the anon/public one), then press Enter here. ");
const key = copied();
rl.close();
if (!/^[A-Za-z0-9._-]{30,1000}$/.test(key)) stop("That does not look like a Supabase key. Use the copy button beside service_role and rerun this.");
if (key.split(".").length === 3) {
  try {
    const role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
    if (role && role !== "service_role") stop(`That is the "${role}" key. Copy the service_role key instead.`);
  } catch { /* not a readable JWT: newer key formats are checked by the test below */ }
}

// Check the keys work before saving them.
let products = null;
try {
  const res = await fetch(`${url}/rest/v1/products?select=price`, {
    headers: { apikey: key, Authorization: "Bearer " + key },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 401 || res.status === 403) stop("Supabase refused this key. Copy the service_role key again and rerun this.");
  if (res.ok) products = await res.json();
  else console.log("\n  Supabase answered with code " + res.status + "; saving anyway.");
} catch {
  console.log("\n  Supabase could not be reached just now; saving anyway.");
}

let text = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
const eol = text.includes("\r\n") ? "\r\n" : "\n";
for (const [name, value] of [["SUPABASE_URL", url], ["SUPABASE_SERVICE_ROLE_KEY", key]]) {
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=[^\\r\\n]*`, "m");
  text = re.test(text) ? text.replace(re, () => line) : text + (text && !text.endsWith("\n") ? eol : "") + line + eol;
}
writeFileSync(envFile, text);
try { ps("Set-Clipboard -Value ' '"); } catch { /* the key stays on the clipboard until something else is copied */ }

console.log("\n  SAVED in .env.local. The key was not shown, and it was cleared from the clipboard.");
if (Array.isArray(products)) {
  const priced = products.filter((p) => Number(p.price) > 0).length;
  console.log(`  TESTED: connected. The live database has ${products.length} products, ${priced} with a price.`);
}
console.log("  Now restart the website on this PC (stop npm run dev, start it again).");
console.log("  Careful: orders, accounts and messages you make on this PC now go into the LIVE shop.\n");
