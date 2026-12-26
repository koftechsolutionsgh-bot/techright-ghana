import { staffRoute } from "@/lib/admin/appSession";
import { KEEP_DAYS, securityReport } from "@/lib/security/log";
import { hostReportsSince } from "@/lib/security/hostReports";

/** Owner only: attackers and AI bots. ?days=1|7|30, ?show=all|attack|ai */
export const GET = staffRoute("security.view", async ({ query }) => {
  const days = [1, 7, KEEP_DAYS].find((d) => String(d) === query.get("days")) ?? 1, show = query.get("show");
  const { visitors, ...totals } = await securityReport(days);
  const rows = visitors.filter((v) => (show !== "attack" && show !== "ai") || v.kind === show);
  return { ...totals, total: rows.length, visitors: rows.slice(0, 100), reports: show === "ai" ? [] : hostReportsSince(Date.now() - days * 864e5) };
});
