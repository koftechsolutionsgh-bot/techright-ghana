import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { currentStaff } from "@/lib/admin/session";
import { updateStaff, type Staff } from "@/lib/admin/staff";
import { generateSecret, otpauthUri } from "@/lib/admin/totp";
import { Card, Notice, btn, input, label, one } from "@/components/admin/ui";
import { verifyTotpAction, logoutAction } from "../auth-actions";

const ERR: Record<string, string> = { code: "That code isn't right. Check your phone's clock and try the newest code.", rate: "Too many attempts. Wait 10 minutes." };

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const cur = await currentStaff();
  if (!cur) redirect("/suntech/login");
  if (cur.mfa && cur.staff.totpEnabled) redirect("/suntech");
  let staff: Staff = cur.staff;
  const enrolling = !staff.totpEnabled;
  // First time: create the secret now and keep it unconfirmed until the first code is entered.
  if (enrolling && !staff.totpSecret) staff = (await updateStaff(staff.id, { totpSecret: generateSecret() }))!;
  const qr = enrolling && staff.totpSecret ? await QRCode.toString(otpauthUri(staff.email, staff.totpSecret), { type: "svg", margin: 1, width: 200 }) : null;
  return (
    <Card>
      <h1 className="text-xl font-bold tracking-tight">{enrolling ? "Set up two-factor sign-in" : "Enter your 6-digit code"}</h1>
      <p className="mt-1 text-sm text-gray-500">{enrolling ? "Required for all staff. Use an authenticator app such as Google Authenticator or Authy." : "Open your authenticator app and enter the current code for TechRight Admin."}</p>
      <div className="mt-4"><Notice err={ERR[one(sp.err) ?? ""]} /></div>
      {qr && (
        <div className="mb-4 space-y-3">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700"><li>Scan this code with your authenticator app.</li><li>Enter the 6-digit code it shows below.</li></ol>
          <div className="mx-auto w-[200px] rounded-xl bg-white p-1 ring-1 ring-black/10" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="text-center text-[12px] text-gray-500">Can't scan? Enter this key by hand:<br /><code className="break-all font-mono text-[13px] font-bold text-ink">{staff.totpSecret}</code></p>
        </div>
      )}
      <form action={verifyTotpAction} className="space-y-4">
        <div><label className={label} htmlFor="code">6-digit code</label><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className={`${input} text-center text-lg tracking-[0.4em]`} /></div>
        <button className={`${btn} w-full`}>{enrolling ? "Turn on and continue" : "Verify"}</button>
      </form>
      <form action={logoutAction} className="mt-3 text-center"><button className="text-[13px] text-gray-500 underline">Use a different account</button></form>
    </Card>
  );
}
