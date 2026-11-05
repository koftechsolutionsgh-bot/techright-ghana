import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "crypto";
import { getCatalogue } from "@/lib/db";
import { topUpStock } from "@/lib/inventory";
import { audit } from "@/lib/admin/audit";

/**
 * Bulk restock for staff with the server key: brings products below `qty` (default 10) up to `qty`, or only those with
 * no stock when `only` is "empty". Nothing changes unless `apply` is true; without it the reply lists what would change.
 *   curl -s -X POST https://techrightghana.com/api/admin/stock/topup -H "x-admin-key: $ADMIN_KEY" -d '{"qty":10,"only":"empty"}'
 */
export async function POST(req: NextRequest) {
  const key = process.env.ADMIN_KEY;
  if (!key) return NextResponse.json({ error: "admin_disabled" }, { status: 503 });
  const given = Buffer.from(req.headers.get("x-admin-key") ?? ""), want = Buffer.from(key);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const qty = Number(body?.qty ?? 10);
  if (!Number.isInteger(qty) || qty < 1 || qty > 1000) return NextResponse.json({ error: "invalid_qty" }, { status: 400 });
  const onlyEmpty = body?.only === "empty", apply = body?.apply === true;

  const { source } = await getCatalogue();
  if (source === "wc") return NextResponse.json({ error: "managed_in_woocommerce" }, { status: 409 });
  const changed = await topUpStock(source, qty, { onlyEmpty, dryRun: !apply, actor: "Server key" });
  if (apply && changed.length) {
    await audit({ actorId: null, actorName: "Server key", action: "product.stock_topup", targetType: "product", reason: `Restock to ${qty} (${onlyEmpty ? "products with no stock" : `products below ${qty}`})`, after: { products: changed.length, changes: changed.map((c) => `${c.name}: ${c.before} → ${c.after}`) } });
    revalidatePath("/", "layout");
  }
  return NextResponse.json({
    applied: apply, qty, only: onlyEmpty ? "empty" : "below", count: changed.length,
    withNone: changed.filter((c) => c.before <= 0).length, withSome: changed.filter((c) => c.before > 0).length,
    products: changed.map((c) => ({ id: c.id, name: c.name, before: c.before })),
  });
}
