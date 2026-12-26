import { StaffError, staffRoute } from "@/lib/admin/appSession";
import { removePushToken, savePushToken, staffKey } from "@/lib/push";

const valid = (t: unknown): t is string => typeof t === "string" && t.length >= 20 && t.length <= 4096 && /^[\w:.\-]+$/.test(t);

/** The staff app registers its phone for alerts after sign-in (lib/staffAlerts.ts decides who gets which). */
export const POST = staffRoute(null, async ({ staff, body }) => {
  if (!valid(body.token)) throw new StaffError(400, "invalid_token", "This phone couldn't be registered for alerts.");
  await savePushToken(staffKey(staff.id), body.token, body.platform === "ios" ? "ios" : "android");
  return { ok: true };
});

/** Signing out stops alerts to that phone. */
export const DELETE = staffRoute(null, async ({ staff, body }) => {
  if (valid(body.token)) await removePushToken(body.token, staffKey(staff.id));
  return { ok: true };
});
