/**
 * When the wording of each fixed page last changed (YYYY-MM-DD). The page's "Last updated" line and the sitemap's
 * lastmod both read from here, so change the date whenever you edit one of these pages.
 */
export const PAGE_UPDATED = {
  about: "2026-11-05",
  contact: "2026-11-04",
  privacy: "2026-12-23",
  privacyAds: "2026-12-28", // the wording shown once ads are on: set it to the day ADSENSE_SLOT is switched on
  dataDeletion: "2026-10-31",
  refund: "2026-11-01",
  terms: "2026-11-04",
} as const;

/** "4 November 2026" for the "Last updated" line. */
export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
