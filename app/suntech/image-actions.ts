"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCatalogue } from "@/lib/db";
import { setProductImages } from "@/lib/inventory";
import { MAX_BYTES, MAX_PER_PRODUCT, MAX_PER_UPLOAD, UPLOAD_URL, deleteUpload, saveProductImage, sniff } from "@/lib/uploads";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const back = (id: string, kind: "ok" | "err", msg: string) => redirect(`/suntech/inventory/${id}?${kind}=${encodeURIComponent(msg)}#pictures`);
const refresh = () => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); };

async function load(id: string) {
  const { products, source } = await getCatalogue();
  if (source === "wc") back(id, "err", "Pictures are managed in WooCommerce for this shop. Edit them there.");
  const p = products.find((x) => x.id === id);
  if (!p) back(id, "err", "Product not found");
  return { p: p!, source, images: p!.images ?? [] };
}

export async function uploadImagesAction(formData: FormData) {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const { p, source, images } = await load(id);
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) back(id, "err", "Choose at least one picture first");
  if (files.length > MAX_PER_UPLOAD) back(id, "err", `Upload up to ${MAX_PER_UPLOAD} pictures at a time`);
  if (images.length + files.length > MAX_PER_PRODUCT) back(id, "err", `A product can have up to ${MAX_PER_PRODUCT} pictures. Remove one first.`);
  const added: string[] = [];
  for (const f of files) {
    if (f.size > MAX_BYTES) { await Promise.all(added.map(deleteUpload)); back(id, "err", `“${f.name}” is over 3 MB. Resize it and try again.`); }
    const bytes = Buffer.from(await f.arrayBuffer());
    if (!sniff(bytes)) { await Promise.all(added.map(deleteUpload)); back(id, "err", `“${f.name}” isn't a JPG, PNG or WebP picture.`); }
    added.push(await saveProductImage(id, bytes));
  }
  await setProductImages(id, source, [...images, ...added]);
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.images", targetType: "product", targetId: id, before: { count: images.length }, after: { count: images.length + added.length, added: added.length } });
  refresh();
  back(id, "ok", `${added.length} picture${added.length === 1 ? "" : "s"} added to ${p.name}`);
}

export async function imageOpAction(formData: FormData) {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? ""), url = String(formData.get("url") ?? ""), op = String(formData.get("op") ?? "");
  const { source, images } = await load(id);
  if (!images.includes(url)) back(id, "err", "That picture is no longer on this product");
  let next = images;
  if (op === "main") next = [url, ...images.filter((u) => u !== url)];
  else if (op === "remove") next = images.filter((u) => u !== url);
  else back(id, "err", "Unknown action");
  await setProductImages(id, source, next);
  if (op === "remove") await deleteUpload(url); // pictures that ship with the site are never deleted
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: op === "main" ? "product.images_main" : "product.images_remove", targetType: "product", targetId: id, before: { count: images.length }, after: { count: next.length } });
  refresh();
  back(id, "ok", op === "main" ? "Main picture changed" : "Picture removed");
}

