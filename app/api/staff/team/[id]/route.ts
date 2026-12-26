import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { staffOp } from "@/lib/admin/staffOps";

/** {op: "role" (with role) | "activate" | "deactivate" | "reset_password" | "reset_2fa" | "delete" (with confirm: true)} */
export const POST = staffRoute("staff.manage", async ({ staff, params, body }) => {
  const r = await staffOp(staff, params.id, str(body.op), { role: str(body.role), confirm: body.confirm === true });
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg, email: r.email, password: r.password };
});
