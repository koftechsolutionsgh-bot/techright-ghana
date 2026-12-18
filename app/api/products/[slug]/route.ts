import { NextRequest, NextResponse } from "next/server";
import { getProductBySlug, getRelated } from "@/lib/db";

/** One product and a few others from its category (used by the mobile app's product screen). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ product, related: await getRelated(product, 6) });
}
