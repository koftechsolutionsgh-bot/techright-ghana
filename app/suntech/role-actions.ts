"use server";
import { redirect } from "next/navigation";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { listStaff } from "@/lib/admin/staff";
import { getRole, removeRole, saveRole } from "@/lib/admin/roles";
import { PERM_LABEL, type Perm } from "@/lib/admin/perms";

/** A mistake comes back with the name and every tick box as they were sent (`n` re-mounts the form each time). */
export type RoleFormState = { error: string; name: string; perms: string[]; n: number } | null;

function back(kind: "ok" | "err", msg: string): never {
  redirect(`/suntech/staff?${kind}=${encodeURIComponent(msg)}#roles`);
}
const canDo = (perms: Perm[]) => perms.map((p) => PERM_LABEL[p]);

/** Adds a role or saves changes to one; the people who have it get the new permissions on their next click. */
export async function saveRoleAction(_prev: RoleFormState, formData: FormData): Promise<RoleFormState> {
  const me = await requireStaff("staff.manage");
  const id = String(formData.get("id") ?? "") || undefined;
  const name = String(formData.get("name") ?? "").trim(), perms = formData.getAll("perm").map(String);
  const fail = (error: string): RoleFormState => ({ error, name, perms, n: Date.now() });
  if (name.length < 2) return fail("Give the role a name of at least 2 letters");
  const before = id ? await getRole(id) : null;
  const r = await saveRole({ id, name, perms });
  if (r === "owner") return fail("The Owner role always has full access and can't be changed");
  if (r === "not_found") return fail("This role no longer exists. Go back to Staff and start again.");
  if (r === "name_taken") return fail("Another role already has that name");
  await audit({
    actorId: me.id, actorName: actorLabel(me), action: before ? "role.update" : "role.create", targetType: "role", targetId: r.id,
    before: before ? { name: before.name, can: canDo(before.perms) } : undefined, after: { name: r.name, can: canDo(r.perms) },
  });
  back("ok", before ? `Saved the ${r.name} role` : `Added the ${r.name} role. Give it to people in the Team list.`);
}

/** Deletes a role the owner added (only once nobody has it), or puts a built-in role back to its standard permissions. */
export async function roleOpAction(formData: FormData) {
  const me = await requireStaff("staff.manage");
  const id = String(formData.get("id") ?? ""), op = String(formData.get("op") ?? "");
  const role = await getRole(id);
  if (!role || role.id === "owner") back("err", "That role can't be changed");
  if (op === "delete" && !role.builtIn) {
    const holders = (await listStaff()).filter((s) => s.role === id).length;
    if (holders) back("err", `${holders === 1 ? "1 person still has" : `${holders} people still have`} the ${role.name} role. Give them another role first.`);
    await removeRole(id);
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "role.delete", targetType: "role", targetId: id, before: { name: role.name, can: canDo(role.perms) } });
    back("ok", `Deleted the ${role.name} role`);
  }
  if (op === "restore" && role.builtIn) {
    await removeRole(id);
    const after = (await getRole(id))!;
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "role.restore", targetType: "role", targetId: id, before: { name: role.name, can: canDo(role.perms) }, after: { name: after.name, can: canDo(after.perms) } });
    back("ok", `${after.name} is back to its standard permissions`);
  }
  back("err", "Unknown action");
}
