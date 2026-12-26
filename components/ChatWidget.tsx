"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useT } from "./I18n";
import { useAuth } from "./Auth";
import type { Message } from "@/lib/inboxTypes";
import WhatsAppIcon from "./WhatsAppIcon";
import { whatsappLink } from "@/lib/whatsapp";
import { retryAfterMs, startPolling, type PollResult } from "@/lib/poll";
import { useTypingSignal } from "@/lib/useTypingSignal";
import { useStickToBottom } from "@/lib/useStickToBottom";

interface Msg { role: "user" | "assistant"; text: string; by?: Message["by"]; needsHuman?: boolean; at?: string }
const KEY = "trg_chat_v1";

/** Tiny renderer for the assistant's answers: **bold**, [text](link) and line breaks, nothing else. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          const href = link[2].startsWith("/") || /^https?:\/\//.test(link[2]) ? link[2] : "#";
          return <a key={i} href={href} className="font-semibold text-brand-dark underline underline-offset-2 hover:text-ink">{link[1]}</a>;
        }
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

const Bot = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 8V5M9 13h.01M15 13h.01M9.5 16.5h5" /></svg>
);
const Close = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
);
const Chevron = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} rtl:-scale-x-100`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

/** The two faces of the conversation: the AI assistant (yellow) and the TechRight team (the sun logo). */
function Avatar({ who, size = "h-8 w-8", ring = "" }: { who: "ai" | "staff"; size?: string; ring?: string }) {
  return who === "ai"
    ? <span className={`grid shrink-0 place-items-center rounded-full bg-brand text-ink ${size} ${ring}`}><Bot className="h-[58%] w-[58%]" /></span>
    // eslint-disable-next-line @next/next/no-img-element
    : <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-white p-[3px] ${size} ${ring}`}><img src="/logo-mark.png" alt="" className="h-full w-full object-contain" /></span>;
}

/** "5 minutes ago" / "now" in the shopper's language (falls back to English where the browser has no data for it). */
function useClock(open: boolean) {
  const { locale } = useLocale();
  const [, tick] = useState(0);
  useEffect(() => { if (!open) return; const id = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(id); }, [open]);
  const rtf = (() => { try { return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }); } catch { return new Intl.RelativeTimeFormat("en", { numeric: "auto" }); } })();
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const ago = (iso?: string) => {
    if (!iso) return "";
    const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 45) return cap(rtf.format(0, "second"));
    if (s < 3600) return cap(rtf.format(-Math.round(s / 60), "minute"));
    if (s < 86400) return cap(rtf.format(-Math.round(s / 3600), "hour"));
    return cap(rtf.format(-Math.round(s / 86400), "day"));
  };
  const day = (iso: string) => {
    const d = new Date(iso), now = new Date();
    if (d.toDateString() === now.toDateString()) return cap(rtf.format(0, "day"));
    try { return d.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" }); } catch { return d.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }); }
  };
  return { ago, day };
}

/** Floating support messenger: a home screen (greeting, Messages, Help, recent message) and the conversation itself. */
export default function ChatWidget() {
  const t = useT();
  const { user, refreshUnread } = useAuth();
  const signedIn = !!user;
  const path = usePathname() ?? "/";
  const onAuth = path === "/signin" || path === "/signup"; // no WhatsApp button or tab bar on these pages, so the bubble sits lower
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<"home" | "chat">("home");
  const [helpOpen, setHelpOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [teaser, setTeaser] = useState(false);
  const { ago, day } = useClock(open);
  // Signed-in customers chat in their Support thread, so every message and answer is also in their Inbox (and the team can step in).
  const [thread, setThread] = useState<Message[]>([]);
  const busyRef = useRef(false);
  const loadThread = useCallback(async (signal?: AbortSignal): Promise<PollResult> => {
    if (busyRef.current) return "ok";
    const r = await fetch("/api/inbox", { cache: "no-store", signal }).catch(() => null);
    if (r?.status === 401) return "stop"; // the session has ended
    const d = r?.ok ? await r.json().catch(() => null) : null;
    if (!d?.messages) return { retryAfterMs: r ? retryAfterMs(r.headers) : 0 };
    if (busyRef.current || signal?.aborted) return "ok";
    const support: Message[] = d.messages.filter((m: Message) => m.type === "support");
    setThread(support);
    const unread = support.filter((m) => m.dir === "in" && !m.read).map((m) => m.id);
    if (unread.length) fetch("/api/inbox/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: unread }) }).then(refreshUnread).catch(() => {});
    return "ok";
  }, [refreshUnread]);
  useEffect(() => {
    if (!open || !signedIn) return;
    // Slow safety net, paused while the page is hidden; the typing check below reloads as soon as something changes.
    return startPolling({ every: 30_000, run: loadThread }).stop;
  }, [open, signedIn, loadThread]);
  // While the chat is open: is the team typing, and has the conversation changed? (then reload it straight away)
  const [staffTyping, setStaffTyping] = useState(false);
  const stampRef = useRef("");
  useEffect(() => {
    if (!open || !signedIn) { setStaffTyping(false); return; }
    let timer: ReturnType<typeof setTimeout>, stopped = false;
    const tick = async () => {
      if (!document.hidden) {
        const d = await fetch("/api/inbox/typing", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        if (d) {
          setStaffTyping(!!d.staffTyping);
          if (stampRef.current && d.stamp !== stampRef.current) loadThread();
          stampRef.current = d.stamp;
        }
      }
      if (!stopped) timer = setTimeout(tick, 1500);
    };
    tick();
    return () => { stopped = true; clearTimeout(timer); };
  }, [open, signedIn, loadThread]);
  // Tell the team while the customer is typing, and the moment they stop.
  const typingPing = useTypingSignal("/api/inbox/typing", {}, signedIn);
  const chatBox = useStickToBottom(); // the conversation stays on the newest message
  const field = useRef<HTMLInputElement>(null);

  // Only save after the saved chat has been read back, so the empty first render can't overwrite it.
  const [restored, setRestored] = useState(false);
  useEffect(() => { try { const s = sessionStorage.getItem(KEY); if (s) setMsgs(JSON.parse(s)); } catch {} setRestored(true); }, []);
  // /any-page?chat=open opens the conversation straight away (handy for links in emails or WhatsApp).
  useEffect(() => { if (new URLSearchParams(window.location.search).get("chat") === "open") { setOpen(true); setScreen("chat"); } }, []);
  useEffect(() => { if (!restored) return; try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30))); } catch {} }, [msgs, restored]);

  // When someone opens the site, the assistant speaks first: a bubble asks what they are looking for, with one-tap answers (once per visit).
  useEffect(() => {
    try { if (sessionStorage.getItem("trg_chat_teased")) return; } catch {}
    const a = setTimeout(() => { setTeaser(true); try { sessionStorage.setItem("trg_chat_teased", "1"); } catch {} }, 1500);
    const b = setTimeout(() => setTeaser(false), 30000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  // On phones the messenger is a full-height sheet, so the page behind it should not scroll.
  useEffect(() => {
    if (!open || window.innerWidth >= 640) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    chatBox.toBottom();
    setInput(""); setNote(""); setScreen("chat");
    const now = new Date().toISOString();
    if (signedIn) {
      const tmp: Message = { id: `tmp_${Date.now()}`, userId: "", type: "support", dir: "out", by: "customer", text: q, createdAt: now, read: true };
      busyRef.current = true; setThread((c) => [...c, tmp]); setBusy(true);
      const r = await fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: q }) }).catch(() => null);
      busyRef.current = false;
      if (r?.ok) await loadThread();
      else { setThread((c) => c.filter((m) => m.id !== tmp.id)); setInput(q); setNote(t("chatErr")); }
      setBusy(false);
      return;
    }
    const next: Msg[] = [...msgs, { role: "user", text: q, at: now }];
    setMsgs(next); setBusy(true);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next.slice(-14), page: path }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.reply) setMsgs([...next, { role: "assistant", text: d.reply, by: "ai", at: new Date().toISOString() }]);
      else if (r.status === 429 && d.error === "slow_down") setNote(t("chatSlow"));
      else setNote(t("chatErr"));
    } catch { setNote(t("chatErr")); }
    setBusy(false);
  }

  // No floating bubble in the admin area or the customer dashboard (the dashboard has its own assistant card and Support chat).
  if (path.startsWith("/suntech") || path.startsWith("/account")) return null;
  const view: Msg[] = signedIn ? thread.map((m) => ({ role: m.dir === "out" ? "user" : "assistant", text: m.text ?? "", by: m.by, needsHuman: m.needsHuman, at: m.createdAt })) : msgs;
  const chips = onAuth ? (["chatSA", "chatSB", "chatS3"] as const) : (["chatS1", "chatS2", "chatS3"] as const);
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const teamJoined = view.some((m) => m.by === "staff");
  const nameOf = (m: Msg) => (m.by === "staff" ? t("staffName") : t("chatTitle"));
  const last = view[view.length - 1];
  const openChat = () => { setScreen("chat"); setTimeout(() => field.current?.focus(), 250); };
  const ask = (k: string) => { setHelpOpen(false); send(t(k)); };

  const home = (
    <div key="home" className="chat-in flex-1 overflow-y-auto overscroll-contain bg-page">
      {/* Charcoal hero with slow-moving sun glows; the cards below overlap its bottom edge. */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#363b45] via-ink to-[#23262d] px-5 pb-20 pt-6">
        <div className="pointer-events-none absolute inset-0 opacity-50">
          <div className="absolute -start-20 -top-28 h-60 w-60 animate-glow rounded-full bg-brand blur-3xl" />
          <div className="absolute -bottom-28 -end-20 h-56 w-56 animate-glow rounded-full bg-[#ff9f1a] blur-3xl [animation-delay:-2.5s]" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="relative flex items-center gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.png" alt="" className="h-9 w-auto drop-shadow-[0_4px_14px_rgba(255,193,7,.45)]" />
            <span className="truncate text-[22px] font-extrabold tracking-tight text-white">TechRight</span>
          </div>
          <div className="flex -space-x-2.5 rtl:space-x-reverse">
            <Avatar who="ai" size="h-10 w-10" ring="ring-[3px] ring-ink" />
            <Avatar who="staff" size="h-10 w-10" ring="ring-[3px] ring-ink" />
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white ring-[3px] ring-ink"><WhatsAppIcon className="h-5 w-5" /></span>
          </div>
          <button onClick={() => setOpen(false)} aria-label={t("chatClose")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"><Close className="h-5 w-5" /></button>
        </div>

        <div className="relative mt-9">
          <p className="text-[28px] font-bold leading-tight tracking-tight text-brand/90">{firstName ? t("chatHi", { name: firstName }) : t("chatHiThere")} <span className="inline-block origin-[70%_70%] animate-[wiggle_1.6s_ease-in-out_.4s_2]">👋</span></p>
          <p className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight text-white">{t("chatHelpQ")}</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-medium text-white/85 ring-1 ring-white/15 backdrop-blur">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" /></span>
            {t("chatOnline")}
          </p>
        </div>
      </div>

      <div className="relative -mt-14 space-y-3 px-5 pb-6">
          <div className="chat-in overflow-hidden rounded-2xl bg-white shadow-[0_10px_30px_-12px_rgba(16,24,40,.35)] ring-1 ring-black/5 [animation-delay:.05s]">
            <button onClick={openChat} className="group flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition hover:bg-gray-50">
              <span className="text-[15px] font-semibold text-ink">{t("chatMessages")}</span>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-light text-brand-dark transition group-hover:bg-brand group-hover:text-ink">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 6h8v-1.6H8Zm0 3.4h5.5V12H8Z" /></svg>
              </span>
            </button>
            <div className="mx-4 h-px bg-gray-100" />
            <button onClick={() => setHelpOpen((v) => !v)} aria-expanded={helpOpen} className="group flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition hover:bg-gray-50">
              <span className="text-[15px] font-semibold text-ink">{t("chatHelp")}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-full bg-brand-light text-brand-dark transition group-hover:bg-brand group-hover:text-ink ${helpOpen ? "bg-brand !text-ink" : ""}`}>
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 13.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 6.5c-2 0-3.4 1.2-3.5 3h2c.1-.8.6-1.2 1.5-1.2s1.4.5 1.4 1.1c0 .7-.4 1-1.3 1.6-1 .6-1.5 1.3-1.4 2.6h1.9c0-.8.2-1.1 1.1-1.7 1.1-.7 1.7-1.4 1.7-2.6 0-1.7-1.4-2.8-3.4-2.8Z" /></svg>
              </span>
            </button>
            {helpOpen && (
              <ul className="chat-in border-t border-gray-100 bg-gray-50/60 px-2 py-1.5">
                {chips.map((k) => (
                  <li key={k}><button onClick={() => ask(k)} className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-start text-[14px] font-medium text-gray-700 transition hover:bg-white hover:text-ink">{t(k)}<Chevron className="h-4 w-4 text-brand-dark" /></button></li>
                ))}
              </ul>
            )}
          </div>

          {last ? (
            <button onClick={openChat} className="chat-in w-full rounded-2xl bg-white p-4 text-start shadow-[0_10px_30px_-12px_rgba(16,24,40,.35)] ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-12px_rgba(16,24,40,.4)] [animation-delay:.12s]">
              <span className="block text-[15px] font-bold text-ink">{t("chatRecent")}</span>
              <span className="mt-3 flex items-center gap-3">
                <Avatar who={teamJoined ? "staff" : "ai"} size="h-10 w-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">{last.role === "user" ? `${t("chatYou")}: ` : ""}{last.text.replace(/\*\*|\[|\]\([^)]*\)/g, "")}</span>
                  <span className="block truncate text-[12.5px] text-gray-500">{teamJoined ? t("staffName") : t("chatTitle")}{last.at ? ` · ${ago(last.at)}` : ""}</span>
                </span>
                <Chevron className="h-4 w-4 text-brand-dark" />
              </span>
            </button>
          ) : (
            <button onClick={openChat} className="chat-in group flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-start shadow-[0_10px_30px_-12px_rgba(16,24,40,.35)] ring-1 ring-black/5 transition hover:-translate-y-0.5 [animation-delay:.12s]">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-ink">{t("chatStart")}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-gray-500">{t("chatStartSub")}</span>
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-brand shadow-md transition group-hover:scale-110"><svg viewBox="0 0 24 24" className="h-[18px] w-[18px] rtl:-scale-x-100" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.6 2-12.6 2z" /></svg></span>
            </button>
          )}

          <a href={whatsappLink("Hello TechRight Computers, I need help from the team.")} target="_blank" rel="noopener noreferrer" className="chat-in flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_10px_30px_-12px_rgba(16,24,40,.25)] ring-1 ring-black/5 transition hover:-translate-y-0.5 [animation-delay:.18s]">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#25D366]/15 text-[#128C7E]"><WhatsAppIcon className="h-[18px] w-[18px]" /></span>
            <span className="flex-1 text-[14px] font-semibold text-ink">{t("chatTalk")}</span>
            <Chevron className="h-4 w-4 text-gray-400" />
          </a>
      </div>
    </div>
  );

  const chat = (
    <div key="chat" className="chat-slide flex min-h-0 flex-1 flex-col bg-white">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-gray-100 px-3 py-3">
        <button onClick={() => setScreen("home")} aria-label={t("chatBack")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-ink shadow-[0_2px_10px_rgba(16,24,40,.12)] ring-1 ring-black/5 transition hover:bg-gray-50 active:scale-95">
          <svg viewBox="0 0 24 24" className="h-5 w-5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <span className="relative">
          <Avatar who={teamJoined ? "staff" : "ai"} size="h-9 w-9" ring={teamJoined ? "ring-1 ring-black/10" : ""} />
          <span className="absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15.5px] font-bold leading-tight text-ink">{teamJoined ? t("staffName") : t("chatTitle")}</div>
          <div className="truncate text-[12.5px] text-gray-500">{teamJoined ? t("chatActive") : `${t("chatAiAgent")} · ${t("chatActive")}`}</div>
        </div>
        {!signedIn && msgs.length > 0 && <button onClick={() => { setMsgs([]); setNote(""); }} aria-label={t("chatNew")} title={t("chatNew")} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-ink"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /></svg></button>}
        <button onClick={() => setOpen(false)} aria-label={t("chatClose")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-ink shadow-[0_2px_10px_rgba(16,24,40,.12)] ring-1 ring-black/5 transition hover:bg-gray-50 active:scale-95"><Close /></button>
      </header>

      <div ref={chatBox.ref} className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-4 text-[15px] leading-relaxed">
        <AgentCard who="ai" name={t("chatTitle")} label={t("chatAiAgent")}><p>{t("chatHello")}</p></AgentCard>
        {view.length === 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {chips.map((k) => (
              <button key={k} onClick={() => send(t(k))} className="rounded-full border border-brand bg-white px-3.5 py-2 text-[13px] font-semibold text-ink shadow-sm transition hover:-translate-y-0.5 hover:bg-brand active:scale-95">{t(k)}</button>
            ))}
          </div>
        )}
        {view.map((m, i) => {
          const prev = view[i - 1];
          const newDay = m.at && (!prev?.at || new Date(prev.at).toDateString() !== new Date(m.at).toDateString());
          const joined = m.by === "staff" && !view.slice(0, i).some((x) => x.by === "staff");
          const sameSender = prev && prev.role === m.role && (prev.by === "staff") === (m.by === "staff") && !newDay && !joined;
          return (
            <div key={i} className="space-y-2.5">
              {newDay && <div className="flex justify-center py-1.5"><span className="rounded-full bg-gray-100 px-3 py-1 text-[12px] font-medium text-gray-600">{day(m.at!)}</span></div>}
              {joined && <div className="flex items-center gap-2.5 py-1 text-[13px] text-gray-500"><Avatar who="staff" size="h-7 w-7" ring="ring-1 ring-black/10" />{t("chatJoined", { name: t("staffName") })}</div>}
              {m.role === "user" ? (
                <div className="flex justify-end">
                  <div className="chat-in max-w-[82%] whitespace-pre-wrap break-words rounded-2xl rounded-ee-md bg-ink px-4 py-2.5 text-white shadow-[0_6px_16px_-8px_rgba(47,51,59,.6)]">{m.text}</div>
                </div>
              ) : (
                <AgentCard who={m.by === "staff" ? "staff" : "ai"} name={nameOf(m)} label={m.by === "staff" ? ago(m.at) : t("chatAiAgent")} compact={!!sameSender}>
                  <div className="whitespace-pre-wrap break-words"><Rich text={m.text} /></div>
                  {m.needsHuman && <div className="mt-2 inline-block rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold text-ink">👤 {t("handedToTeam")}</div>}
                </AgentCard>
              )}
            </div>
          );
        })}
        {last?.role === "user" && last.at && !busy && <div className="-mt-1 text-end text-[11.5px] text-gray-400">{ago(last.at)}</div>}
        {busy && <AgentCard who="ai" name={t("chatTitle")} label={t("chatAiAgent")}><span className="flex gap-1 py-1.5">{[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-brand-dark" style={{ animationDelay: `${d * 0.15}s` }} />)}</span></AgentCard>}
        {staffTyping && !busy && <AgentCard who="staff" name={t("staffName")} label={t("chatTyping")}><span className="flex gap-1 py-1.5">{[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-brand-dark" style={{ animationDelay: `${d * 0.15}s` }} />)}</span></AgentCard>}
        {note && <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-sale">{note}</div>}
      </div>

      <div className="shrink-0 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 rounded-full border border-gray-200 bg-white py-1.5 pe-1.5 ps-4 shadow-[0_2px_12px_rgba(16,24,40,.06)] transition focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/20">
          <input ref={field} value={input} onChange={(e) => { setInput(e.target.value); typingPing(e.target.value); }} maxLength={500} placeholder={t("chatPlaceholder")} aria-label={t("chatPlaceholder")} enterKeyHint="send" className="min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none placeholder:text-gray-400 sm:text-[15px]" />
          <button disabled={busy || !input.trim()} aria-label={t("chatSend")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-brand shadow-md transition hover:scale-105 active:scale-90 disabled:bg-gray-100 disabled:text-gray-400 disabled:shadow-none"><svg viewBox="0 0 24 24" className="h-[18px] w-[18px] rtl:-scale-x-100" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.6 2-12.6 2z" /></svg></button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {!open && (
        <div className={`fixed ${onAuth ? "bottom-5" : "bottom-36 md:bottom-24"} end-4 z-30 flex flex-col items-end gap-2 md:end-5`}>
          {teaser && (
            <div className="chat-in relative w-[min(17rem,calc(100vw-5.5rem))] rounded-2xl rounded-ee-sm bg-white p-3.5 pe-9 shadow-xl ring-1 ring-black/5">
              <div className="flex items-start gap-2.5">
                <Avatar who="ai" size="mt-0.5 h-7 w-7" />
                <p className="text-[13px] font-semibold leading-snug text-ink">{t("chatAskQ")}</p>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(["chatS1", "chatS2", "chatS3"] as const).map((k) => (
                  <button key={k} onClick={() => { setOpen(true); setTeaser(false); send(t(k)); }} className="rounded-full border border-brand bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-brand active:scale-95">{t(k)}</button>
                ))}
              </div>
              <button onClick={() => setTeaser(false)} aria-label={t("chatClose")} className="absolute end-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-ink"><Close className="h-3 w-3" /></button>
            </div>
          )}
          <button onClick={() => { setOpen(true); setTeaser(false); setScreen("home"); setHelpOpen(false); }} aria-label={t("chatOpen")} title={t("chatOpen")} className="group relative grid h-12 w-12 place-items-center rounded-full bg-ink text-brand shadow-lg ring-4 ring-white transition hover:scale-110 active:scale-95 md:h-14 md:w-14">
            <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-brand opacity-40" />
            <span className="animate-bob"><Bot className="h-7 w-7 md:h-8 md:w-8" /></span>
            <span className="absolute -end-0.5 -top-0.5 flex h-3.5 w-3.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" /><span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-green-500" /></span>
            <span className="pointer-events-none absolute end-16 hidden whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100 md:block">{t("chatOpen")}</span>
          </button>
        </div>
      )}
      {open && (
        <>
          <div onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] sm:hidden" aria-hidden="true" />
          <section role="dialog" aria-label={t("chatTitle")} className="chat-in fixed inset-x-0 bottom-0 z-50 flex h-[92dvh] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl ring-1 ring-black/10 sm:inset-x-auto sm:bottom-5 sm:end-5 sm:h-[min(680px,calc(100dvh-2.5rem))] sm:w-[400px] sm:rounded-[28px]">
            {screen === "home" ? home : chat}
          </section>
        </>
      )}
    </>
  );
}

/** A message from the assistant or the team: grey card with who sent it on top (left out when the same sender continues). */
function AgentCard({ who, name, label, compact, children }: { who: "ai" | "staff"; name: string; label?: string; compact?: boolean; children: React.ReactNode }) {
  return (
    <div className="chat-in max-w-[86%] rounded-2xl bg-gray-100/90 px-4 py-3 text-gray-800">
      {!compact && (
        <div className="mb-1.5 flex items-center gap-2 text-[13px]">
          <Avatar who={who} size="h-5 w-5" ring={who === "staff" ? "ring-1 ring-black/10" : ""} />
          <span className="font-semibold text-ink">{name}</span>
          {label && <span className="text-gray-500">· {label}</span>}
        </div>
      )}
      {children}
    </div>
  );
}
