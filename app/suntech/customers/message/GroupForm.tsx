"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { sendGroupMessageAction, type GroupState } from "../../group-actions";
import { btn, btnGhost, input, label, when as fmtWhen } from "@/components/admin/ui";
import SendWhen from "@/components/admin/SendWhen";

interface Group { id: "app" | "web" | "all"; label: string; all: number; offersOn: number }

function SendButtons({ count, ready, later }: { count: number; ready: boolean; later: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap gap-2">
      <button name="mode" value="test" disabled={pending || !ready} className={btnGhost}>{pending ? "Sending…" : "Send a test to me now"}</button>
      <button name="mode" value="send" disabled={pending || !ready || (!later && count === 0)} className={btn}>{pending ? (later ? "Scheduling…" : "Sending…") : later ? "Schedule it" : `Send to ${count.toLocaleString()} customer${count === 1 ? "" : "s"}`}</button>
    </div>
  );
}

export default function GroupForm({ groups, start, titleMax, bodyMax, when }: { groups: Group[]; start: Group["id"]; titleMax: number; bodyMax: number; when: { min: string; start: string } }) {
  const [state, action] = useActionState<GroupState, FormData>(sendGroupMessageAction, null);
  const [to, setTo] = useState<Group["id"]>(start);
  const [skip, setSkip] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [later, setLater] = useState(false);
  const group = groups.find((g) => g.id === to)!;
  const count = skip ? group.offersOn : group.all;
  const left = group.all - group.offersOn;

  return (
    <form action={action} className="space-y-5">
      {state && "err" in state && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{state.err}</p>}
      {state && "sent" in state && (
        <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          {state.mode === "test" ? "Test sent to your account. Check the app or your inbox on the website." : `Sent to ${state.sent.toLocaleString()} customer${state.sent === 1 ? "" : "s"}.`}
        </p>
      )}
      {state && "scheduled" in state && (
        <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          Scheduled for {fmtWhen(state.scheduled).replace(" UTC", " Ghana time")}. It&apos;s listed below, where you can cancel it until then.
        </p>
      )}

      <fieldset>
        <legend className={label}>Send to</legend>
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <label key={g.id} className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/40 ${to === g.id ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10 hover:-translate-y-0.5"}`}>
              <input type="radio" name="audience" value={g.id} checked={to === g.id} onChange={() => setTo(g.id)} className="sr-only" />
              {g.label} ({(skip ? g.offersOn : g.all).toLocaleString()})
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className={label}>Title</span>
        <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={titleMax} placeholder="e.g. We're open on Boxing Day" className={input} />
      </label>
      <label className="block">
        <span className={label}>Message</span>
        <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} required minLength={2} maxLength={bodyMax} rows={5} placeholder="Write what you want customers to know. They can reply to it in their inbox." className={`${input} resize-y`} />
        <span className="mt-1 block text-end text-[11.5px] text-gray-400">{body.length}/{bodyMax}</span>
      </label>

      <div className="rounded-2xl bg-gray-50 p-4 text-sm">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-gray-500">Customers will see</p>
        <p className="mt-1 font-bold">{title || "…"}</p>
        <p className="whitespace-pre-wrap break-words text-gray-600">{body || "…"}</p>
      </div>

      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="skipOptedOut" value="yes" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
        <span>Leave out customers who turned off product offers{left > 0 ? ` (${left.toLocaleString()} in this group)` : ""}. Untick only for notices everyone needs, like opening hours or a problem with orders.</span>
      </label>

      <SendWhen later={later} onChange={setLater} min={when.min} start={when.start} />

      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="confirm" value="yes" className="mt-0.5 h-4 w-4 accent-brand" />
        <span>{later
          ? `Yes, send it to ${to === "all" ? "every customer" : group.label.toLowerCase()} at that time.`
          : `Yes, send it to ${to === "all" ? `all ${count.toLocaleString()} customers` : `${count.toLocaleString()} ${count === 1 ? group.label.toLowerCase().replace(/s$/, "") : group.label.toLowerCase()}`}.`}</span>
      </label>

      <SendButtons count={count} ready={title.trim().length > 0 && body.trim().length >= 2} later={later} />
      {later && <p className="text-[12px] text-gray-500">The group is worked out when it goes out, so customers who start using the app before then get it too.</p>}
    </form>
  );
}
