"use server";
import { redirect } from "next/navigation";
import { addPictures, changePicture } from "@/lib/admin/catalogueOps";
import type { OpResult } from "@/lib/admin/orderOps";
import { requireStaff } from "@/lib/admin/session";
import { MAX_BYTES, MAX_PER_UPLOAD } from "@/lib/uploads";

/* Product pictures. The rules and audit entries are in lib/admin/catalogueOps.ts, shared with the staff app. */
const back = (id: string, r: OpResult) => redirect(`/suntech/inventory/${id}?${r.ok ? "ok" : "err"}=${encodeURIComponent(r.msg)}#pictures`);

export async function uploadImagesAction(formData: FormData) {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  // Also checked in addPictures; here so an oversized upload isn't read into memory first.
  if (files.length > MAX_PER_UPLOAD) return back(id, { ok: false, msg: `Upload up to ${MAX_PER_UPLOAD} pictures at a time` });
  const big = files.find((f) => f.size > MAX_BYTES);
  if (big) return back(id, { ok: false, msg: `“${big.name}” is over 3 MB. Resize it and try again.` });
  back(id, await addPictures(staff, id, await Promise.all(files.map(async (f) => ({ name: f.name, bytes: Buffer.from(await f.arrayBuffer()) })))));
}

export async function imageOpAction(formData: FormData) {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  back(id, await changePicture(staff, id, String(formData.get("url") ?? ""), String(formData.get("op") ?? "")));
}
