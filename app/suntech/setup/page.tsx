import { redirect } from "next/navigation";
import { countStaff } from "@/lib/admin/staff";
import { Card, Notice, btn, input, label, one } from "@/components/admin/ui";
import { setupAction } from "../auth-actions";

const ERR: Record<string, string> = {
  key: "That ADMIN_KEY is not correct.", details: "Enter your name and a valid email.",
  password: "Password needs at least 10 characters, with a letter and a number.",
};

export default async function SetupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await countStaff()) > 0) redirect("/suntech/login");
  const sp = await searchParams;
  const enabled = Boolean(process.env.ADMIN_KEY);
  return (
    <Card>
      <h1 className="text-xl font-bold tracking-tight">Create the owner account</h1>
      <p className="mt-1 text-sm text-gray-500">One-time setup. You'll add staff from the Staff page afterwards.</p>
      <div className="mt-4"><Notice err={ERR[one(sp.err) ?? ""]} /></div>
      {!enabled ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">The server has no ADMIN_KEY set, so setup is disabled.</p>
      ) : (
        <form action={setupAction} className="space-y-4">
          <div><label className={label} htmlFor="name">Your name</label><input id="name" name="name" required className={input} autoComplete="name" /></div>
          <div><label className={label} htmlFor="email">Email</label><input id="email" name="email" type="email" required className={input} autoComplete="username" /></div>
          <div><label className={label} htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={10} className={input} autoComplete="new-password" /></div>
          <div><label className={label} htmlFor="adminKey">Server ADMIN_KEY</label><input id="adminKey" name="adminKey" type="password" required className={input} autoComplete="off" /><p className="mt-1 text-[12px] text-gray-500">Proves you control the server. It's the same key used for the staff API.</p></div>
          <button className={`${btn} w-full`}>Create owner</button>
        </form>
      )}
    </Card>
  );
}
