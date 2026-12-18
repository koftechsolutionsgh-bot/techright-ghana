import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveContactMessage } from "@/lib/contact";
import { sendSupport } from "@/lib/inbox";
import { clientIp, countHit, overLimit } from "@/lib/rateLimit";

// Basic spam throttle (per server process): 5 saved messages per hour per visitor. Rejected attempts don't count.
// Staff read messages in English, whatever language the customer used.
const SUBJECT_LABEL: Record<string, string> = { subjOrder: "Order help", subjProduct: "Product enquiry", subjWarranty: "Warranty", subjBulk: "Bulk / business order", subjOther: "Other" };

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  // Hidden "website" field: real visitors never fill it in, bots usually do. Pretend success and drop it.
  if (body.website) return NextResponse.json({ ok: true });

  const ipKey = `contact|${clientIp(req.headers)}`;
  // Also 200 an hour for the whole site, in case a bot fakes a new IP for every message.
  if (overLimit(ipKey, 5) || overLimit("contact|*", 200)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const user = await getCurrentUser();
  const r = await saveContactMessage(body, user?.id);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
  countHit(ipKey, 3600_000); countHit("contact|*", 3600_000);

  // Signed-in customers also get the message in their inbox support chat, so the reply lands there.
  if (user) await sendSupport(user.id, `[${SUBJECT_LABEL[r.message.subject]}] ${r.message.message}`);
  return NextResponse.json({ ok: true, inbox: Boolean(user) });
}
