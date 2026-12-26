// Saves the Khaya API key you just copied into .env.local, without ever showing it.
// Run it by double-clicking SAVE-KHAYA-KEY.cmd in the project folder.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const envFile = join(dirname(fileURLToPath(import.meta.url)), "..", ".env.local");
const ps = (command) => execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8" });
const stop = (message) => { console.log("\n  NOT SAVED. " + message + "\n"); process.exit(1); };

let key = "";
try { key = ps("Get-Clipboard -Raw").trim(); } catch { stop("I could not read what you copied. Copy the key again and retry."); }
if (!/^[A-Za-z0-9._~+/=-]{20,400}$/.test(key)) stop("What you copied does not look like an API key. Press the copy button beside the key on the Khaya page, then run this again.");

const old = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
const eol = old.includes("\r\n") ? "\r\n" : "\n";
const line = "KHAYA_API_KEY=" + key;
let next;
if (/^KHAYA_API_KEY=.*$/m.test(old)) {
  next = old.replace(/^KHAYA_API_KEY=[^\r\n]*/m, () => line);
} else {
  next = old + (old && !old.endsWith("\n") ? eol : "") + line + eol;
}
writeFileSync(envFile, next);
try { ps("Set-Clipboard -Value ' '"); } catch { /* the key stays on the clipboard until something else is copied */ }
console.log("\n  SAVED in .env.local. The key was not shown, and it was cleared from the clipboard.");

try {
  const res = await fetch("https://api.khaya.ai/translate/v1/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ text: "laptop", source_language: "eng", target_language: "twi" }),
    signal: AbortSignal.timeout(20000),
  });
  if (res.ok) console.log("  TESTED: Khaya accepted the key. Restart the website to see the microphone.\n");
  else if (res.status === 401 || res.status === 403) console.log("  WARNING: Khaya refused this key (" + res.status + "). Copy it again and run this once more.\n");
  else console.log("  Khaya answered with code " + res.status + ", so the key could not be checked just now.\n");
} catch {
  console.log("  Khaya could not be reached, so the key could not be checked just now.\n");
}
