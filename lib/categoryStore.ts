import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";
import { getFlag, setFlag } from "./settings";
import { ensureCatalogueSeed } from "./catalogueSeed";
import { ALL_CATEGORIES, SIDEBAR_CATEGORIES, getCategory } from "./categories";

/**
 * The category list customers see in menus, and that products are filed under. Staff edit it in the admin.
 * Until someone saves a change, the built-in list from lib/categories.ts is used. Stored in Supabase `categories`
 * when configured, otherwise in categories.json in DATA_DIR.
 */
export interface Category { slug: string; label: string; position: number; visible: boolean }

const FILE = path.join(DATA_DIR, "categories.json");
const SIDEBAR = new Set(SIDEBAR_CATEGORIES.map((c) => c.slug));
// Real product categories only. Collections like "deals" or "new" are filters, not categories.
const SEED: Category[] = [...SIDEBAR_CATEGORIES, ...["webcams", "stands", "gift-cards"].map((s) => ALL_CATEGORIES.find((c) => c.slug === s)!)]
  .map((c, i) => ({ slug: c.slug, label: c.label, position: i, visible: SIDEBAR.has(c.slug) }));
// Slugs that already mean something in the shop's URLs.
const RESERVED = new Set(["all", "laptops", "deals", "new", "student", "office", "gaming"]);

async function readStored(): Promise<Category[] | null> {
  if (sb) {
    const { data, error } = await sb.from("categories").select("*").order("position");
    if (error) { console.error("Supabase categories unavailable, using defaults:", error.message); return null; }
    if (!data?.length) return (await getFlag("categories_managed")) ? [] : null; // emptied on purpose vs. never edited
    return data.map((r) => ({ slug: r.slug, label: r.label, position: r.position, visible: r.visible }));
  }
  await ensureCatalogueSeed();
  try { return JSON.parse(await fs.readFile(FILE, "utf8")) as Category[]; } catch { return null; }
}

/** Every category, in menu order (hidden ones included). */
export async function listCategories(): Promise<Category[]> {
  return (await readStored() ?? SEED).slice().sort((a, b) => a.position - b.position);
}
/** What the storefront menus show. */
export async function getMenuCategories() {
  return (await listCategories()).filter((c) => c.visible).map(({ slug, label }) => ({ slug, label }));
}
/** One category by slug, including the built-in collections like "deals". */
export async function findCategory(slug: string): Promise<{ slug: string; label: string } | null> {
  const c = (await listCategories()).find((x) => x.slug === slug);
  if (c) return { slug: c.slug, label: c.label };
  // Only the built-in collections (Deals, New, ...) work without being in the list; a deleted category's page is gone.
  const v = RESERVED.has(slug) ? getCategory(slug) : undefined;
  return v ? { slug: v.slug, label: v.label } : null;
}

async function saveAll(list: Category[], removed?: string) {
  const norm = list.map((c, i) => ({ ...c, position: i }));
  if (sb) {
    ok(await sb.from("categories").upsert(norm, { onConflict: "slug" }).select("slug"));
    if (removed) ok(await sb.from("categories").delete().eq("slug", removed).select("slug"));
    await setFlag("categories_managed");
  } else {
    await writeData(FILE, JSON.stringify(norm, null, 2));
  }
  return norm;
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export async function createCategory(label: string, visible: boolean): Promise<Category | "invalid"> {
  const name = label.trim().slice(0, 40);
  let base = slugify(name);
  if (name.length < 2 || !base) return "invalid";
  const list = await listCategories();
  let slug = base, n = 2;
  while (RESERVED.has(slug) || list.some((c) => c.slug === slug)) slug = `${base}-${n++}`;
  const cat: Category = { slug, label: name, position: list.length, visible };
  await saveAll([...list, cat]);
  return cat;
}

export async function renameCategory(slug: string, label: string): Promise<Category | null> {
  const name = label.trim().slice(0, 40);
  const list = await listCategories();
  const c = list.find((x) => x.slug === slug);
  if (!c || name.length < 2) return null;
  c.label = name;
  await saveAll(list);
  return c;
}

export async function setCategoryVisible(slug: string, visible: boolean): Promise<Category | null> {
  const list = await listCategories();
  const c = list.find((x) => x.slug === slug);
  if (!c) return null;
  c.visible = visible;
  await saveAll(list);
  return c;
}

export async function moveCategory(slug: string, dir: "up" | "down") {
  const list = await listCategories();
  const i = list.findIndex((x) => x.slug === slug), j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return false;
  [list[i], list[j]] = [list[j], list[i]];
  await saveAll(list);
  return true;
}

/** Removes a category. The caller must check it has no products first. */
export async function deleteCategory(slug: string) {
  const list = await listCategories();
  if (!list.some((x) => x.slug === slug)) return false;
  await saveAll(list.filter((x) => x.slug !== slug), slug);
  return true;
}

/** Removes every category. The caller must make sure no product is still filed under one. */
export async function deleteAllCategories() {
  if (sb) {
    ok(await sb.from("categories").delete().neq("slug", "").select("slug"));
    await setFlag("categories_managed");
  } else {
    await writeData(FILE, "[]");
  }
}
