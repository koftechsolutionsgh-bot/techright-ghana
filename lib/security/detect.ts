import { isIP } from "net";

/**
 * Works out, from one request, whether it is an attack attempt or an AI bot, and what system sent it.
 * Pure functions with no storage: lib/security/log.ts keeps the results and /suntech/security shows them.
 * Patterns are kept narrow on purpose, so a shopper searching for a product is never listed as a hacker.
 * Only the address, query and User-Agent are checked: text sent inside forms is not looked at.
 */
export type Kind = "attack" | "ai";
export interface Hit { kind: Kind; what: string; path: string }

export const HIGH_RISK = {
  sqli: "Database attack (SQL injection)",
  xss: "Script injection (XSS)",
  command: "Tried to run commands on the server",
  traversal: "Tried to read server files",
  scanner: "Hacking tool",
  staffLogin: "Wrong staff email or password",
  staffCode: "Wrong 2FA code",
  staffBlocked: "Staff sign-in blocked after too many tries",
  adminKey: "Wrong server key (ADMIN_KEY)",
  customerLogin: "Customer password guessing (blocked)",
} as const;
export const PROBES = {
  secrets: "Looking for passwords and secret files",
  backup: "Looking for backups and database copies",
  wordpress: "Looking for WordPress weak spots",
  adminPanel: "Looking for an admin or server panel",
  script: "Looking for scripts to misuse",
} as const;
const HIGH = new Set<string>(Object.values(HIGH_RISK));
export const isHighRisk = (what: string) => HIGH.has(what);

/** Repeated decoding catches double-encoded attacks; broken encoding is left as it is. */
function decode(s: string) {
  let out = s.replace(/\+/g, " ");
  for (let i = 0; i < 2; i++) { try { const d = decodeURIComponent(out); if (d === out) break; out = d; } catch { break; } }
  return out;
}

const TEXT_RULES: [RegExp, string][] = [
  [/\$\{\s*(jndi|lower|upper|env)\s*:|(;|\||&&|`|\$\()\s*(wget|curl|bash|sh|nc|cat|whoami|powershell)\s|\/bin\/(ba)?sh\b|<\?php/i, HIGH_RISK.command],
  [/(^|[\\/])\.\.[\\/]|\/etc\/(passwd|shadow)|\/proc\/self\/|\bwin\.ini\b|\bboot\.ini\b|php:\/\/(input|filter)/i, HIGH_RISK.traversal],
  [/\bunion\s+(all\s+)?select\b|['"]\s*(or|and)\s+['"]?\d+['"]?\s*=\s*['"]?\d|\binformation_schema\b|\b(pg_sleep|benchmark|sleep)\s*\(\s*\d|\bwaitfor\s+delay\b|\bxp_cmdshell\b|;\s*drop\s+table\b/i, HIGH_RISK.sqli],
  [/<\s*(script|iframe|svg|img|body)\b[^>]*(>|\bon\w+\s*=)|\bon(error|load|mouseover)\s*=|javascript:\s*\w+/i, HIGH_RISK.xss],
];
const PATH_RULES: [RegExp, string][] = [
  [/\/\.(env|git|svn|hg|aws|ssh|docker|npmrc|htpasswd|htaccess|vscode|ds_store)\b|\/(id_rsa|credentials|secrets?)(\.\w+)?$|\/(config|database|settings)\.(json|ya?ml|ini|php)$/i, PROBES.secrets],
  [/\.(sql|bak|old|swp|tar|gz|tgz|zip|rar|7z)$/i, PROBES.backup],
  [/\/(wp-login|xmlrpc|wp-config|wp-cron)\b|\/wp-admin\b|\/wlwmanifest\.xml|\/wp-(content|includes)\/.*\.php/i, PROBES.wordpress],
  [/\/(phpmyadmin|pma|adminer|administrator|cgi-bin|actuator|jenkins|solr|telescope|server-status|_ignition)(\/|\.|$)|\/manager\/html/i, PROBES.adminPanel],
  [/\/vendor\/phpunit|\.(php\d?|phtml|aspx?|jsp|cgi)$/i, PROBES.script],
];
const SCANNERS = /\b(sqlmap|nikto|nuclei|nmap|masscan|zgrab|wpscan|acunetix|nessus|openvas|dirbuster|gobuster|feroxbuster|ffuf|wfuzz|hydra|havij|metasploit|burp|netsparker|arachni|w3af|whatweb)/i;

/** What each AI company says its visitor is for. The first match wins. */
const AI_BOTS: [RegExp, string][] = [
  [/GPTBot/i, "GPTBot (OpenAI, AI training)"],
  [/OAI-SearchBot/i, "OAI-SearchBot (ChatGPT search)"],
  [/ChatGPT-User/i, "ChatGPT-User (a person asked ChatGPT)"],
  [/ClaudeBot|anthropic-ai/i, "ClaudeBot (Anthropic, AI training)"],
  [/Claude-SearchBot/i, "Claude-SearchBot (Claude search)"],
  [/Claude-User/i, "Claude-User (a person asked Claude)"],
  [/PerplexityBot/i, "PerplexityBot (Perplexity search)"],
  [/Perplexity-User/i, "Perplexity-User (a person asked Perplexity)"],
  [/Google-CloudVertexBot/i, "Google-CloudVertexBot (Google AI)"],
  [/GoogleOther/i, "GoogleOther (Google research)"],
  [/meta-external(agent|fetcher)/i, "Meta AI"],
  [/Bytespider/i, "Bytespider (ByteDance / TikTok)"],
  [/CCBot/i, "CCBot (Common Crawl)"],
  [/Amazonbot/i, "Amazonbot (Amazon)"],
  [/MistralAI-User/i, "Mistral AI"],
  [/DuckAssistBot/i, "DuckAssistBot (DuckDuckGo AI)"],
  [/cohere-(ai|training)/i, "Cohere"],
  [/DeepSeek/i, "DeepSeek"],
  [/GrokBot|xAI-/i, "Grok (xAI)"],
  [/Diffbot/i, "Diffbot"],
  [/YouBot/i, "YouBot (You.com)"],
  [/AI2Bot/i, "AI2Bot (Allen Institute)"],
  [/PetalBot/i, "PetalBot (Huawei)"],
  [/ImagesiftBot/i, "ImagesiftBot"],
  [/Timpibot/i, "Timpibot"],
  [/HeadlessChrome|Playwright|Puppeteer|Selenium/i, "Automated browser (AI agent or script)"],
];
export const aiBotName = (ua: string) => AI_BOTS.find(([re]) => re.test(ua))?.[1] ?? null;

/** Control characters out, length capped: everything here was written by whoever sent the request. */
export const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, max);

export function detect(pathname: string, search: string, ua: string): Hit | null {
  const path = decode(pathname), shown = clean(path, 160);
  for (const [re, what] of TEXT_RULES) if (re.test(path)) return { kind: "attack", what, path: shown };
  // Query values can hold private things (keys, codes, emails), so only the name of the field is kept.
  for (const pair of search.replace(/^\?/, "").split("&").slice(0, 50)) {
    const text = decode(pair.slice(0, 2000));
    for (const [re, what] of TEXT_RULES) if (re.test(text)) return { kind: "attack", what, path: clean(`${shown}?${decode(pair.split("=")[0]).slice(0, 30)}=…`, 200) };
  }
  if (SCANNERS.test(ua)) return { kind: "attack", what: HIGH_RISK.scanner, path: shown };
  for (const [re, what] of PATH_RULES) if (re.test(path)) return { kind: "attack", what, path: shown };
  const bot = aiBotName(ua);
  return bot ? { kind: "ai", what: bot, path: shown } : null;
}

/** One address in standard form, or null when it isn't an IP address. */
function toIp(raw: string) {
  const v = raw.trim().replace(/^\[(.+)\](:\d+)?$/, "$1").replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1").replace(/^::ffff:(?=\d+\.)/i, "");
  return isIP(v) ? v : null;
}

/**
 * The sender's IP, plus the other addresses the request says it came through. A sender can put a made-up address first,
 * and the real one is then among the others, so those are kept and shown as well.
 */
export function addresses(headers: Headers): { ip: string; via: string[] } {
  const parts = (headers.get("x-forwarded-for") ?? "").split(",").slice(0, 20).map((s) => s.trim()).filter(Boolean);
  const ip = parts.length ? toIp(parts[0]) ?? "unknown" : toIp(headers.get("x-real-ip") ?? "") ?? "unknown";
  const others = parts.slice(1).map(toIp).filter((v): v is string => !!v && v !== ip);
  return { ip, via: [...new Set(others)].slice(-3) };
}

/** Plain-words system, program and device from the User-Agent, which the sender writes and can fake. */
export function systemOf(ua: string): { system: string; program: string; device: string } {
  if (!ua) return { system: "System hidden", program: "Gave no name", device: "Unknown" };
  const m = (re: RegExp) => ua.match(re)?.[1];
  const system =
    /Windows NT 10/.test(ua) ? "Windows 10 or 11" : /Windows NT 6\.[23]/.test(ua) ? "Windows 8" : /Windows NT 6\.1/.test(ua) ? "Windows 7" : /Windows/.test(ua) ? "Windows (old)"
    : /iPhone|iPad|iPod/.test(ua) ? `${/iPad/.test(ua) ? "iPadOS" : "iOS"} ${m(/ OS (\d+)/) ?? ""}`.trim()
    : /Android/.test(ua) ? `Android ${m(/Android (\d+)/) ?? ""}`.trim()
    : /CrOS/.test(ua) ? "ChromeOS" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux|X11/.test(ua) ? "Linux" : "System not given";
  const scanner = m(SCANNERS), bot = aiBotName(ua);
  const tool = m(/\b(python-requests|python-urllib|aiohttp|httpx|Scrapy|curl|Wget|Go-http-client|okhttp|axios|node-fetch|undici|libwww-perl|Java|Ruby|PostmanRuntime|Dart)\b/i);
  const v = (name: string, re: RegExp) => { const n = m(re); return n ? `${name} ${n}` : null; };
  const browser = v("Edge", /Edg(?:A|iOS)?\/(\d+)/) ?? v("Opera", /(?:OPR|Opera)\/(\d+)/) ?? v("Samsung Internet", /SamsungBrowser\/(\d+)/)
    ?? v("Firefox", /(?:Firefox|FxiOS)\/(\d+)/) ?? v("Chrome", /(?:Chrome|CriOS)\/(\d+)/) ?? v("Safari", /Version\/(\d+)[\d.]* .*Safari/);
  const program = scanner ?? bot?.replace(/ \(.*/, "") ?? tool ?? browser ?? clean(ua, 40);
  const device = scanner || bot || tool || !browser ? "Program or server" : /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "Tablet" : /Mobile|iPhone/.test(ua) ? "Phone" : "Computer";
  return { system, program, device };
}
