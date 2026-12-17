import { redirect } from "next/navigation";
import { countStaff } from "@/lib/admin/staff";
import { Card } from "@/components/admin/ui";
import { RecoverForm } from "./RecoverForm";

export const dynamic = "force-dynamic";

/** For when no owner can sign in: the server's ADMIN_KEY makes an email an Owner. */
export default async function RecoverPage() {
  if ((await countStaff()) === 0) redirect("/suntech/setup"); // with no staff yet, first-time setup is the way in
  return (
    <Card>
      <h1 className="text-xl font-bold tracking-tight">Recover admin access</h1>
      <p className="mt-1 text-sm text-gray-500">For when no owner can sign in. You need the server&apos;s ADMIN_KEY.</p>
      <ul className="mb-4 mt-3 list-disc space-y-1 pl-5 text-[13px] text-gray-600">
        <li>If the email already has an admin account, it becomes an Owner with the new password, is unlocked, and sets up 2FA again at the next sign-in.</li>
        <li>If not, a new Owner account is made for it.</li>
      </ul>
      {process.env.ADMIN_KEY ? <RecoverForm /> : <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">The server has no ADMIN_KEY set, so recovery is turned off.</p>}
      <p className="mt-4 text-center text-[13px]"><a href="/suntech/login" className="text-gray-500 underline">Back to sign in</a></p>
    </Card>
  );
}
