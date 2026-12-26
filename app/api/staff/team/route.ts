import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { listRoles } from "@/lib/admin/roles";
import { listStaff } from "@/lib/admin/staff";
import { addStaff } from "@/lib/admin/staffOps";

/** Owner only: worker accounts and the roles they can be given. Password hashes and 2FA keys never leave the server. */
export const GET = staffRoute("staff.manage", async ({ staff }) => {
  const [team, roles] = await Promise.all([listStaff(), listRoles()]);
  return {
    team: team.map((s) => ({ id: s.id, name: s.name, email: s.email, role: s.role, roleName: roles.find((r) => r.id === s.role)?.name ?? "No role", active: s.active, twoFactor: s.totpEnabled, lastLoginAt: s.lastLoginAt, you: s.id === staff.id })),
    roles: roles.map((r) => ({ id: r.id, name: r.name })),
  };
});

/** {name, email, role}: a new worker. The temporary password is in this answer only. */
export const POST = staffRoute("staff.manage", async ({ staff, body }) => {
  const r = await addStaff(staff, { name: str(body.name, 60), email: str(body.email), role: str(body.role) });
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg, email: r.email, password: r.password };
});
