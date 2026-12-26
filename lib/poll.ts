/**
 * A polite repeating check for the browser. One request at a time; nothing is sent while the page is hidden; failures
 * wait longer and longer (up to `maxDelay`, or what the server's Retry-After asks); "stop" (signed out) ends the timer.
 * Coming back to the page checks again, but never sooner than the next check was due.
 */
export type PollResult = "ok" | "stop" | { retryAfterMs: number };
type Page = Pick<Document, "hidden" | "addEventListener" | "removeEventListener">;

interface Options {
  /** Does one check. Throwing counts as a failure. The signal aborts when polling stops or the check takes too long. */
  run: (signal: AbortSignal) => Promise<PollResult>;
  every: number;
  /** false: the first check waits `every` (the page already has fresh data). */
  now?: boolean;
  maxDelay?: number;
  timeout?: number;
  page?: Page;
}

export function startPolling({ run, every, now = true, maxDelay = 5 * 60_000, timeout = 15_000, page = document }: Options) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inFlight: AbortController | null = null;
  let closed = false, ended = false, again = false, fails = 0, dueAt = now ? 0 : Date.now() + every;

  const schedule = () => {
    clearTimeout(timer);
    if (!closed && !ended && !page.hidden) timer = setTimeout(check, Math.max(0, dueAt - Date.now()));
  };

  async function check() {
    if (closed || inFlight || page.hidden) return;
    clearTimeout(timer);
    again = false;
    const ctl = (inFlight = new AbortController());
    const limit = setTimeout(() => ctl.abort(), timeout);
    let result: PollResult | null = null;
    try { result = await run(ctl.signal); } catch { /* a failure: wait longer */ }
    clearTimeout(limit);
    inFlight = null;
    if (closed) return;
    ended = result === "stop";
    if (result === "ok" || ended) { fails = 0; dueAt = Date.now() + every; }
    else {
      fails++;
      // Up to 20% extra, so browsers that failed together don't all come back together.
      const wait = Math.min(maxDelay, every * 2 ** Math.min(fails, 10)) * (1 + Math.random() * 0.2);
      dueAt = Date.now() + Math.max(wait, result && typeof result === "object" ? result.retryAfterMs : 0);
    }
    if (again && result === "ok") void check();
    else schedule();
  }

  const onVisibility = () => {
    if (page.hidden) return clearTimeout(timer);
    if (Date.now() >= dueAt) void check();
    else schedule();
  };
  page.addEventListener("visibilitychange", onVisibility);
  if (now) void check();
  else schedule();

  return {
    /** Checks now (after reading a message). Joins a check already running, and does nothing after a failure or sign-out. */
    refresh() {
      if (fails || ended) return;
      if (inFlight) again = true;
      else void check();
    },
    stop() {
      closed = true;
      clearTimeout(timer);
      inFlight?.abort();
      page.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/** Milliseconds a Retry-After header asks for (seconds form only), at most an hour; 0 when there is none. */
export function retryAfterMs(headers: Headers) {
  const s = Number(headers.get("retry-after"));
  return Number.isFinite(s) && s > 0 ? Math.min(s, 3600) * 1000 : 0;
}
