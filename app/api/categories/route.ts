import { NextResponse } from "next/server";
import { getMenuCategories } from "@/lib/categoryStore";

/** The categories the storefront menus show, in menu order (used by the mobile app). */
export async function GET() {
  return NextResponse.json({ categories: await getMenuCategories() });
}
