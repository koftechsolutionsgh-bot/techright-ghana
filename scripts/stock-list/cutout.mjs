// Makes transparent-background copies of product photos for the home-page hero: public/products/hero/<slug>.png
//
//   node scripts/stock-list/cutout.mjs [slug-or-picture ...]     (default: every gaming laptop)
//   node scripts/stock-list/cutout.mjs <slug>=<picture-file>     (a picture from elsewhere, e.g. one downloaded
//                                                                 from an admin upload at /api/uploads/products/…)
//
// The background is the white (or near-white) area connected to the picture's edge; the product itself is kept.
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dir = path.join(root, "public", "products");
const out = path.join(dir, "hero");
await mkdir(out, { recursive: true });
const products = JSON.parse(await readFile(path.join(root, "data", "products.json"), "utf8"));
const useMain = process.argv.includes("--main"); // use the first picture instead of the angled second one
const wanted = process.argv.slice(2).filter((a) => a !== "--main");
const targets = wanted.length ? wanted : products.filter((p) => /gaming|victus|omen|\brtx\b/i.test(p.name)).map((p) => p.slug);

async function cut(file, name) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const bg = new Uint8Array(w * h);
  const isBg = (i) => { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; return Math.min(r, g, b) > 226 && Math.max(r, g, b) - Math.min(r, g, b) < 22; };
  const stack = [];
  const push = (x, y) => { const i = y * w + x; if (!bg[i] && isBg(i)) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  // The product's outermost pixels are blended with the white backdrop and show as a light rim on the
  // dark hero, so take one more pixel off all round.
  const alpha = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const edge = bg[i] || (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (i >= w && bg[i - w]) || (i < w * (h - 1) && bg[i + w]);
    alpha[i] = edge ? 0 : 255;
  }
  // soften the edge a little so there is no white fringe
  const soft = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).blur(1.1).threshold(150).blur(0.8).toColourspace("b-w").raw().toBuffer();
  const rgba = Buffer.from(data);
  for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = soft[i];
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).trim().png({ compressionLevel: 9 }).toFile(path.join(out, name + ".png"));
}
for (const arg of targets) {
  const eq = arg.indexOf("=");
  const t = eq > 0 ? arg.slice(0, eq) : arg;
  // prefer the second (angled) picture when there is one, as the hero does
  const second = path.join(dir, `${t}-2.jpg`), main = path.join(dir, `${t}.jpg`);
  const file = eq > 0 ? path.resolve(arg.slice(eq + 1)) : useMain ? main : await access(second).then(() => second, () => main);
  try { await cut(file, t); console.log("cut", t); } catch (e) { console.log("skip", t, e.message); }
}
