import { NextRequest, NextResponse } from "next/server";
import { getFeaturedProducts, getFlashSaleProducts, getProductsByCategory, getProductsByIds } from "@/lib/db";

/**
 * Products by id (`?ids=a,b`, used by the cart and wishlist), or a list for the mobile app:
 * `?category=<slug>`, `?featured=1` or `?flash=1`.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const category = sp.get("category");
  if (category) return NextResponse.json({ products: await getProductsByCategory(category.slice(0, 60)) });
  if (sp.get("featured")) return NextResponse.json({ products: await getFeaturedProducts(12) });
  if (sp.get("flash")) return NextResponse.json({ products: await getFlashSaleProducts() });
  const ids = (sp.get("ids") ?? "").split(",").filter(Boolean).slice(0, 100);
  return NextResponse.json({ products: await getProductsByIds(ids) });
}
