import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { getStaff, listStaff } from "@/lib/admin/staff";
import { getRole } from "@/lib/admin/roles";
import { Card, PageHeader, btnDanger } from "@/components/admin/ui";
import { TrashIcon } from "@/components/admin/Icons";
import { staffOpAction } from "../../staff-actions";
import { NameForm } from "./NameForm";

export const dynamic = "force-dynamic";

/** One staff member: change their name, or delete the account when someone leaves. */
export default async function StaffMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("staff.manage");
  const { id } = await params;
  const s = await getStaff(id);
  if (!s) notFound();
  const role = await getRole(s.role);
  const onlyOwner = s.role === "owner" && !(await listStaff()).some((x) => x.role === "owner" && x.active && x.id !== s.id);
  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/suntech/staff" className="text-sm font-semibold text-gray-500 hover:text-ink">← Staff</Link>
      <PageHeader title={s.name} sub={`${s.email} · ${role?.name ?? "No role"} · ${s.active ? "Active" : "Deactivated"}`} />
      <Card title="Name"><NameForm id={s.id} name={s.name} /></Card>
      <Card title="Delete this account" className="ring-2 !ring-red-100">
        {s.id === me.id ? (
          <p className="text-sm text-gray-600">You can&apos;t delete your own account. Another owner can do it for you.</p>
        ) : onlyOwner ? (
          <p className="text-sm text-gray-600">{s.name} is the only active owner. Make someone else an owner first.</p>
        ) : (
          <form action={staffOpAction} className="space-y-3">
            <input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value="delete" />
            <p className="text-sm text-gray-600">For when someone leaves. {s.name} won&apos;t be able to sign in again, and {s.email} can be used for a new account. What they did stays in the audit log under their name. To lock them out but keep the account, use Deactivate on the Staff page instead.</p>
            <label className="flex items-start gap-2.5 text-sm font-medium"><input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-4 w-4 accent-red-600" />I understand {s.name}&apos;s account will be deleted for good.</label>
            <button className={btnDanger}><TrashIcon className="h-4 w-4" />Delete account</button>
          </form>
        )}
      </Card>
    </div>
  );
}
