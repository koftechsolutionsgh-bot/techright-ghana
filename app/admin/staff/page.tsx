import { cookies } from "next/headers";
import { listStaff } from "@/lib/admin/staff";
import { requireStaff } from "@/lib/admin/session";
import { ROLES, ROLE_LABEL } from "@/lib/admin/perms";
import { Avatar, Card, Notice, PageHeader, btn, btnGhost, input, label, one, when } from "@/components/admin/ui";
import { createStaffAction, staffOpAction } from "../staff-actions";

export const dynamic = "force-dynamic";

export default async function StaffPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireStaff("staff.manage");
  const sp = await searchParams;
  const staff = await listStaff();
  let flash: { email: string; pw: string } | null = null;
  try { const c = (await cookies()).get("trg-flash")?.value; if (c) flash = JSON.parse(c); } catch {}

  return (
    <div className="space-y-4">
      <PageHeader title="Staff" sub="Add people, set what they can do, and lock accounts out." />
      <Notice ok={one(sp.ok)} err={one(sp.err)} />
      {flash && (
        <p className="rounded-xl bg-brand-light px-4 py-3 text-sm">Temporary password for <b>{flash.email}</b>: <code className="rounded bg-white px-2 py-0.5 font-mono font-bold">{flash.pw}</code><br /><span className="text-[12px] text-gray-600">Shown for one minute. Send it to them privately. They'll set up 2FA at first sign-in and can change the password under My account.</span></p>
      )}
      <Card title="Add a staff member">
        <form action={createStaffAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
          <div><label className={label} htmlFor="n">Name</label><input id="n" name="name" required className={input} /></div>
          <div><label className={label} htmlFor="e">Email</label><input id="e" name="email" type="email" required className={input} /></div>
          <div><label className={label} htmlFor="r">Role</label><select id="r" name="role" className={input} defaultValue="support">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
          <button className={btn}>Create</button>
        </form>
      </Card>
      <Card title="Team">
        <ul className="divide-y divide-gray-100">
          {staff.map((s) => (
            <li key={s.id} className="space-y-2 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-3"><Avatar name={s.name} /><span className="min-w-0"><b>{s.name}</b> {s.id === me.id && <span className="text-gray-400">(you)</span>}<br /><span className="text-[12px] text-gray-500">{s.email} · {s.totpEnabled ? "2FA on" : "2FA not set up"}{s.lastLoginAt ? ` · last in ${when(s.lastLoginAt)}` : ""}</span></span></span>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${s.active ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-600"}`}>{s.active ? "Active" : "Deactivated"}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <form action={staffOpAction} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value="role" />
                  <select name="role" defaultValue={s.role} className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[13px]">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                  <button className={btnGhost}>Set role</button>
                </form>
                {(["reset_password", "reset_2fa", s.active ? "deactivate" : "activate"] as const).map((op) => (
                  <form key={op} action={staffOpAction}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value={op} /><button className={btnGhost}>{{ reset_password: "Reset password", reset_2fa: "Reset 2FA", deactivate: "Deactivate", activate: "Reactivate" }[op]}</button></form>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
