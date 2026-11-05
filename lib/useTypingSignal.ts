import { useEffect, useRef } from "react";

const PING_EVERY = 2000; // while typing, refresh the flag this often
const IDLE_AFTER = 1200; // no key for this long counts as stopped

/**
 * Drives the "is typing…" flag for one text box. Call the returned function with the box's value on every change:
 * it says "typing" (at most every couple of seconds) and says "stopped" once the person pauses, clears the box,
 * leaves the page or the box is unmounted, so the other side's dots disappear straight away.
 */
export function useTypingSignal(url: string, body: Record<string, string> = {}, enabled = true) {
  const state = useRef({ on: false, last: 0, idle: undefined as ReturnType<typeof setTimeout> | undefined });
  const req = useRef({ url, body: JSON.stringify(body) });
  req.current = { url, body: JSON.stringify(body) };

  const send = (typing: boolean) => {
    const { url, body } = req.current;
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...JSON.parse(body), typing }), keepalive: true }).catch(() => {});
  };
  const stop = () => {
    const s = state.current;
    clearTimeout(s.idle);
    if (!s.on) return;
    s.on = false;
    s.last = 0;
    send(false);
  };

  useEffect(() => {
    const onHide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (value: string) => {
    if (!enabled) return;
    if (!value.trim()) return stop();
    const s = state.current;
    if (!s.on || Date.now() - s.last >= PING_EVERY) {
      s.on = true;
      s.last = Date.now();
      send(true);
    }
    clearTimeout(s.idle);
    s.idle = setTimeout(stop, IDLE_AFTER);
  };
}
