import { NextRequest, NextResponse } from "next/server";
import { getProductsByIds } from "@/lib/db";

export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 100);
  return NextResponse.json({ products: await getProductsByIds(ids) });
}
