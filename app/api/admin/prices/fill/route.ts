import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "crypto";
import { getCatalogue } from "@/lib/db";
import { fillMissingPrices } from "@/lib/inventory";
import { audit } from "@/lib/admin/audit";
import PRICE_LIST from "@/lib/priceLists/2026-11-01.json";

/**
 * Same as the Stock page's "Fill in prices" button, for staff with the server key: prices from the latest price list
 * go onto products that still have none; prices already set are left alone.
 *   curl -s -X POST https://techrightghana.com/api/admin/prices/fill -H "x-admin-key: $ADMIN_KEY"
 */
export async function POST(req: NextRequest) {
  const key = process.env.ADMIN_KEY;
  if (!key) return NextResponse.json({ error: "admin_disabled" }, { status: 503 });
  const given = Buffer.from(req.headers.get("x-admin-key") ?? ""), want = Buffer.from(key);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { source } = await getCatalogue();
  if (source === "wc") return NextResponse.json({ error: "managed_in_woocommerce" }, { status: 409 });
  const filled = await fillMissingPrices(source, PRICE_LIST.prices as Record<string, number>);
  if (filled.length) await audit({ actorId: null, actorName: "Server key", action: "product.prices_from_list", targetType: "product", reason: PRICE_LIST.title, after: { filled: filled.length, prices: filled.map((f) => `${f.name}: ${f.price}`) } });
  revalidatePath("/", "layout");
  return NextResponse.json({ list: PRICE_LIST.title, filled: filled.length });
}
