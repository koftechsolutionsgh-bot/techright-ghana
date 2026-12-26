import { NextResponse, type NextRequest } from "next/server";
import { checkPassword } from "@/lib/admin/login";
import { updateStaff } from "@/lib/admin/staff";
import { generateSecret, otpauthUri } from "@/lib/admin/totp";
import { StaffError, errorReply, issueTicket, readBody } from "@/lib/admin/appSession";

/**
 * Staff app sign-in, step 1: email and password. Answers with a ticket for step 2 (/api/staff/code). Someone who has
 * no authenticator set up yet also gets the key for it, exactly as on the website's 2FA page.
 */
export async function POST(req: NextRequest) {
  try {
    const { email, password } = await readBody(req);
    let staff = await checkPassword(req.headers, typeof email === "string" ? email : "", typeof password === "string" ? password : "", { where: "/api/staff/login", app: true });
    if (staff === "rate") throw new StaffError(429, "rate", "Too many attempts. Wait 15 minutes.");
    if (staff === "bad") throw new StaffError(401, "bad", "Wrong email or password.");
    const enrolling = !staff.totpEnabled;
    if (enrolling && !staff.totpSecret) staff = (await updateStaff(staff.id, { totpSecret: generateSecret() }))!;
    return NextResponse.json({
      ticket: await issueTicket(staff),
      ...(enrolling ? { setup: { key: staff.totpSecret, uri: otpauthUri(staff.email, staff.totpSecret!) } } : {}),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return errorReply(e); }
}
