"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCatalogue, listOrders } from "@/lib/db";
import { deleteProducts } from "@/lib/inventory";
import { deleteAllCategories, listCategories } from "@/lib/categoryStore";
import { deleteUpload } from "@/lib/uploads";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import type { Product } from "@/lib/types";

/*
 * Deleting products and categories. Single deletes need a ticked box; bulk deletes are Owner-only and need a typed phrase.
 * Everything removed is copied into the audit log first, so a mistake can be put back by hand. Orders already placed keep
 * their own copy of the product name and price, so they are not affected.
 */
const refresh = () => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); };
const snap = (p: Product) => ({ id: p.id, slug: p.slug, name: p.name, brand: p.brand, category: p.category, price: p.price, oldPrice: p.oldPrice, stock: p.left, images: p.images ?? [] });
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

async function removeProducts(list: Product[], source: Parameters<typeof deleteProducts>[1]) {
  for (const p of list) for (const url of p.images ?? []) await deleteUpload(url); // uploaded pictures only; site files are never touched
  return deleteProducts(list.map((p) => p.id), source);
}

export async function deleteProductAction(formData: FormData) {
  const staff = await requireStaff("inventory.delete");
  const id = str(formData.get("id"));
  const here = (kind: "ok" | "err", msg: string) => redirect(`/suntech/inventory/${id}?${kind}=${encodeURIComponent(msg)}`);
  if (formData.get("confirm") !== "on") here("err", "Tick the box to confirm you want to delete this product");
  const { products, source } = await getCatalogue();
  if (source === "wc") here("err", "Products are managed in WooCommerce. Delete them there.");
  const p = products.find((x) => x.id === id);
  if (!p) here("err", "Product not found");
  const prod = p!;
  await removeProducts([prod], source);
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.delete", targetType: "product", targetId: id, before: snap(prod) });
  refresh();
  redirect(`/suntech/inventory?ok=${encodeURIComponent(`“${prod.name}” deleted`)}`);
}

export async function bulkProductsAction(formData: FormData) {
  const staff = await requireStaff("inventory.bulkdelete");
  const scope = str(formData.get("scope")), phrase = str(formData.get("phrase"));
  const here = (kind: "ok" | "err", msg: string) => redirect(`/suntech/inventory?${kind}=${encodeURIComponent(msg)}`);
  const all = scope === "all", slug = scope.startsWith("cat:") ? scope.slice(4) : "";
  if (!all && !slug) here("err", "Choose what to delete");
  if (phrase !== (all ? "DELETE ALL" : "DELETE")) here("err", all ? "Type DELETE ALL (in capitals) to confirm" : "Type DELETE (in capitals) to confirm");
  const { products, source } = await getCatalogue();
  if (source === "wc") here("err", "Products are managed in WooCommerce. Delete them there.");
  const list = all ? products : products.filter((p) => p.category === slug);
  if (list.length === 0) here("err", "There are no products to delete there");
  const n = await removeProducts(list, source);
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.bulk_delete", targetType: "product", targetId: all ? "all" : slug, reason: all ? "Delete every product" : `Delete all products in ${slug}`, before: { count: list.length, products: list.map(snap) }, after: { count: 0 } });
  refresh();
  here("ok", all ? `All ${n} products deleted` : `${n} product${n === 1 ? "" : "s"} deleted from that category`);
}

export async function purgeCategoriesAction(formData: FormData) {
  const staff = await requireStaff("inventory.bulkdelete");
  const mode = str(formData.get("mode")), phrase = str(formData.get("phrase"));
  const here = (kind: "ok" | "err", msg: string) => redirect(`/suntech/categories?${kind}=${encodeURIComponent(msg)}`);
  if (mode !== "categories" && mode !== "everything") here("err", "Choose what to delete");
  if (phrase !== "DELETE ALL") here("err", "Type DELETE ALL (in capitals) to confirm");
  const { products, source } = await getCatalogue();
  const cats = await listCategories();
  if (mode === "everything") {
    if (source === "wc") here("err", "Products are managed in WooCommerce. Delete them there first.");
    await removeProducts(products, source);
  } else if (products.length > 0) {
    here("err", `${products.length} product${products.length === 1 ? " is" : "s are"} still filed under categories. Delete or move them first, or choose "all products and all categories".`);
  }
  await deleteAllCategories();
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: mode === "everything" ? "catalogue.delete_everything" : "category.delete_all", targetType: "category", targetId: "all", reason: mode === "everything" ? "Delete every product and category" : "Delete every category", before: { categories: cats.map((c) => ({ slug: c.slug, label: c.label, visible: c.visible })), products: mode === "everything" ? products.map(snap) : undefined }, after: { categories: 0, products: mode === "everything" ? 0 : products.length } });
  refresh();
  here("ok", mode === "everything" ? "Every product and every category was deleted" : "Every category was deleted");
}
