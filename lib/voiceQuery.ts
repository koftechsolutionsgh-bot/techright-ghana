import type { Product } from "./types";
import { inCollection } from "./collections";

/**
 * Turns a spoken sentence ("I want an HP laptop under five thousand cedis") into a catalogue search. Only words that
 * exist in the catalogue are kept, so the rest of the sentence and small translation mistakes don't spoil the search.
 */
export interface VoiceQuery { q: string; /** Collection to search in, so "cheap laptop" shows laptops rather than laptop stands. */ cat?: string; max?: number; cheapest: boolean; count: number; overBudget: boolean; /** The matches, cheapest first when that was asked for. */ products: Product[] }

/** Kinds of product. They matter most, so they are matched first. */
const TYPES = ["laptop", "desktop", "monitor", "projector", "printer", "scanner", "copier", "toner", "ink", "ups", "router", "switch", "firewall", "starlink", "cable", "charger", "battery", "pendrive", "hdd", "ssd", "ram", "mouse", "keyboard", "headset", "webcam", "bag", "stand", "antivirus", "tablet", "phone", "glasses", "graphic"];
/** What people say, as the catalogue writes it. */
const SAY: [RegExp, string][] = [
  [/\b(pen|flash|thumb)[\s-]*drives?\b/g, "pendrive"], [/\b(hard[\s-]*(disk|drive)s?|external drives?)\b/g, "hdd"], [/\bnotebooks?\b/g, "laptop"],
  [/\b(lap[\s-]*tops?|computer laptops?)\b/g, "laptop"], [/\bearphones?|headphones?\b/g, "headset"], [/\bweb[\s-]*cams?\b/g, "webcam"], [/\bstar[\s-]*link\b/g, "starlink"],
  [/\banti[\s-]*virus\b/g, "antivirus"], [/\bcartridges?\b/g, "ink"], [/\bh\.?\s?p\b/g, "hp"], [/\btelevisions?|tvs?\b/g, "monitor"],
];
const SKIP = new Set("the and for with from you your have has are can get want need like looking look buy please show give what which that this there any some one two new good best nice price prices cheap cheaper cheapest affordable cost money cedi cedis ghana ghs under below less than more not over about much how would could will my me we our they them it its is in on of to do a an i or at by be so but all other type kind color colour original use used using make thing things".split(" "));

const ONES: Record<string, number> = Object.fromEntries("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ").map((w, i) => [w, i]));
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "five thousand two hundred" -> "5200"; "5,000" -> "5000"; "5 thousand" and "5k" -> "5000". */
function digits(s: string) {
  const words = s.replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/\b(\d+)\s*k\b/g, "$1 thousand").split(/\s+/);
  const out: string[] = [];
  let total = 0, part = 0, open = false;
  const flush = () => { if (open) out.push(String(total + part)); total = part = 0; open = false; };
  for (let i = 0; i < words.length; i++) {
    const w = words[i], next = words[i + 1];
    if (w in ONES) { part += ONES[w]; open = true; }
    else if (w in TENS) { part += TENS[w]; open = true; }
    else if (/^\d+$/.test(w) && (next === "thousand" || next === "hundred")) { flush(); part = +w; open = true; }
    else if (open && w === "hundred") part = (part || 1) * 100;
    else if (open && w === "thousand") { total += (part || 1) * 1000; part = 0; }
    else if (open && w === "and" && next && (next in ONES || next in TENS)) continue;
    else { flush(); out.push(w); }
  }
  flush();
  return out.join(" ");
}

/** The most the customer wants to pay, when they said an amount of money. */
function budget(s: string) {
  const m = /\b(?:under|below|less than|not more than|up to|at most|maximum|max|within|budget(?: of| is)?)\s+(?:ghs|ghc|gh)?\s*(\d{2,6})\b/.exec(s) ?? /\b(\d{2,6})\s*(?:ghana )?(?:cedis?|ghs|ghc)\b/.exec(s) ?? /\b(?:ghs|ghc|gh)\s*(\d{2,6})\b/.exec(s);
  return m && +m[1] >= 20 ? { max: +m[1], text: m[0] } : undefined;
}

export function voiceQuery(english: string, heard: string, products: Product[]): VoiceQuery | null {
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}.,\s-]/gu, " ").replace(/[.,](?!\d)/g, " ");
  let text = digits(clean(english));
  const money = budget(text);
  if (money) text = text.replace(money.text, " ");
  for (const [said, word] of SAY) text = text.replace(said, word);

  // "Computer" on its own usually means a laptop, and "computer screen" a monitor.
  const has = (w: string) => new RegExp(`\\b${w}s?\\b`).test(text);
  if (!has("laptop")) text = text.replace(/\b(computer |desktop )?screens?\b/g, "monitor");
  if (!TYPES.some(has)) text = text.replace(/\b(computer|pc)s?\b/g, "laptop");
  const onlyLaptop = has("laptop") && !TYPES.some((w) => !["laptop", "ram", "ssd", "hdd", "graphic"].includes(w) && has(w)) && (!/\b(ram|ssd|hdd)\b/.test(text) || /\d/.test(text) || /\blaptop with\b/.test(text));
  const cat = !onlyLaptop ? undefined : /\b(gaming|games?|gamer)\b/.test(text) ? "gaming" : /\b(students?|school|university|campus)\b/.test(text) ? "student" : "laptops";
  if (cat === "gaming") text = text.replace(/\b(gaming|games?|gamer)\b/g, " ");

  const hays = products.filter((p) => !cat || inCollection(cat, p)).map((p) => ({ p, hay: `${p.name} ${p.brand} ${p.category} ${p.tags.join(" ")}`.toLowerCase() }));
  const vocabulary = new Set(hays.flatMap(({ hay }) => hay.split(/[^\p{L}\p{N}]+/u)));
  const brands = new Set(products.map((p) => p.brand.toLowerCase()).filter(Boolean));
  const known = (w: string) => (vocabulary.has(w) ? w : w.length > 3 && w.endsWith("s") && (vocabulary.has(w.slice(0, -1)) || TYPES.includes(w.slice(0, -1))) ? w.slice(0, -1) : TYPES.includes(w) ? w : "");

  const words = new Set<string>();
  for (const raw of text.split(/[\s,-]+/)) {
    if (SKIP.has(raw)) continue;
    const w = known(raw);
    if (w && (w.length > 2 || brands.has(w) || /^[a-z]\d$/.test(w))) words.add(w);
  }
  // Brand names are said the same way in every language, so they also count from the original sentence.
  for (const raw of clean(heard).split(/[\s,-]+/)) if (brands.has(raw)) words.add(raw);

  const rank = (w: string) => (TYPES.includes(w) ? 0 : brands.has(w) ? 1 : 2);
  // The search needs every word to match, so a word that would leave nothing is dropped.
  let hits = hays, terms: string[] = [];
  for (const w of [...words].sort((a, b) => rank(a) - rank(b))) {
    const next = hits.filter(({ hay }) => hay.includes(w));
    if (next.length) { hits = next; terms = [...terms, w]; }
  }
  if (!terms.length) return null;
  const affordable = money ? hits.filter(({ p }) => p.price > 0 && p.price <= money.max) : hits;
  const overBudget = !!money && !affordable.length;
  const cheapest = overBudget || /\b(cheap\w*|affordable|lowest|low price|not expensive)\b/.test(text);
  const found = (overBudget ? hits : affordable).map(({ p }) => p);
  // "Ask for price" products (price 0) go last when the cheapest come first.
  if (cheapest) found.sort((a, b) => (a.price || Infinity) - (b.price || Infinity));
  return { q: terms.join(" "), cat, max: money?.max, cheapest, count: found.length, overBudget, products: found };
}

/** The search page for a query. Over budget: the cheapest matches instead of an empty page. */
export function voiceUrl(v: VoiceQuery) {
  const u = new URLSearchParams({ q: v.q });
  if (v.cat) u.set("cat", v.cat);
  if (v.max && !v.overBudget) { u.set("min", "1"); u.set("max", String(v.max)); }
  if (v.cheapest) u.set("sort", "price-asc");
  return `/search?${u}`;
}
