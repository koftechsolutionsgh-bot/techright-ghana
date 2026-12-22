"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { btn, input, when as fmtWhen } from "@/components/admin/ui";
import SendWhen from "@/components/admin/SendWhen";
import { messageCustomerAction, type ReplyState } from "../../message-actions";

/** Send one customer a message now, or at a set time. It goes to their inbox (website and app) the same way a reply does. */
export default function MessageCustomer({ userId, firstName, push, when }: { userId: string; firstName: string; push: boolean; when: { min: string; start: string } }) {
  const [state, send, sending] = useActionState<ReplyState, FormData>(messageCustomerAction, null);
  const [later, setLater] = useState(false);
  return (
    <>
      {/* Re-mounted after each send: empty once the message went out, still holding the text when it didn't. */}
      <form key={JSON.stringify(state)} action={send} className="space-y-3">
        <input type="hidden" name="userId" value={userId} />
        <label htmlFor="msg" className="sr-only">Message to {firstName}</label>
        <textarea id="msg" name="text" required minLength={2} maxLength={2000} rows={4} defaultValue={state && "text" in state ? state.text : ""} placeholder={`Write to ${firstName}…`} className={`${input} resize-y`} />
        <SendWhen later={later} onChange={setLater} min={when.min} start={when.start} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-gray-500">
            Arrives in their inbox on the website and in the app{push ? ", and as a notification on their phone" : ""}. They can reply there.
          </p>
          <button disabled={sending} className={btn}>{sending ? (later ? "Scheduling…" : "Sending…") : later ? "Schedule message" : "Send message"}</button>
        </div>
      </form>
      <div aria-live="polite">
        {state && "err" in state && <p role="alert" className="mt-2 text-[12px] font-semibold text-red-600">{state.err}</p>}
        {state && "sent" in state && (
          <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-[13px] font-semibold text-green-700">
            Sent to {firstName}. <Link href={`/suntech/messages/${userId}`} className="underline">Open the conversation</Link>
          </p>
        )}
        {state && "scheduled" in state && (
          <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-[13px] font-semibold text-green-700">
            Scheduled for {fmtWhen(state.scheduled).replace(" UTC", " Ghana time")}. You can cancel it below until then.
          </p>
        )}
      </div>
    </>
  );
}
