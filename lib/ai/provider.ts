import "server-only";
import { systemPrompt } from "./prompt";
import { TOOLS, runTool, searchProducts, trackOrder, type ToolDef } from "./tools";

export interface ChatMessage { role: "user" | "assistant"; text: string }
export interface ChatResult { reply: string; toolsUsed: string[] }

/**
 * The chat assistant's brain. Everything provider-specific lives in this file, so switching from Gemini to another
 * model means rewriting only `runGemini`. Set GEMINI_API_KEY (and optionally GEMINI_MODEL) to turn the assistant on.
 * AI_PROVIDER=mock gives a scripted stand-in for local testing; it is ignored in production.
 */
export const aiEnabled = () => !!process.env.GEMINI_API_KEY || mockOn();
const mockOn = () => process.env.AI_PROVIDER === "mock" && process.env.NODE_ENV !== "production";

const MODEL = () => process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const MAX_TOOL_ROUNDS = 5;

type Part = { text?: string; functionCall?: { name: string; args?: Record<string, unknown> }; functionResponse?: { name: string; response: unknown }; [k: string]: unknown };
type Content = { role: "user" | "model"; parts: Part[] };

/** Models to try in order: the configured one, then others, so one busy or hung model does not take the assistant down. */
const MODELS = () => [...new Set([MODEL(), process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest", "gemini-flash-latest"])];
// A model that was busy, hung or missing is skipped for a few minutes, so customers are not kept waiting on it again and again.
const cooldown = new Map<string, number>();
const COOL_MS = 3 * 60_000;

/** One generateContent call. Thinking is kept minimal for speed and cost; models that do not accept that setting are retried without it.
 *  If a model is busy (429/500/503), hangs (9 s) or does not exist (404), it moves straight on to the next model. */
async function callGemini(body: Record<string, unknown>, slow?: { generationConfig: Record<string, unknown>; timeoutMs: number }): Promise<Response> {
  const send = (model: string, thinking: boolean) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ ...body, generationConfig: { temperature: 0.3, maxOutputTokens: 1800, ...slow?.generationConfig, ...(thinking ? { thinkingConfig: { thinkingLevel: "minimal" } } : {}) } }),
    signal: AbortSignal.timeout(slow?.timeoutMs ?? 9_000),
  });
  const all = MODELS();
  const ready = all.filter((m) => (cooldown.get(m) ?? 0) < Date.now());
  const order = ready.length ? ready : all; // everything cooling down: try them all anyway
  let last: Response | null = null, lastErr: unknown;
  for (const model of order) {
    let thinking = true;
    for (let tries = 0; tries < 2; tries++) {
      let r: Response;
      try { r = await send(model, thinking); } catch (e) { lastErr = e; if (!slow) cooldown.set(model, Date.now() + COOL_MS); break; } // a long staff question timing out says nothing about the chat
      if (r.status === 400 && thinking && /thinking/i.test(await r.clone().text())) { thinking = false; continue; }
      if (r.ok) { cooldown.delete(model); return r; }
      last = r;
      if (![404, 429, 500, 503].includes(r.status)) return r; // a real error (bad key, bad request): another model will not help
      cooldown.set(model, Date.now() + COOL_MS);
      break;
    }
  }
  if (last) return last;
  throw lastErr ?? new Error("Gemini unreachable");
}

/** One question answered as JSON in the shape of `schema` (staff tools such as AI prices). Needs a real key: there is no scripted stand-in. */
export const jsonAiEnabled = () => !!process.env.GEMINI_API_KEY;
export async function askJson(system: string, question: string, schema: Record<string, unknown>): Promise<unknown> {
  const r = await callGemini(
    { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: question }] }] },
    { generationConfig: { maxOutputTokens: 8000, responseMimeType: "application/json", responseSchema: schema }, timeoutMs: 18_000 },
  );
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const data = await r.json();
  return JSON.parse(((data.candidates?.[0]?.content?.parts ?? []) as Part[]).map((p) => p.text ?? "").join(""));
}

/** What an agent needs: its instructions, the tools it may call and how to run them. */
export interface AgentConfig { system: string; tools: ToolDef[]; run: (name: string, args: Record<string, unknown>) => Promise<unknown> }

export async function runAgent(messages: ChatMessage[], cfg: AgentConfig): Promise<ChatResult> {
  const contents: Content[] = messages.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text }] }));
  const toolsUsed: string[] = [];
  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const r = await callGemini({ systemInstruction: { parts: [{ text: cfg.system }] }, contents, tools: [{ functionDeclarations: cfg.tools }] });
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const data = await r.json();
    const content: Content | undefined = data.candidates?.[0]?.content;
    const parts = content?.parts ?? [];
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) {
      const reply = parts.map((p) => p.text ?? "").join("").trim();
      if (!reply) throw new Error(`Gemini returned no text (finish: ${data.candidates?.[0]?.finishReason ?? "unknown"})`);
      return { reply, toolsUsed };
    }
    contents.push({ role: "model", parts }); // keep the model's parts exactly as received
    const answers: Part[] = [];
    for (const c of calls) {
      const name = c.functionCall!.name;
      toolsUsed.push(name);
      let result: unknown;
      try { result = await cfg.run(name, c.functionCall!.args ?? {}); } catch (e) { result = { error: "The lookup failed. Offer to pass the request to the team." }; console.error("AI tool error", name, e); }
      answers.push({ functionResponse: { name, response: { result } } });
    }
    contents.push({ role: "user", parts: answers });
  }
  throw new Error("Too many tool rounds");
}

/** Local-only scripted assistant so the chat window and tools can be tried without an API key. */
async function runMock(messages: ChatMessage[]): Promise<ChatResult> {
  const last = messages[messages.length - 1].text;
  const code = last.match(/\b(?:TRK|TRG)-[A-Z0-9]{4,14}\b/i)?.[0];
  if (code) {
    const o = await trackOrder(code) as { found: boolean; status?: string; note?: string };
    return { reply: o.found ? `Your order is currently: **${o.status}**.` : (o.note ?? "I couldn't find that order."), toolsUsed: ["track_order"] };
  }
  if (/^(hi|hello|hey|good (morning|afternoon|evening))\b/i.test(last.trim())) return { reply: "Hello! I'm the TechRight Assistant (test mode). Ask me about a product, or give me an order tracking number.", toolsUsed: [] };
  const s = await searchProducts(last) as { results: { name: string; link: string; price: string }[] };
  if (!s.results.length) return { reply: "I couldn't find that in our catalogue. Would you like the team to follow up? Please send your name and phone number.", toolsUsed: ["search_products"] };
  return { reply: "Here are some options (test mode):\n" + s.results.slice(0, 3).map((p) => `• [${p.name}](${p.link}) – ${p.price}`).join("\n"), toolsUsed: ["search_products"] };
}

export async function runChat(messages: ChatMessage[], page?: string): Promise<ChatResult> {
  return process.env.GEMINI_API_KEY ? runAgent(messages, { system: systemPrompt(page), tools: TOOLS, run: runTool }) : runMock(messages);
}
