import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { DATA_DIR, writeData } from "../dataDir";
import { sb, ok } from "../supabase";

/** Append-only record of who changed what (prices, stock, payments, order status, staff). */
const FILE = path.join(DATA_DIR, "audit.json");

export interface AuditEntry {
  id: string; createdAt: string; actorId: string | null; actorName: string; action: string;
  targetType?: string; targetId?: string; reason?: string; before?: unknown; after?: unknown;
}

export async function audit(e: Omit<AuditEntry, "id" | "createdAt">) {
  const entry: AuditEntry = { id: `a_${randomBytes(6).toString("hex")}`, createdAt: new Date().toISOString(), ...e };
  if (sb) {
    ok(await sb.from("audit_log").insert({
      id: entry.id, created_at: entry.createdAt, actor_id: e.actorId, actor_name: e.actorName, action: e.action,
      target_type: e.targetType ?? null, target_id: e.targetId ?? null, reason: e.reason ?? null, before: e.before ?? null, after: e.after ?? null,
    }).select("id"));
    return;
  }
  let all: AuditEntry[] = [];
  try { all = JSON.parse(await fs.readFile(FILE, "utf8")); } catch {}
  all.push(entry);
  await writeData(FILE, JSON.stringify(all, null, 2));
}

export async function listAudit(opts: { limit?: number; targetType?: string; targetId?: string } = {}): Promise<AuditEntry[]> {
  const limit = opts.limit ?? 200;
  if (sb) {
    let q = sb.from("audit_log").select("*").order("created_at", { ascending: false }).limit(limit);
    if (opts.targetType) q = q.eq("target_type", opts.targetType);
    if (opts.targetId) q = q.eq("target_id", opts.targetId);
    return (ok(await q) ?? []).map((r) => ({
      id: r.id, createdAt: r.created_at, actorId: r.actor_id, actorName: r.actor_name, action: r.action,
      targetType: r.target_type ?? undefined, targetId: r.target_id ?? undefined, reason: r.reason ?? undefined, before: r.before ?? undefined, after: r.after ?? undefined,
    }));
  }
  let all: AuditEntry[] = [];
  try { all = JSON.parse(await fs.readFile(FILE, "utf8")); } catch {}
  return all
    .filter((a) => (!opts.targetType || a.targetType === opts.targetType) && (!opts.targetId || a.targetId === opts.targetId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}
