import { redirect } from "next/navigation";
import { countStaff } from "@/lib/admin/staff";
import { currentStaff } from "@/lib/admin/session";
import { Card, Notice, btn, input, label, one } from "@/components/admin/ui";
import { loginAction } from "../auth-actions";

const ERR: Record<string, string> = { bad: "Wrong email or password.", rate: "Too many attempts. Try again in 15 minutes." };
const OK: Record<string, string> = { created: "Owner account created. Sign in to set up 2FA.", recovered: "Admin access restored. Sign in with the new password, then set up 2FA on your phone." };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const cur = await currentStaff();
  if (cur?.mfa && cur.staff.totpEnabled) redirect("/suntech");
  const none = (await countStaff()) === 0;
  return (
    <Card>
      <h1 className="text-xl font-bold tracking-tight">Staff sign in</h1>
      <p className="mt-1 text-sm text-gray-500">TechRight Ghana admin. Staff only.</p>
      <div className="mt-4">
        <Notice err={ERR[one(sp.err) ?? ""]} ok={OK[one(sp.ok) ?? ""]} />
      </div>
      {none ? (
        <p className="rounded-xl bg-brand-light px-4 py-3 text-sm">No staff accounts yet. <a className="font-bold underline" href="/suntech/setup">Create the owner account</a>.</p>
      ) : (
        <form action={loginAction} className="space-y-4">
          <div><label className={label} htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required className={input} /></div>
          <div><label className={label} htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className={input} /></div>
          <button className={`${btn} w-full`}>Continue</button>
        </form>
      )}
      {!none && <p className="mt-4 text-center text-[12px] text-gray-500">Locked out? <a className="font-semibold underline" href="/suntech/recover">Recover access with the server key</a></p>}
    </Card>
  );
}
