/**
 * Shop contact details shown on /contact.
 * Fill in `email`, `address` and `hours` and they appear on the page automatically; empty ones are hidden.
 */
export const CONTACT = {
  phoneDisplay: "+233 24 098 6467",
  phoneLocal: "0240986467",
  email: "techrightcomputers@gmail.com",
  address: "Kokomlemle, Near City Light, Accra",
  hours: "",
};

/** Opening hours in Ghana time (UTC+0), keyed by weekday (0 = Sunday). [open hour, close hour] or null when closed. */
export const SCHEDULE: Record<number, [number, number] | null> = {
  0: null, 1: [8, 18], 2: [8, 18], 3: [8, 18], 4: [8, 18], 5: [8, 18], 6: [9, 17],
};
/** "Usually replies within N hours" shown on the contact page. */
export const REPLY_HOURS = 12;

/** Our Google Maps listing, and a directions link that opens the Maps app on phones. */
export const MAPS_URL = "https://share.google/7pjbtKJ6MPDLNdUdL";
export const DIRECTIONS_URL = "https://www.google.com/maps/dir/?api=1&destination=Techright+Computers+Ghana";

export const SUBJECTS = ["subjOrder", "subjProduct", "subjWarranty", "subjBulk", "subjOther"] as const;
export type Subject = (typeof SUBJECTS)[number];

/** Social links shown on the maintenance page. Fill in the full URLs; empty ones are hidden. */
export const SOCIALS = {
  facebook: "https://www.facebook.com/share/1GEjPtdcA9/",
  instagram: "https://www.instagram.com/techrightcomputers",
  tiktok: "",
};

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const span = (h: [number, number] | null) => (h ? `${String(h[0]).padStart(2, "0")}:00–${String(h[1]).padStart(2, "0")}:00` : "closed");

/** Opening hours from SCHEDULE as short lines, Monday first, days with the same hours joined: ["Mon–Fri 08:00–18:00", ...]. */
export function openingHoursLines(): string[] {
  const week = [1, 2, 3, 4, 5, 6, 0];
  const out: string[] = [];
  for (let i = 0; i < week.length; ) {
    let j = i;
    while (j + 1 < week.length && span(SCHEDULE[week[j + 1]]) === span(SCHEDULE[week[i]])) j++;
    const days = i === j ? DAY_SHORT[week[i]] : `${DAY_SHORT[week[i]]}–${DAY_SHORT[week[j]]}`;
    out.push(`${days} ${span(SCHEDULE[week[i]])}`);
    i = j + 1;
  }
  return out;
}
