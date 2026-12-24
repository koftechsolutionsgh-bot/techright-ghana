"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatGHS } from "@/lib/format";
import { useLocale } from "./I18n";
import { Close, Mic } from "./Icons";

const LANGS = [
  { code: "twi", label: "Twi", hint: "“Mepɛ HP laptop”" },
  { code: "gaa", label: "Ga", hint: "HP laptop" },
  { code: "ewe", label: "Eʋegbe", hint: "HP laptop" },
  { code: "fat", label: "Fante", hint: "HP laptop" },
  { code: "eng", label: "English", hint: "“HP laptop under 7,000 cedis”" },
] as const;
type Lang = (typeof LANGS)[number]["code"];
const FROM_LOCALE: Record<string, Lang> = { tw: "twi", ga: "gaa", ee: "ewe", en: "twi" };
const SAVED = "trg-voice-lang", MAX_SECONDS = 10, RATE = 16_000;

const ERRORS: Record<string, string> = {
  too_short: "That was too short. Tap the microphone and speak for a few seconds.",
  too_long: "That was too long. Say it in one short sentence.",
  not_heard: "We didn't hear any words. Move closer to the phone and try again.",
  slow_down: "You've searched by voice many times. Please wait a few minutes, or type your search.",
  busy: "Voice search is busy. Please try again in a minute.",
  mic_blocked: "Your browser is blocking the microphone. Allow it for this site, then try again.",
  no_mic: "We can't use a microphone here. Please type your search.",
  unavailable: "Voice search isn't working right now. Please type your search.",
};

type State =
  | { step: "ready" } | { step: "recording"; left: number } | { step: "working" }
  | { step: "done"; heard: string; english: string; count: number; max: number | null; overBudget: boolean }
  | { step: "error"; text: string; heard?: string };

/** The recording as 16 kHz mono WAV: what Khaya understands best, and its cost is then the real length. */
async function toWav(recording: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const audio = await ctx.decodeAudioData(await recording.arrayBuffer()).finally(() => ctx.close());
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * RATE)), RATE);
  const src = off.createBufferSource();
  src.buffer = audio; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const s = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([v], { type: "audio/wav" });
}

/** Microphone button in the search box: say what you want in a Ghanaian language and the matching products open. */
export default function VoiceSearch({ onOpen }: { onOpen?: () => void }) {
  const router = useRouter();
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("twi");
  const [state, setState] = useState<State>({ step: "ready" });
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const wanted = useRef(false); // false once the panel is closed, so a late answer doesn't change the page

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(SAVED); } catch {}
    setLang(LANGS.find((l) => l.code === saved)?.code ?? FROM_LOCALE[locale] ?? "eng");
  }, [locale]);

  const stop = useCallback(() => { clearInterval(timer.current); if (rec.current?.state === "recording") rec.current.stop(); }, []);
  const close = useCallback(() => { wanted.current = false; stop(); setOpen(false); setState({ step: "ready" }); }, [stop]);
  useEffect(() => () => { wanted.current = false; stop(); }, [stop]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, close]);

  const fail = (code: string, heard?: string) => {
    if (wanted.current) setState({ step: "error", heard, text: code === "no_product" ? "We couldn't match that to a product. Say the product's name, like “HP laptop” or “printer”." : ERRORS[code] ?? ERRORS.unavailable });
  };

  const send = async (recording: Blob, spoken: Lang) => {
    if (!wanted.current) return;
    setState({ step: "working" });
    try {
      const wav = await toWav(recording);
      const res = await fetch(`/api/voice-search?lang=${spoken}`, { method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.url) return fail(d.error, d.heard);
      if (!wanted.current) return;
      setState({ step: "done", heard: d.heard, english: d.english, count: d.count, max: d.max, overBudget: d.overBudget });
      router.push(d.url);
    } catch { fail("unavailable"); }
  };

  const start = async () => {
    wanted.current = true;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return fail("no_mic");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { return fail(e instanceof DOMException && e.name === "NotAllowedError" ? "mic_blocked" : "no_mic"); }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (!wanted.current) return release();
    const r = new MediaRecorder(stream), chunks: Blob[] = [], spoken = lang;
    r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => { release(); send(new Blob(chunks, { type: r.mimeType }), spoken); };
    rec.current = r;
    r.start();
    let left = MAX_SECONDS;
    setState({ step: "recording", left });
    clearInterval(timer.current);
    timer.current = setInterval(() => { left--; if (left <= 0) stop(); else setState({ step: "recording", left }); }, 1000);
  };

  const choose = (code: Lang) => { setLang(code); setState({ step: "ready" }); try { localStorage.setItem(SAVED, code); } catch {} };
  const recording = state.step === "recording", busy = recording || state.step === "working";
  const now = LANGS.find((l) => l.code === lang)!;

  return (
    <>
      <button type="button" aria-label="Search by voice" title="Search by voice" aria-expanded={open} onClick={() => (open ? close() : (onOpen?.(), setOpen(true)))} className="mr-1 grid h-9 w-9 shrink-0 place-items-center self-center rounded-full text-ink transition hover:bg-brand-light">
        <Mic className="h-5 w-5" />
      </button>
      {open && (
        <div role="dialog" aria-label="Search by voice" lang="en" dir="ltr" className="absolute left-0 right-0 top-full z-50 mt-1 rounded-2xl border border-gray-100 bg-white p-4 text-ink shadow-xl">
          <div className="flex items-start gap-2">
            <div className="flex flex-1 flex-wrap gap-1.5" role="group" aria-label="Language you will speak">
              {LANGS.map((l) => (
                <button key={l.code} type="button" disabled={busy} aria-pressed={l.code === lang} onClick={() => choose(l.code)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition disabled:opacity-50 ${l.code === lang ? "bg-ink text-white" : "bg-page text-ink hover:bg-brand-light"}`}>{l.label}</button>
              ))}
            </div>
            <button type="button" onClick={close} aria-label="Close voice search" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-page"><Close className="h-4 w-4" /></button>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <button type="button" onClick={recording ? stop : start} disabled={state.step === "working"} aria-label={recording ? "Stop and search" : "Start speaking"} className={`grid h-14 w-14 shrink-0 place-items-center rounded-full transition disabled:opacity-60 ${recording ? "animate-pulse bg-sale text-white" : "bg-brand text-ink hover:bg-ink hover:text-brand"}`}>
              {recording ? <span aria-hidden className="h-4 w-4 rounded-sm bg-white" /> : <Mic className="h-6 w-6" />}
            </button>
            <div aria-live="polite" className="min-w-0 flex-1 text-sm leading-relaxed">
              {state.step === "ready" && <><b className="block">Tap and speak in {now.label}</b><span className="text-gray-600">Say what you want to buy, like {now.hint}</span></>}
              {recording && <><b className="block">Listening… {state.left}s</b><span className="text-gray-600">Tap the red button when you finish.</span></>}
              {state.step === "working" && <b>Finding products…</b>}
              {state.step === "done" && (
                <>
                  <span className="block break-words">We heard: <b lang={lang}>{state.heard}</b></span>
                  {lang !== "eng" && <span className="block break-words text-gray-600">In English: {state.english}</span>}
                  <span className="block font-semibold">{state.overBudget && state.max ? `Nothing under ${formatGHS(state.max)}, so here are the cheapest.` : `${state.count} ${state.count === 1 ? "product" : "products"} found.`}</span>
                </>
              )}
              {state.step === "error" && <>{state.heard && <span className="block break-words">We heard: <b lang={lang}>{state.heard}</b></span>}<span className="text-sale">{state.text}</span></>}
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500">Your recording is sent to Khaya AI to turn it into text. TechRight doesn&apos;t keep it.</p>
        </div>
      )}
    </>
  );
}
