"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStaff, updateStaff } from "@/lib/admin/staff";
import { addStaff, staffOp, type StaffResult } from "@/lib/admin/staffOps";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const back = (kind: "ok" | "err", msg: string) => redirect(`/suntech/staff?${kind}=${encodeURIComponent(msg)}`);

/** Shows a generated password once: kept in a short-lived cookie instead of the URL so it isn't logged or saved in history. */
async function flashPassword(email: string, pw: string) {
  (await cookies()).set("trg-flash", JSON.stringify({ email, pw }), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/suntech/staff", maxAge: 60 });
}

// The rules and audit entries are in lib/admin/staffOps.ts, shared with the staff app.
async function finish(r: StaffResult) {
  if (r.password) await flashPassword(r.email!, r.password);
  back(r.ok ? "ok" : "err", r.msg);
}

export async function createStaffAction(formData: FormData) {
  const me = await requireStaff("staff.manage");
  await finish(await addStaff(me, { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? ""), role: String(formData.get("role") ?? "") }));
}

/** After a rename attempt: what went wrong, with the typed name kept (`n` re-mounts the form each time). */
export type RenameState = { error: string; name: string; n: number } | null;

/** Changes the name shown in the admin and on new audit entries; older entries keep the name they were made under. */
export async function renameStaffAction(_prev: RenameState, formData: FormData): Promise<RenameState> {
  const me = await requireStaff("staff.manage");
  const id = String(formData.get("id") ?? ""), name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const fail = (error: string): RenameState => ({ error, name, n: Date.now() });
  if (name.length < 2 || name.length > 60) return fail("Enter a name between 2 and 60 letters long");
  const t = await getStaff(id);
  if (!t) return fail("This person's account no longer exists");
  if (name !== t.name) {
    await updateStaff(id, { name });
    await audit({ actorId: me.id, actorName: actorLabel(me), action: "staff.rename", targetType: "staff", targetId: id, before: { name: t.name }, after: { name } });
  }
  return back("ok", name === t.name ? `${name}'s name is unchanged` : `${t.name} is now called ${name}`);
}

export async function staffOpAction(formData: FormData) {
  const me = await requireStaff("staff.manage");
  await finish(await staffOp(me, String(formData.get("id") ?? ""), String(formData.get("op") ?? ""), { role: String(formData.get("role") ?? ""), confirm: formData.get("confirm") === "yes" }));
}
