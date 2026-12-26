// Lets Node's own test runner load the site's TypeScript: "@/..." paths, missing extensions, and stand-ins for the parts
// that need a real request, database or AI. Data goes to a throwaway folder, never the shop's own.
import { registerHooks } from "node:module";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shared = process.env.TEST_DATA_DIR; // set by a test that starts a second copy of the app on the same folder
process.env.DATA_DIR = shared ?? mkdtempSync(path.join(tmpdir(), "trg-test-"));
process.env.AUTH_SECRET = "test-secret";
if (!shared) process.on("exit", () => rmSync(process.env.DATA_DIR, { recursive: true, force: true }));

/** Tests set these: the cookies sent, the fake database (files: true before importing the site's code uses JSON files instead), and how often the AI check ran. */
globalThis.fake = { cookies: {}, headers: {}, sb: null, resumed: 0 };

const js = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  "server-only": js(""),
  "next/navigation": js(`export const redirect = (to) => { throw new Error("redirect " + to); };`),
  "next/cache": js("export const revalidatePath = () => {};"),
  "next/headers": js(`
    export const cookies = async () => ({ get: (n) => (n in fake.cookies ? { value: fake.cookies[n] } : undefined), set() {}, delete() {} });
    export const headers = async () => new Headers(fake.headers);`),
};
const files = {
  "lib/supabase.ts": js(`
    export const sb = fake.files ? null : new Proxy({}, { get: (_, k) => fake.sb[k] });
    export const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };`),
  "lib/ai/tools.ts": js("export const TOOLS = [], runTool = null, searchProducts = null, trackOrder = null;"),
  "lib/ai/prompt.ts": js("export const systemPrompt = () => \"\";"),
  "lib/ai/inboxAgent.ts": js(`export const resumeStale = async () => { fake.resumed++; return null; };`),
  "lib/push.ts": js(`export const pushForMessage = () => null; export const sendPush = async () => {}; export const appDevices = async () => new Map(); export const staffKey = (id) => "staff:" + id; export const removeAllPushTokens = async (k) => { (fake.forgotten ??= []).push(k); }; export const pushConfigured = () => true; export const sendStaffPush = async (ids, c) => { (fake.staffPushes ??= []).push({ ids, ...c }); };`),
  "lib/db.ts": js(`export const listOrders = async () => fake.orders ?? []; export const getCatalogue = async () => ({ products: await (await import("@/lib/inventory")).readLocalProducts(), source: "json" });`),
};

registerHooks({
  resolve(spec, ctx, next) {
    if (stubs[spec]) return { url: stubs[spec], shortCircuit: true };
    if (spec === "next/server") return next("next/server.js", ctx);
    const base = spec.startsWith("@/") ? path.join(root, spec.slice(2))
      : spec.startsWith(".") && ctx.parentURL?.startsWith("file:") && !ctx.parentURL.includes("node_modules") ? path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec) : null;
    const file = base && [base, `${base}.ts`].find((f) => path.extname(f) && existsSync(f));
    if (!file) return next(spec, ctx);
    if (file.endsWith(".json")) return { url: js(`export default ${readFileSync(file, "utf8")}`), shortCircuit: true };
    const stub = files[path.relative(root, file).replaceAll("\\", "/")];
    return stub ? { url: stub, shortCircuit: true } : { url: pathToFileURL(file).href, format: file.endsWith(".ts") ? "module-typescript" : undefined, shortCircuit: true };
  },
});
