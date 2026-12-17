// Turns stock-list-sept-2026.txt into the shop's category list and product catalogue.
//
//   node scripts/stock-list/build-catalogue.mjs            (dry run: prints a summary, writes nothing)
//   node scripts/stock-list/build-catalogue.mjs --write    (backs up the current files, then writes the new ones)
//
// Writes data/categories.json, data/products.json (the copy that ships with the code) and data/products-live.json
// (the copy the running site edits). The old files are copied to data/backup-<timestamp>/ first.
// The PDF has no prices or stock counts, so every product gets price 0 and stock 0 until staff fill them in at /suntech/inventory.
import { readFile, writeFile, mkdir, copyFile, access, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const DATA = path.join(root, "data");
const WRITE = process.argv.includes("--write");

// ---------- text clean-up ----------
const TYPOS = [
  [/\bLATPOP\b|\bLAPOTP\b/g, "LAPTOP"], [/\bPROCESSER\b/g, "PROCESSOR"], [/\bCARRBON\b/g, "CARBON"], [/\bWIIF\b/g, "WIFI"],
  [/\bWEBACM\b/g, "WEBCAM"], [/\bNATUARAL\b/g, "NATURAL"], [/\bFINGURE\b/g, "FINGER"], [/\bHEADASET\b/g, "HEADSET"],
  [/\bSTERO\b/g, "STEREO"], [/\bTOSHIAB\b/g, "TOSHIBA"], [/\bMEGANTA\b|\bMEGENTA\b/g, "MAGENTA"], [/\bPAGIES\b/g, "PAGES"],
  [/\bSERICE\b/g, "SERIES"], [/\bINCLUDIGN\b/g, "INCLUDING"], [/\bANDRIOD\b/g, "ANDROID"], [/\bKINSINGTON\b/g, "KENSINGTON"],
  [/\bENVLOP\b/g, "ENVELOPE"], [/\bOUTLIET\b/g, "OUTLET"], [/\bSCRREN\b/g, "SCREEN"], [/\bSPPED\b/g, "SPEED"],
  [/\bRAMK\b/g, "RAM,"], [/ISTANT ENTERTAINMENT ANAYWHERE/g, "INSTANT ENTERTAINMENT ANYWHERE"], [/\bWIW, BIT\b|\bWIFI, BIT\b/g, "WIFI, BT"],
  [/\bDD4\b/g, "DDR4"], [/WIN 11 HOM,/g, "WIN 11 HOME,"], [/512GB GB SSD/g, "512GB SSD"], [/512SSD SSD/g, "512GB SSD"],
  [/\b3SELL\b/g, "3 CELL"], [/\bWIND 11PRO\b/g, "WIN 11 PRO"], [/\bEUM EMB\b/g, "EMB"],
];
const clean = (raw) => {
  let s = raw.replace(/[“”]/g, '"').replace(/’/g, "'").replace(/,(?=[A-Za-z])/g, ", ").replace(/\bCORE TM ULTRA\b/gi, "CORE ULTRA").replace(/\s+/g, " ").trim();
  for (const [re, to] of TYPOS) s = s.replace(re, to);
  return s;
};

const UPPER = new Set("HP SSD RAM USB LED LCD FHD IPS BT KB FPR DOS UPS AIO VGA HDMI WLAN LAN CPU GPU AVR ADF DADF MFP SFP UTP SFTP POE NGFW VPN SD WAN GB TB MB HD SDRAM SODIMM TM TFT WVGA OLED RGB NPU TOPS AI SMV PC RJ45 DVI RS232 SNMP SSL IPS PPM FP SC PNY RP60 XS1000 EMB CMYK B/W OS MSC IR ENG US UK EU NGAI UHD ARC HDD DDR3 DDR4 DDR5 TLC PT".split(" "));
const SPECIAL = { WIFI: "Wi-Fi", VPRO: "vPro", SANDISK: "SanDisk", G1I: "G1i", CEXV: "CEXV", NVME: "NVMe", PCIE: "PCIe", EMMC: "eMMC", THINKPAD: "ThinkPad", THINKCENTRE: "ThinkCentre", IDEAPAD: "IdeaPad", OMNIBOOK: "OmniBook", ELITEBOOK: "EliteBook", PROBOOK: "ProBook", FORTIGATE: "FortiGate", IMAGERUNNER: "imageRUNNER", EPSON: "Epson", WIN: "Windows", MACOS: "macOS", "MT/S": "MT/s", "UP": "up", GHZ: "GHz", MHZ: "MHz", GBPS: "Gbps", MBPS: "Mbps", KVA: "kVA", KG: "kg", KW: "kW", HIKSEMI: "HIKSEMI", COPILOT: "Copilot", DISPLAYPORT: "DisplayPort", FORTILINK: "FortiLink", "TP-LINK": "TP-Link", "D-LINK": "D-Link", TPLINK: "TP-Link", DLINK: "D-Link" };
const SMALL = new Set(["WITH", "AND", "FOR", "OF", "TO", "IN", "THE", "OR", "UP"]);

function caseWord(w, first) {
  if (!w) return w;
  const m = w.match(/^([("\[]*)(.*?)([)\]",.:;]*)$/);
  const [, pre, core, post] = m;
  if (!core) return w;
  const up = core.toUpperCase();
  let out;
  if (SPECIAL[up]) out = SPECIAL[up];
  else if (UPPER.has(up)) out = up;
  else if (/^I[3579](-.*)?$/.test(up)) out = "i" + up.slice(1);
  else if (/^\d+TH$/.test(up)) out = up.toLowerCase();
  else if (/^\d+I$/.test(up)) out = up.slice(0, -1) + "i";
  else if (/^\d+AH$/.test(up)) out = up.slice(0, -2) + "Ah";
  else if (/\d/.test(core)) out = up.replace(/(\d)(X)(\d)/g, "$1x$3");
  else if (SMALL.has(up) && !first) out = up.toLowerCase();
  else if (/[-/]/.test(core) && !/^[-/]+$/.test(core)) out = core.split(/([-/])/).map((p) => (/^[-/]$/.test(p) ? p : caseWord(p, false))).join("");
  else out = core[0].toUpperCase() + core.slice(1).toLowerCase();
  return pre + out + post;
}
const smartCase = (s) => s.split(" ").map((w, i) => caseWord(w, i === 0)).join(" ");

// ---------- product facts ----------
const BRANDS = [["HP", /\bHP\b/], ["Lenovo", /\bLENOVO\b/], ["Dell", /\bDELL\b/], ["Apple", /\bAPPLE\b|\bMAC STUDIO\b/], ["Canon", /\bCANON\b/], ["Epson", /\bEPSON\b/],
  ["TP-Link", /\bTP[- ]?LINK\b/], ["D-Link", /\bD-LINK\b/], ["Fortinet", /\bFORTI(GATE|NET)\b/], ["APC", /\bAPC\b/], ["EVI", /\bEVI\b/], ["Solid", /\bSOLID\b/],
  ["Kaspersky", /\bKASPERSKY\b/], ["Microsoft", /\bMICROSOFT\b/], ["Logitech", /\bLOGITECH\b/], ["Seagate", /\bSEAGATE\b/], ["Toshiba", /\bTOSHIBA\b/],
  ["SanDisk", /\bSANDISK\b/], ["Kingston", /\bKINGSTON\b/], ["PNY", /\bPNY\b/], ["Verbatim", /\bVERBATIM\b/], ["Lexar", /\bLEXAR\b/], ["Hiksemi", /\bHIKSEMI\b/],
  ["Apacer", /\bAPACER\b/], ["Afox", /\bAFOX\b/], ["Aico", /\bAICO\b/], ["Starlink", /\bSTARLINK\b/], ["BenQ", /\bBENQ\b/], ["Targus", /\bTARGUS\b/],
  ["Lightwave", /\bLIGHTWAVE\b/], ["Ramsta", /\bRAMSTA\b/], ["Minipro", /\bMINIPRO\b/]];
function brandOf(text) {
  if (/^LAPTOP BAG|^MOUSE PAD|^LAPTOP CHARGER|^LAPTOP LOCK/.test(text)) return /LENOVO|KENSINGTON/.test(text) && /LOCK/.test(text) ? "Lenovo" : "";
  let best = null;
  for (const [name, re] of BRANDS) { const m = re.exec(text); if (m && (!best || m.index < best.i)) best = { name, i: m.index }; }
  return best?.name ?? "";
}

const COLORS = { laptop: "#9AA5B8", desktop: "#4C6FBF", monitor: "#4C6FBF", printer: "#5A6B7E", box: "#7F8C9B", keyboard: "#3B4252", mouse: "#3B4252", headphones: "#E8742A", webcam: "#2D3436", backpack: "#1F6F5C", charger: "#F2C94C", ssd: "#4C6FBF", dock: "#7F8C9B", giftcard: "#A06CD5" };
const ART_MAP = { software: "giftcard", toner: "printer", ink: "printer", projector: "monitor", rack: "box", router: "dock", firewall: "dock", ups: "charger" };
function artOf(catArt, text) {
  if (catArt === "keyboard") { // the accessories category mixes many kinds of item
    if (/HEADSET|HEADPHONE/.test(text)) return "headphones";
    if (/WEBCAM/.test(text)) return "webcam";
    if (/\bMOUSE\b/.test(text) && !/KEYBOARD/.test(text)) return "mouse";
    if (/KEYBOARD/.test(text)) return "keyboard";
    if (/\bHUB\b|RJ45/.test(text)) return "dock";
    if (/CHARGER/.test(text)) return "charger";
    if (/BAG/.test(text)) return "backpack";
    return "box";
  }
  if (catArt === "ups" && /CABLE/.test(text)) return "box";
  if (catArt === "projector") return /PRESENTER|SCREEN/.test(text) ? "box" : "monitor";
  return ART_MAP[catArt] ?? catArt;
}

const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function parseSpecs(text, category) {
  const specs = {};
  const t = text.toUpperCase();
  const pn = text.match(/\(?\s*PART\s*(?:NO|NUMBER)\s*:?\s*([A-Z0-9#/-]{4,})\s*\)?/i) ?? text.match(/\(\s*([A-Z]*\d[A-Z0-9]{6,11})\s*\)\s*\.?$/);
  if (pn) specs["Part number"] = pn[1];
  if (["hp-laptops", "lenovo-laptops", "dell-laptops", "open-box-laptops", "hp-desktops", "dell-desktops", "hp-aio", "lenovo-aio", "apple"].includes(category)) {
    const segs = t.split(",").map((s) => s.trim());
    const cpu = segs.findIndex((s) => /(CORE|ULTRA \d|CELERON|RYZEN|PROCESSOR|^N\d{3}$|^U5-)/.test(s) && !/\b(RAM|SSD|SCREEN)\b/.test(s));
    if (cpu >= 0 && category !== "apple") {
      let v = segs[cpu].replace(/^.*?\b(INTEL |AMD |CORE |ULTRA )/, "$1");
      const nxt = segs[cpu + 1];
      if (nxt && /^(\d+TH GEN|\d{3,4}[A-Z]{0,2}( PROCESSOR)?)$/.test(nxt)) v += `, ${nxt.replace(/ PROCESSOR$/, "")}`;
      specs["Processor"] = smartCase(v.replace(/\s*\([^)]*$/, "").replace(/^1X /, "").replace(/^INTEL PROCESSOR /, "Intel ").replace(/ PROCESSOR$/, ""));
    }
    const ram = t.match(/(\d+)\s*GB[^,]{0,28}?\bRAM\b/) ?? t.match(/(\d+)\s*GB\s*(?:SODIMM\s*)?((?:LP)?DDR\d\w*)/);
    if (ram) specs["Memory"] = `${ram[1]} GB`;
    const ssd = t.match(/(\d+)\s*(GB|TB)[^,]{0,32}?\b(?:SSD|SOLID STATE HARD DRIVE)\b/);
    if (ssd) specs["Storage"] = `${ssd[1]} ${ssd[2]} SSD`;
    const isDesktop = category.endsWith("desktops");
    const scr = t.match(/(\d{2}(?:\.\d)?)\s*(?:"|''|INCH)/) ?? t.match(/\b(1[3-7]\.\d)\b/);
    if (scr && !isDesktop) specs["Screen"] = `${scr[1]}"`;
    if (/TOUCH ?SCREEN|TOUCH DISPLAY|TOUCH\b(?! SCREEN)/.test(t) && !/NON[- ]TOUCH/.test(t)) specs["Touchscreen"] = "Yes";
    const os = t.match(/\bWIN(?:DOWS)?\s?11\s?(PRO|HOME|H)?\b|\bW11 PRO\b/);
    if (os) specs["Operating system"] = `Windows 11${/PRO/.test(os[0]) ? " Pro" : os[1] === "HOME" || os[1] === "H" ? " Home" : ""}`;
    else if (/UBUNTU/.test(t)) specs["Operating system"] = "Ubuntu";
    else if (/\bDOS\b/.test(t)) specs["Operating system"] = "DOS (no Windows)";
    if (/NO MONITOR/.test(t)) specs["Monitor"] = "Not included";
    else if (/MONITOR/.test(t)) specs["Monitor"] = scr ? `Included (${scr[1]}")` : "Included";
  }
  if (/WHITE BOX/.test(t)) specs["Packaging"] = "White box";
  if (/BLACK BOX/.test(t)) specs["Packaging"] = "Black box";
  if (/OPEN BOX/.test(t) || category === "open-box-laptops") specs["Condition"] = "Open box";
  if (category === "open-box-laptops") specs["Warranty"] = "Yes";
  return specs;
}

// Long rows get a short display name; the full row stays in the description.
const NAME_OVERRIDES = [
  [/FG-30G/, "FortiGate FG-30G Firewall (4 x GE RJ45, 4 Gbps)"], [/FG-100F/, "FortiGate FG-100F Firewall (20 Gbps, 1U rack-mount)"],
  [/FG-101F/, "FortiGate FG-101F Firewall (10 Gbps, 100-200 users)"], [/MAC STUDIO/, "Apple Mac Studio M1 Ultra (20-core CPU, 48-core GPU, 64GB, 1TB SSD)"],
  [/EP-UPS10000/, "EVI 10kVA Online UPS, 3-Phase (EP-UPS10000Y33OT)"], [/EP-UPS20000/, "EVI 20kVA Online UPS, 3-Phase (EP-UPS20000Y33OT)"],
  [/EP-UPS40Y33OT/, "EVI 40kVA Online UPS, 3-Phase (EP-UPS40Y33OT)"], [/IMAGERUNNER 2945/i, "Canon imageRUNNER 2945 Copier With ADF (A3, mono, 45 ppm)"],
  [/EPSON ECO TANK/, "Epson EcoTank L3250 Printer (Print, Scan, Copy, Wi-Fi)"],
];
function shortName(text, full) {
  for (const [re, n] of NAME_OVERRIDES) if (re.test(text)) return n;
  let s = full.replace(/\(?\s*PART\s*(NO|NUMBER)\s*:?\s*[A-Z0-9#/-]*\s*\)?[,.]?/gi, "").replace(/\s+/g, " ").replace(/[\s,.-]+$/, "");
  if (s.length <= 96) return s;
  let cut = s.slice(0, 96);
  const open = cut.lastIndexOf("(");
  if (open > cut.lastIndexOf(")")) cut = cut.slice(0, open);
  const comma = cut.lastIndexOf(",");
  if (comma > 50) cut = cut.slice(0, comma);
  return cut.replace(/[\s,.-]+$/, "");
}

// ---------- read the list ----------
const lines = (await readFile(path.join(here, "stock-list-sept-2026.txt"), "utf8")).split("\n");
const categories = [];
const products = [];
const seen = new Map();
let cat = null, sub = "", dupes = [];
const usedSlugs = new Set();
for (const line of lines) {
  const l = line.trim();
  if (!l || (l.startsWith("#") && !l.startsWith("# ")) ) continue;
  if (l.startsWith("@@")) {
    const [label, slug, art] = l.slice(2).split("|").map((x) => x.trim());
    cat = { slug, label, art, position: categories.length, visible: true };
    categories.push({ slug, label, position: cat.position, visible: true });
    sub = ""; continue;
  }
  if (l.startsWith("# ")) { if (!cat) continue; sub = l.slice(2).trim(); continue; }
  if (!cat) continue;
  const text = clean(l);
  const key = text.toUpperCase();
  if (seen.has(key)) { dupes.push(`${cat.label}: ${smartCase(text).slice(0, 70)}`); continue; }
  const full = smartCase(text);
  const name = shortName(text.toUpperCase(), full);
  const id = `t${String(products.length + 1).padStart(3, "0")}`;
  let slug = slugify(name).slice(0, 70).replace(/-$/, ""), n = 2;
  // The shop reads "<slug>-2.jpg" as the second picture of "<slug>", so a slug must not end in "-<digits>".
  if (/-\d+$/.test(slug)) slug += "-p";
  const base = slug;
  while (usedSlugs.has(slug)) slug = `${base}-v${n++}`;
  usedSlugs.add(slug);
  const art = artOf(cat.art, text.toUpperCase());
  const brand = brandOf(text.toUpperCase()) || ({ canon: "Canon", "hp-printers": "HP", "hp-toners": "HP", "hp-ink": "HP" }[cat.slug] ?? "");
  const specs = parseSpecs(text, cat.slug);
  const tags = sub ? [slugify(sub)] : [];
  seen.set(key, id);
  products.push({
    id, slug, name, brand, category: cat.slug, price: 0, oldPrice: 0, rating: 0, reviews: 0, left: 0, stockTotal: 0, flash: false, tags,
    art, color: COLORS[art] ?? "#9AA5B8", description: full.replace(/[\s,.-]+$/, "") + ".", specs,
  });
}

console.log(`${categories.length} categories, ${products.length} products (${dupes.length} repeated row(s) loaded once).`);
for (const c of categories) console.log(`  ${String(products.filter((p) => p.category === c.slug).length).padStart(3)}  ${c.label}  [${c.slug}]`);
if (dupes.length) console.log("Repeated rows skipped:\n  " + dupes.join("\n  "));

if (process.env.DUMP) await writeFile(process.env.DUMP, JSON.stringify(products));
if (!WRITE) { console.log("\nDry run. Add --write to save."); process.exit(0); }

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const backup = path.join(DATA, `backup-${stamp}`);
if (!process.argv.includes("--no-backup")) {
  await mkdir(backup, { recursive: true });
  for (const f of ["categories.json", "products.json", "products-live.json"]) {
    try { await access(path.join(DATA, f)); await copyFile(path.join(DATA, f), path.join(backup, f)); } catch {}
  }
}
await writeFile(path.join(DATA, "categories.json"), JSON.stringify(categories, null, 2));
await writeFile(path.join(DATA, "categories.seed.json"), JSON.stringify(categories, null, 2)); // ships with the code; see lib/catalogueSeed.ts
await writeFile(path.join(DATA, "products.json"), JSON.stringify(products, null, 2));
await writeFile(path.join(DATA, "products-live.json"), JSON.stringify(products, null, 2));
console.log(process.argv.includes("--no-backup") ? "\nSaved." : `\nSaved. Old files copied to ${path.relative(root, backup)}/`);
