import { requireStaff } from "@/lib/admin/session";
import { PERM_LABEL } from "@/lib/admin/perms";
import { Avatar, Card, Notice, PageHeader, btn, input, label, one, when } from "@/components/admin/ui";
import { changePasswordAction } from "../auth-actions";

const ERR: Record<string, string> = { current: "Your current password is wrong.", password: "New password needs at least 10 characters, with a letter and a number." };

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  return (
    <div className="max-w-xl space-y-4">
      <PageHeader title="My account" sub="Your profile and password." />
      <Notice err={ERR[one(sp.err) ?? ""]} ok={one(sp.ok) ? "Password changed." : undefined} />
      <Card title="Profile">
        <div className="mb-4 flex items-center gap-3"><Avatar name={staff.name} /><span className="text-sm"><b className="block">{staff.name}</b><span className="text-gray-500">{staff.roleName}</span></span></div>
        <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
          <dt className="text-gray-500">Name</dt><dd className="font-semibold">{staff.name}</dd>
          <dt className="text-gray-500">Email</dt><dd className="font-semibold">{staff.email}</dd>
          <dt className="text-gray-500">Role</dt><dd className="font-semibold">{staff.roleName}</dd>
          <dt className="text-gray-500">Can</dt><dd>{staff.perms.length ? staff.perms.map((p) => PERM_LABEL[p]).join(" · ") : "Nothing yet. Ask the owner to give your role some permissions."}</dd>
          <dt className="text-gray-500">2FA</dt><dd className="font-semibold text-green-700">On</dd>
          {staff.lastLoginAt && (<><dt className="text-gray-500">Last sign-in</dt><dd>{when(staff.lastLoginAt)}</dd></>)}
        </dl>
      </Card>
      <Card title="Change password">
        <form action={changePasswordAction} className="space-y-4">
          <div><label className={label} htmlFor="current">Current password</label><input id="current" name="current" type="password" required className={input} autoComplete="current-password" /></div>
          <div><label className={label} htmlFor="next">New password</label><input id="next" name="next" type="password" required minLength={10} className={input} autoComplete="new-password" /></div>
          <button className={btn}>Change password</button>
        </form>
      </Card>
    </div>
  );
}
