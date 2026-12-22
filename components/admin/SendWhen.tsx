"use client";
import { input } from "./ui";

/**
 * "Send now" or "Send later" with a date and time. Times are Ghana time (GMT all year), sent as a datetime-local value
 * named sendAt (lib/scheduled.ts parseSendAt). `min` and `start` come from the server so both renders match.
 */
export default function SendWhen({ later, onChange, min, start }: { later: boolean; onChange: (later: boolean) => void; min: string; start: string }) {
  const pill = (on: boolean) => `cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/40 ${on ? "bg-ink text-white ring-ink" : "bg-white ring-black/10 hover:-translate-y-0.5"}`;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 block text-[13px] font-medium text-gray-700">When</legend>
      <div className="flex flex-wrap items-center gap-2">
        <label className={pill(!later)}><input type="radio" name="when" value="now" checked={!later} onChange={() => onChange(false)} className="sr-only" />Send now</label>
        <label className={pill(later)}><input type="radio" name="when" value="later" checked={later} onChange={() => onChange(true)} className="sr-only" />Send later</label>
      </div>
      {later && (
        <label className="block max-w-xs">
          <span className="sr-only">Date and time to send</span>
          <input type="datetime-local" name="sendAt" required min={min} defaultValue={start} step={60} className={input} />
          <span className="mt-1 block text-[11.5px] text-gray-500">Ghana time (GMT).</span>
        </label>
      )}
    </fieldset>
  );
}

