import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { aiEnabled, runChat, type ChatMessage } from "@/lib/ai/provider";
import { checkLimits } from "@/lib/ai/limits";
import { logChat } from "@/lib/ai/chatlog";

export const dynamic = "force-dynamic";
const MAX_MESSAGES = 16, MAX_CHARS = 700;

export async function POST(req: Request) {
  if (!aiEnabled()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  let body: { messages?: unknown; page?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  const raw = Array.isArray(body.messages) ? body.messages : [];
  const messages: ChatMessage[] = raw.slice(-MAX_MESSAGES).map((m: { role?: unknown; text?: unknown }) => ({
    role: (m?.role === "assistant" ? "assistant" : "user") as ChatMessage["role"],
    text: typeof m?.text === "string" ? m.text.slice(0, MAX_CHARS) : "",
  })).filter((m) => m.text.trim());
  if (!messages.length || messages[messages.length - 1].role !== "user") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  while (messages[0].role !== "user") messages.shift(); // conversations must start with the customer

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const visitor = createHash("sha256").update(ip + (process.env.AUTH_SECRET ?? "")).digest("hex").slice(0, 16);
  const limit = checkLimits(visitor);
  if (limit !== "ok") return NextResponse.json({ error: limit }, { status: 429 });

  try {
    const page = typeof body.page === "string" && /^\/[a-z0-9\-\/]{0,60}$/i.test(body.page) ? body.page : undefined;
    const { reply, toolsUsed } = await runChat(messages, page);
    await logChat({ id: `ch_${randomBytes(5).toString("hex")}`, at: new Date().toISOString(), visitor, question: messages[messages.length - 1].text, reply, tools: toolsUsed });
    return NextResponse.json({ reply });
  } catch (e) {
    console.error("chat failed", e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
