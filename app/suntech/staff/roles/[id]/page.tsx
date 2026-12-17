import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { getRole } from "@/lib/admin/roles";
import { listStaff } from "@/lib/admin/staff";
import { Card, PageHeader, btnDanger, btnGhost } from "@/components/admin/ui";
import { roleOpAction } from "../../../role-actions";
import { RoleForm } from "./RoleForm";

export const dynamic = "force-dynamic";

/** Add a role (/suntech/staff/roles/new) or change one: its name and what people with it can do. */
export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("staff.manage");
  const { id } = await params;
  const role = id === "new" ? null : await getRole(id);
  if (id !== "new" && (!role || role.id === "owner")) notFound();
  const holders = role ? (await listStaff()).filter((s) => s.role === role.id) : [];
  const who = holders.length ? `${holders.length === 1 ? "1 person has" : `${holders.length} people have`} this role: ${holders.map((s) => s.name).join(", ")}. Changes apply to them straight away.` : "Nobody has this role yet.";
  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/suntech/staff#roles" className="text-sm font-semibold text-gray-500 hover:text-ink">← Staff</Link>
      <PageHeader title={role ? `${role.name} role` : "New role"} sub={role ? who : "Name the role and tick what people with it can do. Then give it to people in the Team list."} />
      <Card><RoleForm id={role?.id} name={role?.name ?? ""} perms={role?.perms ?? []} /></Card>
      {role?.builtIn && role.changed && (
        <Card title="Standard permissions">
          <form action={roleOpAction} className="flex flex-wrap items-center justify-between gap-3">
            <input type="hidden" name="id" value={role.id} /><input type="hidden" name="op" value="restore" />
            <p className="text-sm text-gray-600">This built-in role has been changed. You can put its name and permissions back to how they came.</p>
            <button className={btnGhost}>Restore standard permissions</button>
          </form>
        </Card>
      )}
      {role && !role.builtIn && (
        <Card title="Delete this role">
          {holders.length ? (
            <p className="text-sm text-gray-600">Give {holders.length === 1 ? "that person" : "those people"} another role in the Team list first, then you can delete it.</p>
          ) : (
            <form action={roleOpAction} className="flex flex-wrap items-center justify-between gap-3">
              <input type="hidden" name="id" value={role.id} /><input type="hidden" name="op" value="delete" />
              <p className="text-sm text-gray-600">Nobody has this role, so it can be deleted.</p>
              <button className={btnDanger}>Delete role</button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
