// Adds extra pictures (other angles) to products that already have a main picture from grab-images.mjs.
//
//   node scripts/stock-list/grab-gallery.mjs [--only t001,t002] [--sheet review.jpg] [--max 4]
//
// For each product it reopens the same source page(s), collects picture files whose address mentions the product,
// drops near-duplicates of pictures it already has, and saves up to (max - 1) more as <slug>-2.jpg, <slug>-3.jpg, ...
// (the shop shows <slug>.jpg first, then these in order). It only keeps real pictures found on the page: it never
// invents a view, so products whose pages carry a single photo stay at one picture.
import { readFile, writeFile, access, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const OUT = path.join(root, "public", "products");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const args = process.argv.slice(2);
const val = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const MAX = Number(val("--max") ?? 4);
const only = val("--only")?.split(",");

const products = JSON.parse(await readFile(path.join(root, "data", "products.json"), "utf8"));
const sources = JSON.parse(await readFile(path.join(here, "image-sources.json"), "utf8"));
const exists = (f) => access(f).then(() => true, () => false);

async function get(url, asText) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: asText ? "text/html,*/*" : "image/*,*/*", "accept-language": "en" }, redirect: "follow", signal: ctl.signal });
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer());
  } catch { return null; } finally { clearTimeout(timer); }
}
const abs = (u, base) => { try { return new URL(u.replace(/&amp;/g, "&").replace(/\\u0026/g, "&"), base).href; } catch { return null; } };
const JUNK = /logo|favicon|sprite|placeholder|icon|badge|swatch|flag|payment|avatar|social|banner|hero_|wcsstore|thumb|pixel|spacer|loading|arrow|star|rating|review|promo|campaign|\.svg/i;
const dell = (u) => u.replace(/\?fmt=jpg&wid=\d+&hei=\d+/, "?fmt=png-alpha&wid=1000&hei=1000&fit=constrain,1");

/** Picture files on a page that mention the product (words taken from the page address and the product's own name). */
function candidates(html, base, extraWords) {
  const urlWords = decodeURIComponent(new URL(base).pathname + new URL(base).search).toLowerCase().split(/[^a-z0-9]+/);
  const words = [...new Set([...urlWords, ...extraWords].filter((w) => ((w.length >= 4 && /\d/.test(w)) || w.length >= 7) && !/^(https?|www|html|shop|products?|laptops?|monitors?|printers?|details?)$/.test(w)))];
  const og = html.match(/<meta[^>]+(?:property|name)=["']?og:image["']?[\s>][^>]*content=["']?([^"'>\s]+)/i) ?? html.match(/<meta[^>]+content=["']?([^"'>\s]+)["']?[^>]+og:image/i);
  const ogAbs = og && abs(og[1], base);
  // Pictures stored in the same folder as the page's main picture are usually that product's other views.
  const ogDir = ogAbs && !/logo|banner|hero/i.test(ogAbs) && new URL(ogAbs).pathname.split("/").length > 4 ? ogAbs.slice(0, ogAbs.lastIndexOf("/") + 1) : null;
  const found = [];
  const seen = new Set();
  const re = /(?:https?:)?\/\/[^"'\s)\\,]+?\.(?:png|jpe?g|webp)(?:\?[^"'\s)\\,]*)?|\/[^"'\s)\\,]+?\.(?:png|jpe?g|webp)(?:\?[^"'\s)\\,]*)?/gi;
  for (const m of html.matchAll(re)) {
    const u = abs(m[0], base);
    if (!u) continue;
    const low = u.toLowerCase();
    const key = low.split("?")[0].replace(/-\d{2,4}x\d{2,4}(?=\.)/, "");
    if (seen.has(key) || JUNK.test(low)) continue;
    if (!words.some((w) => low.includes(w)) && !(ogDir && u.startsWith(ogDir))) continue;
    seen.add(key);
    found.push(dell(u));
  }
  // Dell numbers its gallery shots media-gallery-1..N.
  for (const m of html.matchAll(/https:\/\/i\.dell\.com\/is\/image\/DellContent\/[^"'\s)]*?media-gallery-\d+\.psd/g)) {
    const u = dell(m[0] + "?fmt=jpg&wid=1200&hei=630");
    if (!seen.has(u)) { seen.add(u); found.push(u); }
  }
  return found;
}

async function normalise(buf) {
  let img = sharp(buf, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < 220 || Math.max(meta.width, meta.height) < 400) return null;
  if (Math.max(meta.width, meta.height) / Math.min(meta.width, meta.height) > 2.2) return null; // banners
  img = img.flatten({ background: "#ffffff" });
  try { img = sharp(await img.trim({ background: "#ffffff", threshold: 12 }).toBuffer()); } catch {}
  const m2 = await img.metadata();
  if (!m2.width || !m2.height || Math.max(m2.width, m2.height) < 220) return null;
  const pad = Math.round(Math.max(m2.width, m2.height) * 0.06);
  return img.extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#ffffff" })
    .resize(900, 900, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

/** 64-bit difference hash, to spot the same picture at another size or crop. */
async function dhash(buf) {
  const px = await sharp(buf).flatten({ background: "#fff" }).resize(9, 8, { fit: "fill" }).greyscale().raw().toBuffer();
  let bits = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += px[y * 9 + x] > px[y * 9 + x + 1] ? "1" : "0";
  return bits;
}
const dist = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; };
/** Blank or nearly-white pictures and ones that are mostly text are not product views. */
async function looksBlank(buf) {
  const { channels } = await sharp(buf).stats();
  return channels.every((c) => c.stdev < 6);
}

const pageCache = new Map();
const page = (u) => { if (!pageCache.has(u)) pageCache.set(u, get(u, true).then((b) => b?.toString("utf8") ?? null)); return pageCache.get(u); };
const imgCache = new Map();
const picture = (u) => { if (!imgCache.has(u)) imgCache.set(u, get(u, false).then(async (b) => (b && b.length > 2000 ? normalise(b).catch(() => null) : null))); return imgCache.get(u); };

const report = [];
const todo = products.filter((p) => (!only || only.includes(p.id)));
let next = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (next < todo.length) {
    const p = todo[next++];
    const mainFile = path.join(OUT, `${p.slug}.jpg`);
    if (!(await exists(mainFile)) || !sources[p.id]?.length) continue;
    const have = [await readFile(mainFile)];
    let hashes = [await dhash(have[0])];
    // pictures already saved as -2, -3, ...
    let n = 1;
    while (await exists(path.join(OUT, `${p.slug}-${n + 1}.jpg`))) { n++; const b = await readFile(path.join(OUT, `${p.slug}-${n}.jpg`)); hashes.push(await dhash(b)); }
    if (n >= MAX) { report.push([p.id, n]); continue; }
    const modelWords = (p.name.toLowerCase().match(/[a-z0-9-]*\d[a-z0-9-]*/g) ?? []).flatMap((w) => w.split("-")).filter((w) => w.length >= 5);
    for (const srcUrl of sources[p.id]) {
      if (n >= MAX) break;
      const html = await page(srcUrl);
      if (!html) continue;
      for (const u of candidates(html, srcUrl, modelWords).slice(0, 24)) {
        if (n >= MAX) break;
        const pic = await picture(u);
        if (!pic || (await looksBlank(pic))) continue;
        const h = await dhash(pic);
        if (hashes.some((x) => dist(x, h) <= 10)) continue;
        n++;
        hashes.push(h);
        await writeFile(path.join(OUT, `${p.slug}-${n}.jpg`), pic);
      }
    }
    report.push([p.id, n]);
  }
}));
report.sort();
const tally = {};
for (const [, n] of report) tally[n] = (tally[n] ?? 0) + 1;
console.log("pictures per product:", JSON.stringify(tally));

const sheet = val("--sheet");
if (sheet) {
  const cell = 150, cols = 4, ids = report.map((r) => r[0]);
  const rowsPer = ids.length;
  const comp = [];
  for (let r = 0; r < rowsPer; r++) {
    const p = products.find((x) => x.id === ids[r]);
    for (let c = 0; c < cols; c++) {
      const f = path.join(OUT, c === 0 ? `${p.slug}.jpg` : `${p.slug}-${c + 1}.jpg`);
      if (await exists(f)) comp.push({ input: await sharp(f).resize(cell - 6, cell - 6, { fit: "contain", background: "#fff" }).toBuffer(), left: c * cell + 3 + 60, top: r * cell + 3 });
    }
    comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="20"><text x="3" y="14" font-size="13" font-family="Helvetica">${p.id}</text></svg>`), left: 0, top: r * cell + 60 });
  }
  await sharp({ create: { width: cols * cell + 60, height: rowsPer * cell, channels: 3, background: "#ddd" } }).composite(comp).jpeg({ quality: 78 }).toFile(sheet);
  console.log("sheet:", sheet);
}
