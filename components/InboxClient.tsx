"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Message } from "@/lib/inboxTypes";
import { MSG_ICON, picksOf, systemText } from "@/lib/inboxTypes";
import { fmtDate } from "@/lib/orderUi";
import { Send } from "./Icons";
import { useAuth } from "./Auth";
import { useT } from "./I18n";
import { retryAfterMs, startPolling } from "@/lib/poll";
import { useTypingSignal } from "@/lib/useTypingSignal";
import { useStickToBottom } from "@/lib/useStickToBottom";

type Filter = "all" | "orders" | "support";
const SUPPORT = "__support__";

/** Renders **bold** and [text](link) in assistant answers; everything else stays plain text. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((p, i) => {
        const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) return <a key={i} href={link[2].startsWith("/") || /^https?:\/\//.test(link[2]) ? link[2] : "#"} className="font-semibold text-brand-dark underline underline-offset-2">{link[1]}</a>;
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

export default function InboxClient({ initial }: { initial: Message[] }) {
  const t = useT();
  const { refreshUnread } = useAuth();
  const [msgs, setMsgs] = useState<Message[]>(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [sel, setSel] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const chatBox = useStickToBottom(); // the Support chat stays on the newest message
  const sendingRef = useRef(false);

  const system = useMemo(() => msgs.filter((m) => m.type === "system").sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [msgs]);
  const support = useMemo(() => msgs.filter((m) => m.type === "support"), [msgs]);
  const unreadTotal = msgs.filter((m) => m.dir === "in" && !m.read).length;
  const supportUnread = support.filter((m) => m.dir === "in" && !m.read).length;

  // Pick something to show on desktop: newest unread, else newest.
  useEffect(() => {
    if (sel) return;
    const firstUnread = system.find((m) => !m.read);
    setSel(firstUnread?.id ?? system[0]?.id ?? SUPPORT);
  }, [sel, system]);

  // /account/inbox?ask=... (from the dashboard's assistant card) opens the Support chat with that question ready to send.
  useEffect(() => {
    const ask = new URLSearchParams(window.location.search).get("ask");
    if (ask) { setSel(SUPPORT); setMobileDetail(true); setDraft(ask.slice(0, 200)); }
  }, []);

  // Pull in new messages (e.g. a team reply) every few seconds while the page is on screen.
  useEffect(() => startPolling({
    every: 8000,
    now: false, // the page came with its messages
    run: async (signal) => {
      // Skip while a message is being sent so the poll can't wipe the customer's not-yet-confirmed message.
      if (sendingRef.current) return "ok";
      const r = await fetch("/api/inbox", { cache: "no-store", signal });
      if (r.status === 401) return "stop"; // the session has ended
      if (!r.ok) return { retryAfterMs: retryAfterMs(r.headers) };
      const d = await r.json();
      if (d.messages && !sendingRef.current && !signal.aborted) setMsgs(d.messages);
      return "ok";
    },
  }).stop, []);

  const markRead = useCallback(async (ids?: string[]) => {
    await fetch("/api/inbox/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ids ? { ids } : {}) }).catch(() => {});
    setMsgs((cur) => cur.map((m) => (!ids || ids.includes(m.id) ? { ...m, read: true } : m)));
    refreshUnread();
  }, [refreshUnread]);

  // Opening a message reads it.
  useEffect(() => {
    if (!sel) return;
    if (sel === SUPPORT) {
      const ids = support.filter((m) => m.dir === "in" && !m.read).map((m) => m.id);
      if (ids.length) markRead(ids);
    } else {
      const m = msgs.find((x) => x.id === sel);
      if (m && !m.read) markRead([m.id]);
    }
  }, [sel, msgs, support, markRead]);

  // While the Support chat is open: is the team typing, and did the conversation change? (then pull it in at once)
  const [staffTyping, setStaffTyping] = useState(false);
  useEffect(() => {
    if (sel !== SUPPORT) { setStaffTyping(false); return; }
    let timer: ReturnType<typeof setTimeout>, stopped = false, stamp = "";
    const tick = async () => {
      if (!document.hidden) {
        const d = await fetch("/api/inbox/typing", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        if (d) {
          setStaffTyping(!!d.staffTyping);
          if (stamp && d.stamp !== stamp && !sendingRef.current) fetch("/api/inbox", { cache: "no-store" }).then((r) => r.json()).then((x) => x.messages && !sendingRef.current && setMsgs(x.messages)).catch(() => {});
          stamp = d.stamp;
        }
      }
      if (!stopped) timer = setTimeout(tick, 1500);
    };
    tick();
    return () => { stopped = true; clearTimeout(timer); };
  }, [sel]);
  // Tell the team while the customer is typing, and the moment they stop.
  const typingPing = useTypingSignal("/api/inbox/typing");

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    chatBox.toBottom();
    // Show the customer's message straight away; the assistant's answer follows when it is ready.
    const tmp: Message = { id: `tmp_${Date.now()}`, userId: "", type: "support", dir: "out", by: "customer", text, createdAt: new Date().toISOString(), read: true };
    sendingRef.current = true; setSending(true); setFailed(false);
    setMsgs((cur) => [...cur, tmp]); setDraft("");
    const res = await fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    sendingRef.current = false; setSending(false);
    if (!res?.ok || !data?.message) { setMsgs((cur) => cur.filter((m) => m.id !== tmp.id)); setDraft(text); return setFailed(true); }
    setMsgs((cur) => [...cur.filter((m) => m.id !== tmp.id && m.id !== data.message.id && m.id !== data.ai?.id), data.message, ...(data.ai ? [data.ai] : [])]);
  }

  const open = (id: string) => { setSel(id); setMobileDetail(true); };
  const showSupportRow = filter !== "orders";
  const showSystem = filter !== "support";
  const lastSupport = support[support.length - 1];
  // The AI handed over and no team member has answered yet.
  const lastFlag = support.map((m) => !!m.needsHuman).lastIndexOf(true);
  const lastTeam = support.map((m) => m.by === "staff" || (!m.by && m.dir === "in")).lastIndexOf(true);
  const waitingForTeam = lastFlag > lastTeam && Date.now() - new Date(support[lastFlag].createdAt).getTime() < 24 * 3600_000; // after 24 hours the AI takes the chat back
  const selected = sel && sel !== SUPPORT ? msgs.find((m) => m.id === sel) : null;

  return (
    <div className="space-y-4">
      <div className="rounded-card bg-ink p-5 text-white shadow-card md:p-6">
        <h1 className="text-2xl font-bold tracking-tight">📬 {t("inbox")}</h1>
        <p className="mt-1 text-sm text-white/70">{t("inboxSub")}</p>
      </div>

      <div className="grid min-h-[520px] grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[340px_minmax(0,1fr)]">
        {/* List */}
        <section className={`min-w-0 rounded-card bg-white shadow-card ${mobileDetail ? "hidden md:block" : ""}`}>
          <div className="flex flex-wrap items-center gap-2 border-b p-3">
            {(["all", "orders", "support"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition ${filter === f ? "bg-ink text-brand" : "bg-page text-gray-600 hover:bg-gray-200"}`}>
                {t(f === "all" ? "filterAll" : f === "orders" ? "filterOrders" : "filterSupport")}
              </button>
            ))}
            {unreadTotal > 0 && <button onClick={() => markRead()} className="ms-auto text-[12px] font-semibold text-brand-dark hover:underline">{t("markAllRead")}</button>}
          </div>
          <ul className="max-h-[560px] divide-y overflow-y-auto">
            {showSupportRow && (
              <li>
                <button onClick={() => open(SUPPORT)} className={`flex w-full items-start gap-3 p-3.5 text-start transition hover:bg-brand-light/50 ${sel === SUPPORT ? "bg-brand-light" : ""}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-lg">💬</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2"><b className="truncate text-[13px] text-ink">{t("supportChat")}</b>{supportUnread > 0 && <span className="grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-ink">{supportUnread}</span>}</span>
                    <span className="block truncate text-[12px] text-gray-500">{lastSupport?.text ?? t("supportHint")}</span>
                  </span>
                </button>
              </li>
            )}
            {showSystem && system.map((m) => {
              const { title, body } = systemText(m, t);
              return (
                <li key={m.id}>
                  <button onClick={() => open(m.id)} className={`flex w-full items-start gap-3 p-3.5 text-start transition hover:bg-brand-light/50 ${sel === m.id ? "bg-brand-light" : ""}`}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-page text-lg">{MSG_ICON[m.code ?? "welcome"]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <b className={`truncate text-[13px] ${m.read ? "font-medium text-gray-700" : "text-ink"}`}>{title}</b>
                        {!m.read && <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-brand" aria-label={t("newBadge")} />}
                      </span>
                      <span className="block truncate text-[12px] text-gray-500">{body}</span>
                      <span className="text-[11px] text-gray-400">{fmtDate(m.createdAt, true)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
            {showSystem && system.length === 0 && !showSupportRow && <li className="p-8 text-center text-sm text-gray-500">{t("inboxEmpty")}</li>}
          </ul>
        </section>

        {/* Detail */}
        <section className={`flex min-w-0 flex-col rounded-card bg-white shadow-card ${mobileDetail ? "" : "hidden md:flex"}`}>
          <button onClick={() => setMobileDetail(false)} className="border-b px-4 py-3 text-start text-sm font-semibold text-brand-dark md:hidden">← {t("inbox")}</button>

          {sel === SUPPORT ? (
            <>
              <div className="flex items-center gap-3 border-b p-4">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-lg">💬</span>
                <div><div className="font-bold text-ink">{t("supportChat")}</div><div className="text-[12px] text-gray-500">{t("supportHint")}</div></div>
              </div>
              <div ref={chatBox.ref} className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-page/60 p-4" style={{ maxHeight: 420, minHeight: 260 }}>
                {support.length === 0 && <p className="py-10 text-center text-sm text-gray-500">{t("noSupportYet")}</p>}
                {support.map((m) => (
                  <div key={m.id} className={`flex ${m.dir === "out" ? "justify-end" : "justify-start"} animate-[fadeUp_.3s_ease-out]`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.dir === "out" ? "rounded-ee-md bg-brand text-ink" : "rounded-es-md bg-white text-gray-800 shadow-card"}`}>
                      <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide opacity-60">{m.dir === "out" ? t("you") : m.by === "ai" ? <>🤖 {t("aiName")}</> : t("staffName")}</div>
                      <p className="whitespace-pre-wrap break-words"><Rich text={m.text ?? ""} /></p>
                      {m.needsHuman && <div className="mt-2 inline-block rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold text-ink">👤 {t("handedToTeam")}</div>}
                      <div className="mt-1 text-end text-[10px] opacity-60">{fmtDate(m.createdAt, true)}</div>
                    </div>
                  </div>
                ))}
                {sending && <div className="flex"><div className="flex gap-1 rounded-2xl rounded-es-md bg-white px-4 py-3 shadow-card">{[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: `${d * 0.15}s` }} />)}</div></div>}
                {staffTyping && !sending && <div className="flex" aria-live="polite"><div className="flex items-center gap-2 rounded-2xl rounded-es-md bg-white px-4 py-2.5 text-[12px] text-gray-500 shadow-card"><span className="flex gap-1">{[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: `${d * 0.15}s` }} />)}</span>{t("staffName")} · {t("chatTyping")}</div></div>}
              </div>
              {waitingForTeam && <p className="border-t bg-brand-light/60 px-4 py-2 text-center text-[12px] font-medium text-ink">👤 {t("teamWaiting")}</p>}
              <form onSubmit={send} className="border-t p-3">
                {failed && <p role="alert" className="mb-2 text-[12px] text-sale">{t("msgFailed")}</p>}
                <div className="flex items-end gap-2">
                  <textarea
                    value={draft} onChange={(e) => { setDraft(e.target.value); typingPing(e.target.value); }} rows={1} maxLength={1000} placeholder={t("typeMessage")} aria-label={t("typeMessage")}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                    className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/20"
                  />
                  <button disabled={sending || !draft.trim()} aria-label={t("send")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-ink transition hover:bg-brand-dark hover:text-white active:scale-90 disabled:opacity-50"><Send className="h-5 w-5 rtl:-scale-x-100" /></button>
                </div>
              </form>
            </>
          ) : selected ? (
            <article className="animate-[fadeUp_.35s_ease-out] break-words p-5 md:p-6">
              <div className="text-5xl">{MSG_ICON[selected.code ?? "welcome"]}</div>
              <h2 className="mt-3 text-xl font-bold tracking-tight text-ink">{systemText(selected, t).title}</h2>
              <p className="mt-1 text-[12px] text-gray-400">{fmtDate(selected.createdAt, true)}</p>
              <p className="mt-4 max-w-prose text-sm leading-6 text-gray-700">{systemText(selected, t).body}</p>
              {picksOf(selected).length > 0 && (
                <ul className="mt-5 space-y-2">
                  {picksOf(selected).map((p) => (
                    <li key={p.id}><Link href={`/product/${p.slug}`} className="flex items-center justify-between gap-3 rounded-2xl bg-page px-4 py-3 text-sm font-semibold text-ink transition hover:bg-brand/15">{p.name}<span aria-hidden="true">›</span></Link></li>
                  ))}
                </ul>
              )}
              {selected.orderId && (
                <div className="mt-6 flex flex-wrap gap-2">
                  <Link href={`/order/${selected.orderId}`} className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-ink-soft">{t("viewOrder")}</Link>
                  {(selected.code === "payment_confirmed" || selected.code === "order_delivered") && (
                    <a href={`/api/orders/${selected.orderId}/receipt`} download className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink hover:bg-brand-dark hover:text-white">{t("downloadReceipt")}</a>
                  )}
                </div>
              )}
            </article>
          ) : (
            <p className="grid flex-1 place-items-center p-10 text-sm text-gray-500">{t("selectMessage")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
