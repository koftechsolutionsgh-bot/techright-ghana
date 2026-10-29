"use client";
import Link from "next/link";
import type { Message } from "@/lib/inboxTypes";
import { systemText } from "@/lib/inboxTypes";
import { fmtDate } from "@/lib/orderUi";
import { useT } from "./I18n";

/** One row in the dashboard's "Recent messages" card. */
export default function MessageLine({ m, icon }: { m: Message; icon: string }) {
  const t = useT();
  const title = m.type === "system" ? systemText(m, t).title : t("staffName");
  const body = m.type === "system" ? systemText(m, t).body : m.text;
  return (
    <li>
      <Link href="/account/inbox" className="flex items-start gap-3 rounded-xl px-2 py-3 transition hover:bg-page/60">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-page text-lg">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <b className={`truncate text-[13px] ${m.read ? "font-medium text-gray-700" : "text-ink"}`}>{title}</b>
            {!m.read && <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-brand" />}
          </span>
          <span className="block truncate text-[12px] text-gray-500">{body}</span>
          <span className="text-[11px] text-gray-400">{fmtDate(m.createdAt, true)}</span>
        </span>
      </Link>
    </li>
  );
}
