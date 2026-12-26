import { isIP } from "net";

/** One address in standard form, or null when it isn't an IP address. */
export function toIp(raw: string) {
  const v = raw.trim().replace(/^\[(.+)\](:\d+)?$/, "$1").replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1").replace(/^::ffff:(?=\d+\.)/i, "");
  return isIP(v) ? v : null;
}

/** The address that connected to Hostinger's CDN, or null when there is none. Never the part a sender can make up. */
export function visitorIp(headers: Headers): string | null {
  return toIp(headers.get("x-real-ip") ?? "") ?? toIp((headers.get("x-forwarded-for") ?? "").split(",").at(-1) ?? "");
}
