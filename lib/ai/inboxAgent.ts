import "server-only";
import { getOrdersByUser } from "@/lib/db";
import { formatGHS } from "@/lib/format";
import { listMessages, sendSupport, threadState, handoffExpired, whoWrote, type Message } from "@/lib/inbox";
import type { PublicUser } from "@/lib/auth";
import { REPLY_HOURS, CONTACT } from "@/lib/contactInfo";
import { checkLimits } from "./limits";
import { inboxPrompt } from "./prompt";
import { TOOLS, runTool, type ToolDef } from "./tools";
import { runAgent, aiEnabled, type ChatMessage } from "./provider";

/**
 * The AI that answers a signed-in customer in their account's Support chat. It can read that customer's own orders,
 * and it hands the conversation to the team (flagging the thread for the admin "Messages" page) when it should.
 */
const INBOX_TOOLS: ToolDef[] = [
  ...TOOLS.filter((t) => ["search_products", "get_product", "track_order"].includes(t.name)),
  {
    name: "my_orders",
    description: "List this signed-in customer's most recent orders: tracking number, status, payment state and method, items and total.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "hand_off_to_team",
    description: "Pass this conversation to a human team member. After calling it, tell the customer the team will reply here.",
    parameters: { type: "object", properties: { summary: { type: "string", description: "Short factual summary of what the customer needs, for the team" } }, required: ["summary"] },
  },
];

const STATUS: Record<string, string> = { placed: "Placed", confirmed: "Confirmed", packed: "Packed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };

async function myOrders(userId: string) {
  const orders = (await getOrdersByUser(userId)).slice(0, 5);
  if (!orders.length) return { orders: [], note: "This customer has no orders yet." };
  return {
    orders: orders.map((o) => ({
      tracking_number: o.trackingNumber, order_id: o.id, placed: o.createdAt, status: STATUS[o.status] ?? o.status,
      payment: o.paymentStatus === "paid" ? "paid" : "not yet paid", payment_method: o.payment.method === "pod" ? "pay on delivery" : o.payment.method === "momo" ? `Mobile Money (${o.payment.network})` : "card",
      items: o.lines.map((l) => `${l.qty} x ${l.name}`), total: formatGHS(o.total), delivery_city: o.customer.city,
    })),
  };
}

const HANDOFF_FALLBACK = `Thanks for your message. I couldn't answer it just now, so I've passed it to our team. A team member will reply here within ${REPLY_HOURS} hours.`;

const RESUMED_NOTE = `

IMPORTANT: this conversation was handed to the team more than 24 hours ago and no team member has replied yet, so you are taking it back. Start with a brief apology for the wait, then answer the customer's pending messages as best you can from your data. If it truly needs a person, call hand_off_to_team again and also give them the WhatsApp number ${CONTACT.phoneDisplay} for a faster answer.`;

/** Local-only stand-in so the flow can be tried without an API key. */
function mock(last: string): { reply: string; handoff: boolean } {
  if (/human|person|agent|refund|complain|cancel|not working|broken/i.test(last)) return { reply: `I've passed this to our team (test mode). A team member will reply here within ${REPLY_HOURS} hours.`, handoff: true };
  return { reply: "Thanks for your message (test mode). Ask me about a product, delivery or one of your orders.", handoff: false };
}

/** Writes the assistant's answer to the customer's latest support message. Returns it, or null when the AI should stay out. */
export async function replyToCustomer(user: PublicUser, opts: { resumed?: boolean } = {}): Promise<Message | null> {
  if (!aiEnabled()) return null;
  const support = (await listMessages(user.id)).filter((m) => m.type === "support");
  if (threadState(support) !== "ai") return null; // waiting for the team, or a staff member is already handling it
  const history: ChatMessage[] = support.slice(-12).map((m) => ({ role: m.dir === "out" ? "user" : "assistant", text: m.text ?? "" }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") return null;

  let handoff = false;
  try {
    let reply: string;
    if (process.env.GEMINI_API_KEY) {
      reply = (await runAgent(history, {
        system: inboxPrompt(user) + (opts.resumed ? RESUMED_NOTE : ""), tools: INBOX_TOOLS,
        run: async (name, args) => {
          if (name === "my_orders") return myOrders(user.id);
          if (name === "hand_off_to_team") { handoff = true; return { ok: true, note: `Flagged for the team. Tell the customer a team member will reply here within ${REPLY_HOURS} hours.` }; }
          return runTool(name, args);
        },
      })).reply;
    } else {
      const m = mock(history[history.length - 1].text);
      reply = m.reply; handoff = m.handoff;
    }
    return sendSupport(user.id, reply, "in", { by: "ai", needsHuman: handoff });
  } catch (e) {
    console.error("inbox AI failed", e);
    return sendSupport(user.id, HANDOFF_FALLBACK, "in", { by: "ai", needsHuman: true });
  }
}

const inFlight = new Set<string>();
const STALE_MS = 3 * 60_000;

/**
 * Called when a signed-in customer's browser checks the inbox. If their last message has waited (the AI was kept out because the
 * conversation was with the team, and the team did not reply within 24 hours), the AI assistant answers it now.
 * Does nothing while a reply is still being written (a recent message), while a staff member is handling it, or when the AI is off.
 */
export async function resumeStale(user: PublicUser): Promise<Message | null> {
  if (!aiEnabled() || inFlight.has(user.id)) return null;
  const support = (await listMessages(user.id)).filter((m) => m.type === "support");
  const last = support[support.length - 1];
  if (!last || whoWrote(last) !== "customer") return null;
  if (Date.now() - new Date(last.createdAt).getTime() < STALE_MS) return null;
  if (threadState(support) !== "ai") return null;
  if (checkLimits(`u:${user.id}`) !== "ok") return null; // same cost guards as the chat
  inFlight.add(user.id);
  try { return await replyToCustomer(user, { resumed: handoffExpired(support) }); } finally { inFlight.delete(user.id); }
}
