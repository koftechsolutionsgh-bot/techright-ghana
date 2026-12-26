import { staffRoute } from "@/lib/admin/appSession";
import { pageOf } from "@/lib/admin/appViews";
import { findUserById } from "@/lib/auth";
import { listSupportThreads, whoWrote } from "@/lib/inbox";

/** Conversations, the ones waiting for the team first. ?view=waiting for only those. */
export const GET = staffRoute("messages.reply", async ({ query }) => {
  const threads = await listSupportThreads(), waiting = threads.filter((t) => t.waitingForTeam);
  const page = pageOf(query.get("view") === "waiting" ? waiting : threads, query.get("page"));
  return { ...page, waiting: waiting.length, rows: await Promise.all(page.rows.map(async (t) => {
    const last = t.messages[t.messages.length - 1];
    return { userId: t.userId, name: (await findUserById(t.userId))?.name ?? "Unknown customer", waiting: t.waitingForTeam, state: t.state, lastAt: t.lastAt, text: last.text ?? "", from: whoWrote(last) };
  })) };
});
