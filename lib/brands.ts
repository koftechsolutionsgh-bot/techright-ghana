/** Official brand logos in public/brands. Brands without a file show their name as text. */
export const BRAND_LOGOS: Record<string, string> = {
  HP: "hp", Lenovo: "lenovo", Dell: "dell", Apple: "apple", Canon: "canon", Epson: "epson", "TP-Link": "tplink", Logitech: "logitech",
  Seagate: "seagate", SanDisk: "sandisk", Kingston: "kingstontechnology", Toshiba: "toshiba", Kaspersky: "kaspersky", Fortinet: "fortinet",
  Microsoft: "microsoft", PNY: "pny", Verbatim: "verbatim",
};
export const logoFor = (brand: string) => (BRAND_LOGOS[brand] ? `/brands/${BRAND_LOGOS[brand]}.svg` : null);
