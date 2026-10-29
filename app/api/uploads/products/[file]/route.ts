import { NextResponse } from "next/server";
import { MIME, readUpload } from "@/lib/uploads";

/** Serves product pictures uploaded in the admin. File names are random and never reused, so they cache forever. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const bytes = await readUpload(file);
  if (!bytes) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    headers: { "Content-Type": MIME[file.split(".").pop()!], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
