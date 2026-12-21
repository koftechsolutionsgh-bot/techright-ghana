import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { setOffers, wantsOffers } from "@/lib/offers";

const noStore = { "Cache-Control": "no-store" };

/** Whether the signed-in customer gets product recommendations (the "Product offers" switch). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  return NextResponse.json({ on: await wantsOffers(user.id) }, { headers: noStore });
}

/** Turns product recommendations on or off. Order updates and support replies are not affected. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  const body = await req.json().catch(() => ({}));
  if (typeof body?.on !== "boolean") return NextResponse.json({ error: "invalid" }, { status: 400, headers: noStore });
  await setOffers(user.id, body.on);
  return NextResponse.json({ on: body.on }, { headers: noStore });
}
