import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { readSpecs } from "@/lib/admin/appViews";
import { saveDetails } from "@/lib/admin/catalogueOps";

/** {description, specs: [[name, value], ...]}: replaces both. */
export const POST = staffRoute("inventory.edit", async ({ staff, params, body }) => {
  // Both are needed, so a request without one can't wipe it.
  if (typeof body.description !== "string" || !Array.isArray(body.specs)) throw new StaffError(400, "invalid", "The description or specifications are missing.");
  const r = await saveDetails(staff, params.id, str(body.description, 5000), readSpecs(body.specs));
  if ("errors" in r) throw new StaffError(409, "refused", Object.values(r.errors).join(" "));
  return { message: r.changed ? "Specification saved" : "Nothing changed" };
});
