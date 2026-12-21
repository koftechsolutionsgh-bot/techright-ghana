import { usesApp, usesWeb, type Customer } from "@/lib/customers";

/** "5 min ago", "3 days ago", "12 Mar 2026": short and readable in a list. */
export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 30 * 86400) { const d = Math.floor(s / 86400); return `${d} day${d === 1 ? "" : "s"} ago`; }
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** App / Website tags, or "Not seen yet" for accounts with no visit recorded since tracking began. */
export function ClientBadges({ c }: { c: Customer }) {
  const app = usesApp(c), web = usesWeb(c);
  return (
    <span className="flex gap-1">
      {app && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10.5px] font-bold text-violet-700">App</span>}
      {web && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10.5px] font-bold text-sky-700">Website</span>}
      {!app && !web && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10.5px] font-semibold text-gray-500">Not seen yet</span>}
    </span>
  );
}
