import { NextRequest, NextResponse } from "next/server";
import { searchProducts } from "@/lib/db";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  return NextResponse.json({ products: await searchProducts(q, 6) });
}
