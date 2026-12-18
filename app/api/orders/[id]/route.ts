import { NextRequest, NextResponse } from "next/server";
import { getOrder } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** One of the signed-in customer's orders (used by the mobile app's tracking screen). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  const { id } = await params;
  const order = await getOrder(id);
  // Owner only; unknown and foreign orders look identical.
  if (!order || order.userId !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ order }, { headers: { "Cache-Control": "no-store" } });
}
