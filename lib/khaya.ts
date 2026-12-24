import "server-only";

/**
 * Khaya AI (khaya.ai, from Ghana NLP): turns speech in Ghanaian languages into text and translates it to English.
 * Used by voice search. The key stays on this server: the website and the mobile app both go through /api/voice-search.
 */
const BASE = process.env.KHAYA_BASE_URL?.trim() || "https://api.khaya.ai";
const key = () => process.env.KHAYA_API_KEY?.trim() ?? "";
export const khayaEnabled = () => !!key();

/** Khaya's language codes for what customers can speak. English needs no translation. */
export const VOICE_LANGS = ["twi", "gaa", "ewe", "fat", "eng"] as const;
export type VoiceLang = (typeof VOICE_LANGS)[number];
export const isVoiceLang = (v: unknown): v is VoiceLang => VOICE_LANGS.includes(v as VoiceLang);

/** `busy`: over the plan's requests per minute. `unavailable`: no credits left, a bad key, or Khaya is down. */
export class KhayaError extends Error { constructor(public code: "busy" | "unavailable") { super(code); } }

async function call(path: string, contentType: string, body: BodyInit) {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { method: "POST", headers: { Authorization: `Bearer ${key()}`, "Content-Type": contentType }, body, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch (e) {
    console.error("khaya: no answer", path, e instanceof Error ? e.name : e);
    throw new KhayaError("unavailable");
  }
  if (!res.ok) {
    console.error("khaya: error", res.status, path); // 402 = out of credits, 401 = wrong key
    throw new KhayaError(res.status === 429 ? "busy" : "unavailable");
  }
  const data = await res.json().catch(() => null);
  return typeof data?.text === "string" ? data.text.trim() : "";
}

export const transcribe = (wav: ArrayBuffer, lang: VoiceLang): Promise<string> => call(`/asr/v1/transcribe?language=${lang}`, "audio/wav", wav);

export const toEnglish = (text: string, lang: VoiceLang): Promise<string> =>
  lang === "eng" || !text ? Promise.resolve(text) : call("/translate/v1/translate", "application/json", JSON.stringify({ text, source_language: lang, target_language: "eng" }));
