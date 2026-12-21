import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOrdersByUser } from "@/lib/db";
import { spinNow, spinState, syncSpins } from "@/lib/spin";
import { allowHit, clientIp } from "@/lib/rateLimit";

const noStore = { "Cache-Control": "no-store" };

/** Spin & Win for the mobile app: spins waiting, rewards still usable, and the rules. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  try {
    await syncSpins(await getOrdersByUser(user.id));
    return NextResponse.json(await spinState(user.id), { headers: noStore });
  } catch (e) {
    console.error("Spin & Win unavailable:", e);
    return NextResponse.json({ error: "spin_unavailable" }, { status: 503 });
  }
}

/** Spins the wheel: the server draws the prize; the app animates the wheel to land on it. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  if (!allowHit(`spin|${user.id}|${clientIp(req.headers)}`, 20, 15 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  try {
    const reward = await spinNow(user.id);
    if (!reward) return NextResponse.json({ error: "no_spins" }, { status: 409 });
    return NextResponse.json({ reward, ...(await spinState(user.id)) }, { headers: noStore });
  } catch (e) {
    console.error("Spin failed:", e);
    return NextResponse.json({ error: "spin_unavailable" }, { status: 503 });
  }
}
