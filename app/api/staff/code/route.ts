import { NextResponse, type NextRequest } from "next/server";
import { checkCode } from "@/lib/admin/login";
import { StaffError, errorReply, issueAppToken, readBody, readToken } from "@/lib/admin/appSession";

/** Staff app sign-in, step 2: the 6-digit code. Answers with the token the app sends from then on. */
export async function POST(req: NextRequest) {
  try {
    const { ticket, code } = await readBody(req);
    const staff = await readToken("ticket", ticket);
    if (!staff) throw new StaffError(401, "expired", "That took too long. Enter your password again.");
    const r = await checkCode(req.headers, staff, typeof code === "string" ? code : "", "/api/staff/code");
    if (r === "rate") throw new StaffError(429, "rate", "Too many attempts. Wait 10 minutes.");
    if (r === "code") throw new StaffError(401, "code", "That code isn't right. Try the newest one.");
    return NextResponse.json({ token: await issueAppToken(staff) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return errorReply(e); }
}
