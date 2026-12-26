import { auditHmac } from "./crypto";
import { getDb } from "./db";

/**
 * سجل تدقيق مركزي غير قابل للتعديل:
 *  - كل سجل يحمل تجزئة HMAC-SHA256 مرتبطة بالسجل السابق (سلسلة كشف تلاعب).
 *  - مشغّلات SQLite تمنع UPDATE/DELETE على الجدول.
 *  - لا تُسجَّل كلمات مرور أو رموز أو محتوى رسائل أو بيانات شخصية للعملاء — فقط معرفات ونتائج وبيانات وصفية محدودة.
 */

export interface AuditEntryInput {
  actorId?: number | null;
  actorRole?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | number | null;
  result?: "success" | "failure" | "denied" | "error";
  ip?: string | null;
  userAgent?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogRow {
  id: number;
  ts: string;
  actor_id: number | null;
  actor_role: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  result: string;
  ip: string | null;
  user_agent: string | null;
  reason: string | null;
  metadata: string | null;
  prev_hash: string | null;
  entry_hash: string;
}

const GENESIS = "GENESIS";
const FORBIDDEN_META_KEYS = /pass|secret|token|otp|mfa|cookie|authorization|email|phone|mobile|name|message|description|content|attachment/i;
const MAX_META_LEN = 1500;

/** تنظيف البيانات الوصفية: إزالة أي مفاتيح قد تحمل أسرارًا أو بيانات شخصية، وتحديد الطول */
export function sanitizeAuditMetadata(metadata: Record<string, unknown> | null | undefined): string | null {
  if (!metadata) return null;
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (FORBIDDEN_META_KEYS.test(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    } else if (typeof value === "string") {
      clean[key] = value.slice(0, 120);
    } else {
      continue;
    }
  }
  const json = JSON.stringify(clean);
  if (json === "{}") return null;
  return json.length > MAX_META_LEN ? json.slice(0, MAX_META_LEN) : json;
}

function chainPayload(row: Omit<AuditLogRow, "id" | "entry_hash">): string {
  return [
    row.prev_hash ?? "",
    row.ts,
    row.actor_id ?? "",
    row.actor_role ?? "",
    row.action,
    row.entity_type ?? "",
    row.entity_id ?? "",
    row.result,
    row.ip ?? "",
    row.user_agent ?? "",
    row.reason ?? "",
    row.metadata ?? "",
  ].join("|");
}

function computeHash(row: Omit<AuditLogRow, "id" | "entry_hash">): string {
  return auditHmac(chainPayload(row));
}

/** كتابة سجل تدقيق (داخل معاملة لضمان اتساق السلسلة) */
export function writeAudit(input: AuditEntryInput): number {
  const db = getDb();
  const ts = new Date().toISOString();
  const base = {
    ts,
    actor_id: input.actorId ?? null,
    actor_role: input.actorRole ?? null,
    action: input.action.slice(0, 80),
    entity_type: input.entityType ?? null,
    entity_id: input.entityId !== undefined && input.entityId !== null ? String(input.entityId).slice(0, 80) : null,
    result: input.result ?? "success",
    ip: input.ip ? String(input.ip).slice(0, 64) : null,
    user_agent: input.userAgent ? String(input.userAgent).slice(0, 240) : null,
    reason: input.reason ? String(input.reason).slice(0, 240) : null,
    metadata: sanitizeAuditMetadata(input.metadata),
  };
  db.exec("BEGIN IMMEDIATE");
  try {
    const last = db.prepare("SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1").get() as { entry_hash: string } | undefined;
    const prevHash = last?.entry_hash ?? GENESIS;
    const row = { ...base, prev_hash: prevHash };
    const hash = computeHash(row);
    const result = db
      .prepare(
        `INSERT INTO audit_logs (ts, actor_id, actor_role, action, entity_type, entity_id, result, ip, user_agent, reason, metadata, prev_hash, entry_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.ts,
        row.actor_id,
        row.actor_role,
        row.action,
        row.entity_type,
        row.entity_id,
        row.result,
        row.ip,
        row.user_agent,
        row.reason,
        row.metadata,
        row.prev_hash,
        hash,
      );
    db.exec("COMMIT");
    return Number(result.lastInsertRowid);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** التحقق من سلامة سلسلة سجل التدقيق بالكامل */
export function verifyAuditChain(): { ok: boolean; count: number; brokenAt: number | null } {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM audit_logs ORDER BY id ASC").all() as unknown as AuditLogRow[];
  let expectedPrev = GENESIS;
  for (const row of rows) {
    const recomputed = computeHash({
      ts: row.ts,
      actor_id: row.actor_id,
      actor_role: row.actor_role,
      action: row.action,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      result: row.result,
      ip: row.ip,
      user_agent: row.user_agent,
      reason: row.reason,
      metadata: row.metadata,
      prev_hash: row.prev_hash,
    });
    if ((row.prev_hash ?? GENESIS) !== expectedPrev || recomputed !== row.entry_hash) {
      return { ok: false, count: rows.length, brokenAt: row.id };
    }
    expectedPrev = row.entry_hash;
  }
  return { ok: true, count: rows.length, brokenAt: null };
}

export function listAuditLogs(filters: { action?: string; result?: string; actorId?: number; limit?: number } = {}): AuditLogRow[] {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filters.action) {
    where.push("action LIKE ?");
    params.push(`${filters.action}%`);
  }
  if (filters.result) {
    where.push("result = ?");
    params.push(filters.result);
  }
  if (filters.actorId) {
    where.push("actor_id = ?");
    params.push(filters.actorId);
  }
  const limit = Math.min(Math.max(filters.limit ?? 200, 1), 500);
  const sql = `SELECT * FROM audit_logs ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT ${limit}`;
  return getDb().prepare(sql).all(...params) as unknown as AuditLogRow[];
}

export function getAuditActionCounts(): { action: string; count: number }[] {
  return getDb().prepare("SELECT action, COUNT(*) AS count FROM audit_logs GROUP BY action ORDER BY count DESC LIMIT 20").all() as unknown as {
    action: string;
    count: number;
  }[];
}

/* ───────────────────────────── تنبيهات الأمان ───────────────────────────── */

export type AlertSeverity = "low" | "medium" | "high" | "critical";

export interface SecurityAlertRow {
  id: number;
  ts: string;
  type: string;
  severity: AlertSeverity;
  summary: string;
  details: string | null;
  status: "open" | "acknowledged" | "closed";
  acknowledged_by: number | null;
  acknowledged_at: string | null;
}

/** إرسال إشعار Webhook اختياري (لا يعطل العملية عند الفشل) */
function notifyWebhook(type: string, severity: AlertSeverity, summary: string): void {
  const url = process.env.SECURITY_ALERT_WEBHOOK_URL?.trim();
  if (!url) return;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, severity, summary, ts: new Date().toISOString() }),
      signal: controller.signal,
    })
      .catch(() => undefined)
      .finally(() => clearTimeout(timer));
  } catch {
    /* ignore */
  }
}

export function raiseAlert(type: string, severity: AlertSeverity, summary: string, details?: Record<string, unknown> | null): number {
  const db = getDb();
  const result = db
    .prepare("INSERT INTO security_alerts (ts, type, severity, summary, details) VALUES (?, ?, ?, ?, ?)")
    .run(new Date().toISOString(), type.slice(0, 80), severity, summary.slice(0, 240), details ? JSON.stringify(details).slice(0, 2000) : null);
  notifyWebhook(type, severity, summary);
  return Number(result.lastInsertRowid);
}

/** إنشاء تنبيه مع منع التكرار خلال مدة محددة (لتجنب إغراق التنبيهات) */
export function raiseAlertOnce(
  type: string,
  severity: AlertSeverity,
  summary: string,
  details?: Record<string, unknown> | null,
  dedupeMinutes = 15,
): number | null {
  const db = getDb();
  const since = new Date(Date.now() - dedupeMinutes * 60_000).toISOString();
  const existing = db.prepare("SELECT id FROM security_alerts WHERE type = ? AND summary = ? AND ts >= ? LIMIT 1").get(type, summary, since) as
    | { id: number }
    | undefined;
  if (existing) return null;
  return raiseAlert(type, severity, summary, details);
}

export function listAlerts(status?: string): SecurityAlertRow[] {
  const sql = status
    ? "SELECT * FROM security_alerts WHERE status = ? ORDER BY id DESC LIMIT 200"
    : "SELECT * FROM security_alerts ORDER BY id DESC LIMIT 200";
  return (status ? getDb().prepare(sql).all(status) : getDb().prepare(sql).all()) as unknown as SecurityAlertRow[];
}

export function alertCounts(): { open: number; critical: number; high: number } {
  const row = getDb()
    .prepare(
      `SELECT
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open,
        SUM(CASE WHEN status = 'open' AND severity = 'critical' THEN 1 ELSE 0 END) AS critical,
        SUM(CASE WHEN status = 'open' AND severity = 'high' THEN 1 ELSE 0 END) AS high
       FROM security_alerts`,
    )
    .get() as { open: number | null; critical: number | null; high: number | null };
  return { open: Number(row.open ?? 0), critical: Number(row.critical ?? 0), high: Number(row.high ?? 0) };
}

export function acknowledgeAlert(id: number, actorId: number): boolean {
  const result = getDb()
    .prepare("UPDATE security_alerts SET status = 'acknowledged', acknowledged_by = ?, acknowledged_at = ? WHERE id = ? AND status = 'open'")
    .run(actorId, new Date().toISOString(), id);
  return Number(result.changes) > 0;
}

export function closeAlert(id: number, actorId: number): boolean {
  const result = getDb()
    .prepare("UPDATE security_alerts SET status = 'closed', acknowledged_by = COALESCE(acknowledged_by, ?), acknowledged_at = COALESCE(acknowledged_at, ?) WHERE id = ? AND status != 'closed'")
    .run(actorId, new Date().toISOString(), id);
  return Number(result.changes) > 0;
}
