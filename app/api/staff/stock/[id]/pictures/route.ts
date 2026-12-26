import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { addPictures, changePicture } from "@/lib/admin/catalogueOps";

/** One picture as the whole body (Content-Type image/...), or JSON {op: "main" | "remove", url}. */
export const POST = staffRoute("inventory.edit", async ({ req, staff, params, body }) => {
  const r = req.headers.get("content-type")?.startsWith("image/")
    ? await addPictures(staff, params.id, [{ name: "This picture", bytes: Buffer.from(await req.arrayBuffer()) }])
    : await changePicture(staff, params.id, str(body.url, 500), str(body.op));
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg };
});
