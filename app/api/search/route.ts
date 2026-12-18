import { NextRequest, NextResponse } from "next/server";
import { searchProducts } from "@/lib/db";

// The header search box shows 6 suggestions; the mobile app's search screen asks for more with ?limit= (at most 40).
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const asked = Number(req.nextUrl.searchParams.get("limit"));
  const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 40) : 6;
  return NextResponse.json({ products: await searchProducts(q, limit) });
}
