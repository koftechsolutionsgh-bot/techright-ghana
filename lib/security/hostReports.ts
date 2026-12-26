/**
 * What Hostinger itself reported about the site, copied by hand from its service notices and malware scan (Hostinger
 * has no list of attackers' IPs to copy). Not a live feed: add new reports to the top. Times are UTC, which is Ghana time.
 */
export interface HostReport { id: string; start: string; end: string; title: string; summary: string; facts: { label: string; value: string }[]; note: string }

export const HOST_REPORTS: HostReport[] = [
  {
    id: "2026-12-26-flood",
    start: "2026-12-26T11:00:56Z",
    end: "2026-12-26T11:16:25Z",
    title: "Traffic flood",
    summary: "Hostinger saw far more requests than normal and made visitors pass an \"are you human\" check until it ended.",
    facts: [
      { label: "Requests counted", value: "11,333" },
      { label: "Different IP addresses", value: "10,598" },
      { label: "Addresses that sent only one or two", value: "98%" },
      { label: "Requests for pages that don't exist", value: "5,040 (48% of app requests)" },
      { label: "Malware found (scan finished 03:01, before the flood)", value: "None" },
    ],
    note: "So many addresses asking for missing pages usually means bots or scanners, but Hostinger did not say who they were or list their IPs. A fault in our own message badge was also sending too many requests that morning (fixed at about 11:40), so part of this may have been our own site.",
  },
];

export const hostReportsSince = (sinceMs: number) => HOST_REPORTS.filter((r) => Date.parse(r.end) >= sinceMs);
