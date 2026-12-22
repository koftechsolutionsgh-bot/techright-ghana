/**
 * Runs once when the server starts. Every minute it asks the server to send scheduled messages that are due
 * (app/api/admin/cron/scheduled, lib/scheduled.ts). It goes through the route, with the staff key, so the sending code
 * runs exactly as it does for any other request.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const key = process.env.ADMIN_KEY;
  if (!key) return;
  const url = `http://127.0.0.1:${process.env.PORT || 3000}/api/admin/cron/scheduled`;
  const tick = () => {
    fetch(url, { method: "POST", headers: { "x-admin-key": key }, cache: "no-store" })
      .then((r) => { if (!r.ok && r.status !== 503) console.error(`scheduled messages: check failed (${r.status})`); })
      .catch(() => {}); // the server may still be starting
  };
  // unref: never keeps a build or script process alive just for this.
  setTimeout(tick, 20_000).unref();
  setInterval(tick, 60_000).unref();
}
