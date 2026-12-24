import { NextRequest, NextResponse } from "next/server";
import { getAllProducts } from "@/lib/db";
import { KhayaError, isVoiceLang, khayaEnabled, toEnglish, transcribe } from "@/lib/khaya";
import { allowHit, clientIp } from "@/lib/rateLimit";
import { voiceQuery, voiceUrl } from "@/lib/voiceQuery";

export const dynamic = "force-dynamic";

/** 12 seconds of 16 kHz, 16-bit mono WAV (the recorder stops at 10). Khaya charges by size: 5 credits a second. */
const MAX_BYTES = 12 * 32_000 + 44;
const DAY = 86_400_000;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Voice search: POST a short WAV recording with ?lang=twi|gaa|ewe|fat|eng. Answers with what was heard, its English
 * meaning and the search page to open; the mobile app adds &products=1 to get the products themselves (at most 40).
 * Recordings are not stored.
 */
export async function POST(req: NextRequest) {
  if (!khayaEnabled()) return fail("unavailable", 503);
  const lang = req.nextUrl.searchParams.get("lang");
  if (!isVoiceLang(lang)) return fail("bad_request", 400);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return fail("too_long", 413);
  const wav = await req.arrayBuffer();
  if (wav.byteLength > MAX_BYTES) return fail("too_long", 413);
  if (wav.byteLength < 8_000 || Buffer.from(wav, 0, 4).toString("latin1") !== "RIFF") return fail("too_short", 400);

  // Every search spends Khaya credits, so there is a limit per visitor and one for the whole site.
  if (!allowHit(`voice:${clientIp(req.headers)}`, 10, 10 * 60_000)) return fail("slow_down", 429);
  if (!allowHit("voice:all", Number(process.env.KHAYA_DAILY_LIMIT) || 100, DAY)) return fail("unavailable", 503);

  try {
    const heard = await transcribe(wav, lang);
    if (!heard) return fail("not_heard", 422);
    const english = await toEnglish(heard, lang);
    const found = voiceQuery(english, heard, await getAllProducts());
    if (!found) return NextResponse.json({ error: "no_product", heard, english }, { status: 422 });
    return NextResponse.json({ heard, english, url: voiceUrl(found), q: found.q, count: found.count, max: found.max ?? null, overBudget: found.overBudget, ...(req.nextUrl.searchParams.get("products") === "1" && { products: found.products.slice(0, 40) }) });
  } catch (e) {
    if (e instanceof KhayaError) return fail(e.code, 503);
    console.error("voice search failed", e);
    return fail("unavailable", 502);
  }
}
