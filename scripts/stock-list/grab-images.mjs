// Downloads product pictures for the catalogue into public/products/<slug>.jpg (the shop matches photos to products by file name).
//
//   node scripts/stock-list/grab-images.mjs [--only t001,t002] [--sheet sheet.jpg]
//
// Reads scripts/stock-list/image-sources.json: { "<product id>": ["<product page or image URL>", ...] }.
// For each product it tries the URLs in order (for a page: its og:image / twitter:image / JSON-LD image), keeps the first
// picture that is at least 300px on its short side, trims the empty border, puts it on white and saves it as a 900px JPEG.
// Products that already have a picture are skipped unless --force is given. Never overwrites pictures staff uploaded in the admin.
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const OUT = path.join(root, "public", "products");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const val = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);

const products = JSON.parse(await readFile(path.join(root, "data", "products.json"), "utf8"));
const sources = JSON.parse(await readFile(path.join(here, "image-sources.json"), "utf8"));
const only = val("--only")?.split(",");
await mkdir(OUT, { recursive: true });

const exists = (f) => access(f).then(() => true, () => false);
async function get(url, asText) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: asText ? "text/html,*/*" : "image/*,*/*", "accept-language": "en" }, redirect: "follow", signal: ctl.signal });
    if (!r.ok) return null;
    return asText ? await r.text() : Buffer.from(await r.arrayBuffer());
  } catch { return null; } finally { clearTimeout(timer); }
}
const abs = (u, base) => { try { return new URL(u.replace(/&amp;/g, "&"), base).href; } catch { return null; } };

function imageUrlsFromHtml(html, base) {
  const out = [];
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["']?(?:og:image(?::secure_url)?|twitter:image(?::src)?)["']?[\s>][^>]*>/gi)) {
    const c = m[0].match(/content=["']([^"']+)["']/i); if (c) out.push(c[1]);
  }
  for (const m of html.matchAll(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/gi)) out.push(m[1]);
  for (const m of html.matchAll(/<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)["']/gi)) out.push(m[1]);
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (n) => { if (!n) return; if (Array.isArray(n)) return n.forEach(walk); if (typeof n === "object") { if (n.image) [].concat(n.image).forEach((i) => out.push(typeof i === "string" ? i : i?.url)); Object.values(n).forEach(walk); } };
      walk(JSON.parse(m[1]));
    } catch {}
  }
  // Pages without a usable social image: look for picture files whose address mentions the product (taken from the page address).
  const GENERIC = new Set(["https", "http", "www", "html", "shop", "products", "product", "shop", "store", "buy", "detail", "details", "page", "main", "index", "laptop", "laptops", "monitor", "printer", "mouse", "keyboard"]);
  const words = [...new Set(decodeURIComponent(new URL(base).pathname + new URL(base).search).toLowerCase().split(/[^a-z0-9]+/).filter((w) => ((w.length >= 4 && /\d/.test(w)) || w.length >= 7) && !GENERIC.has(w)))];
  if (words.length) {
    const seen = new Set();
    for (const m of html.matchAll(/(?:https?:)?\/\/[^"'\s)\\]+?\.(?:png|jpe?g|webp)(?:\?[^"'\s)\\]*)?|\/[^"'\s)\\]+?\.(?:png|jpe?g|webp)(?:\?[^"'\s)\\]*)?/gi)) {
      const u = m[0], low = u.toLowerCase();
      if (!seen.has(u) && words.some((w) => low.includes(w)) && !/thumb|icon|sprite|badge|swatch/.test(low)) { seen.add(u); out.push(u.startsWith("//") ? "https:" + u : u); }
      if (seen.size >= 6) break;
    }
  }
  // Dell's social-card crop (1200x630) is often a lifestyle banner; its gallery shot on a transparent background is cleaner.
  const dell = (u) => u.replace(/\?fmt=jpg&wid=1200&hei=630/, "?fmt=png-alpha&wid=1000&hei=1000&fit=constrain,1");
  return [...new Set(out.filter(Boolean).map((u) => abs(u, base)).filter(Boolean).map(dell).map((u) => u.replace(/(hp\.widen\.net\/[^?]+\?)w=573&h=430/, "$1w=900&h=900")))].filter((u) => !/logo|favicon|sprite|placeholder|icecat-large|default-?image|no-?image|banner|hero_|wcsstore/i.test(u));
}

async function normalise(buf) {
  let img = sharp(buf, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < 220 || Math.max(meta.width, meta.height) < 400) return null;
  img = img.flatten({ background: "#ffffff" });
  try { img = sharp(await img.trim({ background: "#ffffff", threshold: 12 }).toBuffer()); } catch {}
  const m2 = await img.metadata();
  if (!m2.width || !m2.height || Math.max(m2.width, m2.height) < 220) return null;
  const pad = Math.round(Math.max(m2.width, m2.height) * 0.06);
  return img.extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#ffffff" })
    .resize(900, 900, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

const cache = new Map(); // URL -> processed picture (or null), so variants that share a picture only download it once
function pictureFor(url) {
  if (!cache.has(url)) cache.set(url, fetchPicture(url));
  return cache.get(url);
}
async function fetchPicture(url) {
  let result = null;
  const direct = await get(url, false);
  const isImage = direct && direct.length > 2000 && (direct[0] === 0xff || direct[0] === 0x89 || direct.subarray(0, 4).toString() === "RIFF" || direct.subarray(0, 3).toString() === "GIF");
  if (isImage) result = await normalise(direct).catch(() => null);
  else {
    const html = direct ? direct.toString("utf8") : null;
    if (html) for (const u of imageUrlsFromHtml(html, url).slice(0, 10)) {
      const b = await get(u, false);
      if (b && b.length > 2000) { result = await normalise(b).catch(() => null); if (result) break; }
    }
  }
  return result;
}

const done = [], failed = [], skipped = [], noSource = [];
const todo = [];
for (const p of products) {
  if (only && !only.includes(p.id)) continue;
  const file = path.join(OUT, `${p.slug}.jpg`);
  if (!flag("--force") && await exists(file)) { skipped.push(p.id); continue; }
  if (!sources[p.id]?.length) { noSource.push(p.id); continue; }
  todo.push({ p, file, urls: sources[p.id] });
}
// A few products at a time; products that share a URL wait for the first download via the cache.
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < todo.length) {
    const { p, file, urls } = todo[next++];
    let ok = null;
    for (const u of urls) { const pic = await pictureFor(u); if (pic) { ok = u; await writeFile(file, pic); break; } }
    (ok ? done : failed).push(ok ? `${p.id} <- ${ok}` : p.id);
  }
}));
done.sort(); failed.sort();
console.log(`saved ${done.length}, already had ${skipped.length}, no source yet ${noSource.length}, all sources failed ${failed.length}`);
if (failed.length) console.log("failed:", failed.join(" "));
if (done.length && !flag("--quiet")) console.log(done.join("\n"));

// Contact sheet of the pictures just saved, so they can be checked by eye.
const sheet = val("--sheet");
if (sheet && done.length) {
  const ids = done.map((d) => d.split(" ")[0]);
  const cell = 220, cols = 6, rows = Math.ceil(ids.length / cols);
  const tiles = [];
  for (let i = 0; i < ids.length; i++) {
    const p = products.find((x) => x.id === ids[i]);
    const pic = await sharp(path.join(OUT, `${p.slug}.jpg`)).resize(cell - 8, cell - 34, { fit: "contain", background: "#fff" }).toBuffer();
    const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="26"><text x="4" y="18" font-size="14" font-family="Helvetica" fill="#000">${p.id} ${p.name.slice(0, 24).replace(/[<&]/g, " ")}</text></svg>`);
    tiles.push({ input: pic, left: (i % cols) * cell + 4, top: Math.floor(i / cols) * cell + 4 }, { input: label, left: (i % cols) * cell, top: Math.floor(i / cols) * cell + cell - 28 });
  }
  await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: "#e5e7eb" } }).composite(tiles).jpeg({ quality: 80 }).toFile(sheet);
  console.log("sheet:", sheet);
}
