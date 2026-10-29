import { redirect } from "next/navigation";
import { countStaff } from "@/lib/admin/staff";
import { currentStaff } from "@/lib/admin/session";
import { Card, Notice, btn, input, label, one } from "@/components/admin/ui";
import { loginAction } from "../auth-actions";

const ERR: Record<string, string> = { bad: "Wrong email or password.", rate: "Too many attempts. Try again in 15 minutes." };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const cur = await currentStaff();
  if (cur?.mfa && cur.staff.totpEnabled) redirect("/admin");
  const none = (await countStaff()) === 0;
  return (
    <Card>
      <h1 className="text-xl font-bold tracking-tight">Staff sign in</h1>
      <p className="mt-1 text-sm text-gray-500">TechRight Ghana admin. Staff only.</p>
      <div className="mt-4">
        <Notice err={ERR[one(sp.err) ?? ""]} ok={one(sp.ok) === "created" ? "Owner account created. Sign in to set up 2FA." : undefined} />
      </div>
      {none ? (
        <p className="rounded-xl bg-brand-light px-4 py-3 text-sm">No staff accounts yet. <a className="font-bold underline" href="/admin/setup">Create the owner account</a>.</p>
      ) : (
        <form action={loginAction} className="space-y-4">
          <div><label className={label} htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required className={input} /></div>
          <div><label className={label} htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className={input} /></div>
          <button className={`${btn} w-full`}>Continue</button>
        </form>
      )}
    </Card>
  );
}
