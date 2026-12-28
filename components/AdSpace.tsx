import AdUnit from "./AdUnit";
import { ADSENSE_CLIENT, adSlot } from "@/lib/ads";

/**
 * An ad at the bottom of a listing page, or nothing while ads are off. Only for category, department and search pages
 * that have products: never product, cart, checkout, sign-in, account or order pages. `page` gives each address its own ad.
 */
export default function AdSpace({ page }: { page: string }) {
  const slot = adSlot();
  return slot ? <AdUnit key={page} client={ADSENSE_CLIENT} slot={slot} /> : null;
}
