/** The shop's AdSense account. Public by design: the same number is in public/ads.txt. */
export const ADSENSE_CLIENT = "ca-pub-7675898799662037";

/**
 * The ad unit to show, or null while ads are off. ADSENSE_SLOT is the one switch: it turns on the ad spaces and the
 * advertising wording on the privacy page together, so the page is never wrong about whether the site has ads.
 */
export function adSlot(): string | null {
  const slot = process.env.ADSENSE_SLOT?.trim() ?? "";
  return /^\d{6,20}$/.test(slot) ? slot : null;
}
