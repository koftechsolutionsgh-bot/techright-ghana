import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { can } from "@/lib/admin/perms";
import { askPrices, raiseCategories, undoRise } from "@/lib/admin/priceOps";
import { jsonAiEnabled } from "@/lib/ai/provider";
import { pricePage } from "@/lib/priceAdvice";
import { DEFAULT_RISE, MAX_RISE, MIN_RISE, adviceFor } from "@/lib/priceMath";

export const maxDuration = 60; // the AI can take a while

/** AI prices for the staff app. Every signed-in worker can read it, as on the website; the AI's picks come first. */
export const GET = staffRoute(null, async ({ staff }) => {
  const { source, categories, advice, last } = await pricePage();
  const rows = categories.map((c) => ({ ...c, advice: adviceFor(advice, c) ?? null }));
  return {
    managedElsewhere: source === "wc", canEdit: can(staff, "inventory.edit") && source !== "wc", aiOn: jsonAiEnabled(),
    min: MIN_RISE, max: MAX_RISE, usual: DEFAULT_RISE,
    advice: advice && { at: advice.at, by: advice.by, note: advice.note, summary: advice.summary },
    last: last && { at: last.at, by: last.by, label: last.label, count: last.changes.length },
    categories: [...rows.filter((c) => c.advice?.up), ...rows.filter((c) => !c.advice?.up)],
  };
});

/** {action: "ask", note} | {action: "raise", confirm: true, picks: [{slug, percent, stamp}]} | {action: "undo", at} */
export const POST = staffRoute("inventory.edit", async ({ staff, body }) => {
  const action = str(body.action);
  const picks = (Array.isArray(body.picks) ? body.picks.slice(0, 500) : []).map((p) => ({ slug: str(p?.slug), percent: typeof p?.percent === "number" ? p.percent : NaN, stamp: str(p?.stamp) }));
  const r = action === "ask" ? await askPrices(staff, str(body.note, 500))
    : action === "raise" ? await raiseCategories(staff, picks, body.confirm === true)
    : action === "undo" ? await undoRise(staff, str(body.at))
    : { ok: false, msg: "Unknown action" };
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg };
});
