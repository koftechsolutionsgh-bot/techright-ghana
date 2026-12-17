"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { btn, input } from "@/components/admin/ui";
import { replyToCustomerAction, type ReplyState } from "../../message-actions";
import { useTypingSignal } from "@/lib/useTypingSignal";
import { useStickToBottom } from "@/lib/useStickToBottom";

/**
 * The open conversation: its messages (drawn on the server and passed in) in a box that stays on the newest one,
 * and the reply box under it. Once a second it asks whether anything changed (and redraws in place when it did)
 * and whether the customer or the AI assistant is typing, which it shows as a bubble under the last message.
 * While staff type, the customer's chat shows "TechRight Support is typing…" (gone once they pause).
 */
export function ConversationLive({ userId, stamp, customerName, children }: { userId: string; stamp: string; customerName: string; children: React.ReactNode }) {
  const router = useRouter();
  const seen = useRef(stamp);
  const [typing, setTyping] = useState<"customer" | "ai" | null>(null);
  const chat = useStickToBottom();
  const [state, reply, sending] = useActionState<ReplyState, FormData>(replyToCustomerAction, null);
  const ping = useTypingSignal("/api/admin/messages/typing", { userId });
  useEffect(() => { seen.current = stamp; }, [stamp]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, stopped = false, busy = false;
    const tick = async () => {
      if (busy) return;
      busy = true;
      if (!document.hidden) {
        try {
          const r = await fetch(`/api/admin/messages/stamp?userId=${encodeURIComponent(userId)}`, { cache: "no-store" });
          const d = r.ok ? ((await r.json()) as { stamp?: string; customerTyping?: boolean; aiTyping?: boolean }) : null;
          if (d) {
            setTyping(d.customerTyping ? "customer" : d.aiTyping ? "ai" : null);
            if (d.stamp && d.stamp !== seen.current) { seen.current = d.stamp; router.refresh(); }
          }
        } catch {}
      }
      busy = false;
      if (!stopped) { clearTimeout(timer); timer = setTimeout(tick, 1000); }
    };
    timer = setTimeout(tick, 1000);
    const onShow = () => { if (!document.hidden && !busy) { clearTimeout(timer); tick(); } };
    document.addEventListener("visibilitychange", onShow);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onShow); };
  }, [userId, router]);

  return (
    <>
      <div ref={chat.ref} className="max-h-[min(60vh,560px)] min-h-[220px] overflow-y-auto overscroll-contain rounded-xl border border-gray-100 p-3">
        <ul className="space-y-2 text-sm">
          {children}
          {typing && (
            // Same side and colour as that sender's messages: customer on the left in grey, the AI on the right in blue.
            <li className={`flex ${typing === "customer" ? "justify-start" : "justify-end"}`} aria-live="polite">
              <div className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[12px] ${typing === "customer" ? "bg-gray-100 text-gray-600" : "bg-sky-50 text-sky-900"}`}>
                <span className="flex gap-1">{[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500" style={{ animationDelay: `${d * 0.15}s` }} />)}</span>
                {typing === "customer" ? `${customerName} is typing…` : "AI assistant is typing…"}
              </div>
            </li>
          )}
        </ul>
      </div>
      {/* Re-mounted after each send: empty once a reply went out, still holding the text when it didn't. */}
      <form key={JSON.stringify(state)} action={reply} onSubmit={chat.toBottom} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
        <input type="hidden" name="userId" value={userId} />
        <textarea name="text" required minLength={2} maxLength={2000} rows={2} defaultValue={state && "text" in state ? state.text : ""} autoFocus={!!state} onInput={(e) => ping(e.currentTarget.value)} placeholder="Write your reply. The customer sees it in their account inbox." className={`${input} min-h-[44px] flex-1 resize-y`} />
        <button disabled={sending} className={`${btn} disabled:opacity-60`}>{sending ? "Sending…" : "Send reply"}</button>
      </form>
      {state && "err" in state && <p role="alert" className="mt-2 text-[12px] font-semibold text-red-600">{state.err}</p>}
    </>
  );
}
