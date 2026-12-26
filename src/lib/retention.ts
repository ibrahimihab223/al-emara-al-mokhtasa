import { writeAudit } from "./audit";
import { getDb } from "./db";
import {
  anonymizeMessage,
  anonymizeQuote,
  isUnderLegalHold,
  listRetentionRules,
  logDeletion,
  type RetentionRuleRow,
} from "./db-privacy";

/**
 * تشغيل سياسة الاحتفاظ:
 *  - افتراضيًا Dry-run (لا يحذف/يخفي شيئًا).
 *  - لا يتجاوز الحجز القانوني (Legal Hold) أبدًا.
 *  - لا يحذف السجلات المالية/القانونية تلقائيًا: قواعد audit_logs / dsr_requests / incidents إجراءها "archive" (بلا حذف)،
 *    وطلبات عروض الأسعار تُجهَّل هويتها فقط وبموافقة صريحة (auto_apply=0 افتراضيًا).
 *  - كل عملية تُسجَّل في deletion_logs وسجل التدقيق (بدون بيانات شخصية).
 */

export interface RetentionCategoryPlan {
  category: string;
  description: string;
  retentionMonths: number;
  action: string;
  autoApply: boolean;
  eligible: number;
  held: number;
  processable: number;
  note?: string;
}

export interface RetentionRunOptions {
  apply?: boolean;
  categories?: string[];
  now?: Date;
  performedBy?: string;
}

export interface RetentionCategoryResult extends RetentionCategoryPlan {
  processed: number;
  anonymized: number;
  deleted: number;
  skippedHeld: number;
  applied: boolean;
}

export interface RetentionRunResult {
  dryRun: boolean;
  ranAt: string;
  categories: RetentionCategoryResult[];
  totals: { eligible: number; held: number; processed: number };
}

function monthsAgoIso(now: Date, months: number): string {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString();
}

function planForRule(rule: RetentionRuleRow, cutoffIso: string): RetentionCategoryPlan {
  const db = getDb();
  const base: RetentionCategoryPlan = {
    category: rule.category,
    description: rule.description ?? "",
    retentionMonths: rule.retention_months,
    action: rule.action,
    autoApply: Boolean(rule.auto_apply),
    eligible: 0,
    held: 0,
    processable: 0,
  };

  const countHeld = (entityType: string, ids: number[]): number => {
    const classHold = isUnderLegalHold(entityType, null);
    if (classHold) return ids.length;
    return ids.filter((id) => isUnderLegalHold(entityType, id)).length;
  };

  if (rule.category === "quote_requests" || rule.category === "contact_messages") {
    const table = rule.category;
    const rows = db.prepare(`SELECT id FROM ${table} WHERE anonymized_at IS NULL AND created_at < ?`).all(cutoffIso) as unknown as { id: number }[];
    const ids = rows.map((r) => r.id);
    const held = rule.action === "archive" ? 0 : countHeld(table, ids);
    return { ...base, eligible: ids.length, held, processable: rule.action === "archive" ? 0 : ids.length - held, note: rule.action === "archive" ? "أرشفة فقط — لا حذف تلقائي" : undefined };
  }
  if (rule.category === "marketing_consents") {
    const rows = db.prepare("SELECT id FROM consents WHERE purpose = 'marketing' AND withdrawn_at IS NOT NULL AND withdrawn_at < ?").all(cutoffIso) as unknown as { id: number }[];
    const held = countHeld("marketing_consents", rows.map((r) => r.id));
    return { ...base, eligible: rows.length, held, processable: rows.length - held };
  }
  if (rule.category === "security_alerts") {
    const rows = db.prepare("SELECT id FROM security_alerts WHERE status = 'closed' AND ts < ?").all(cutoffIso) as unknown as { id: number }[];
    return { ...base, eligible: rows.length, held: 0, processable: rows.length };
  }
  if (rule.category === "audit_logs") {
    const row = db.prepare("SELECT COUNT(*) AS c FROM audit_logs WHERE ts < ?").get(cutoffIso) as { c: number };
    return { ...base, eligible: Number(row.c), held: 0, processable: 0, note: "سجل التدقيق لا يُحذف تلقائيًا (أرشفة/احتفاظ طويل الأمد)" };
  }
  if (rule.category === "dsr_requests") {
    const row = db.prepare("SELECT COUNT(*) AS c FROM dsr_requests WHERE received_at < ?").get(cutoffIso) as { c: number };
    return { ...base, eligible: Number(row.c), held: 0, processable: 0, note: "سجلات الخصوصية تُحفظ 5 سنوات بعد النشاط — لا حذف تلقائي" };
  }
  if (rule.category === "incidents") {
    const row = db.prepare("SELECT COUNT(*) AS c FROM incidents WHERE detected_at < ?").get(cutoffIso) as { c: number };
    return { ...base, eligible: Number(row.c), held: 0, processable: 0, note: "سجلات الحوادث لا تُحذف تلقائيًا" };
  }
  if (rule.category === "backups") {
    return { ...base, note: "تدوير النسخ الاحتياطية يتم عبر أداة النسخ (BACKUP_KEEP_NUMBER)" };
  }
  return { ...base, note: "فئة غير مدعومة تلقائيًا — تتطلب معالجة يدوية" };
}

export function runRetention(opts: RetentionRunOptions = {}): RetentionRunResult {
  const db = getDb();
  const now = opts.now ?? new Date();
  const apply = Boolean(opts.apply);
  const categories = opts.categories?.map((c) => c.trim()).filter(Boolean) ?? [];
  const performedBy = opts.performedBy ?? "system:retention";
  const rules = listRetentionRules();
  const results: RetentionCategoryResult[] = [];

  for (const rule of rules) {
    const cutoffIso = monthsAgoIso(now, rule.retention_months);
    const plan = planForRule(rule, cutoffIso);
    const shouldApply = apply && plan.processable > 0 && (Boolean(rule.auto_apply) || categories.includes(rule.category));
    const result: RetentionCategoryResult = { ...plan, processed: 0, anonymized: 0, deleted: 0, skippedHeld: plan.held, applied: false };
    if (!shouldApply) {
      results.push(result);
      continue;
    }

    const reason = `retention:${rule.category}:${rule.retention_months}m`;
    const applyRows = (ids: number[], actionFn: (id: number) => boolean, entityType: string) => {
      for (const id of ids) {
        if (isUnderLegalHold(entityType, id) || isUnderLegalHold(entityType, null)) {
          result.skippedHeld += 1;
          continue;
        }
        if (actionFn(id)) {
          result.processed += 1;
          logDeletion({ entityType, entityId: id, action: rule.action, reason, performedBy });
        }
      }
    };
    const collectIds = (table: string, where: string): number[] =>
      (db.prepare(`SELECT id FROM ${table} WHERE ${where}`).all(cutoffIso) as unknown as { id: number }[]).map((r) => r.id);

    try {
      db.exec("BEGIN IMMEDIATE");
      if (rule.category === "quote_requests") {
        if (rule.action === "anonymize") {
          applyRows(collectIds("quote_requests", "anonymized_at IS NULL AND created_at < ?"), anonymizeQuote, "quote_requests");
          result.anonymized = result.processed;
        }
      } else if (rule.category === "contact_messages") {
        if (rule.action === "anonymize") {
          applyRows(collectIds("contact_messages", "anonymized_at IS NULL AND created_at < ?"), anonymizeMessage, "contact_messages");
          result.anonymized = result.processed;
        } else if (rule.action === "delete") {
          applyRows(collectIds("contact_messages", "anonymized_at IS NULL AND created_at < ?"), (id) => {
            const r = db.prepare("DELETE FROM contact_messages WHERE id = ?").run(id);
            return Number(r.changes) > 0;
          }, "contact_messages");
          result.deleted = result.processed;
        }
      } else if (rule.category === "marketing_consents") {
        applyRows(collectIds("consents", "purpose = 'marketing' AND withdrawn_at IS NOT NULL AND withdrawn_at < ?"), (id) => {
          const r = db.prepare("DELETE FROM consents WHERE id = ?").run(id);
          return Number(r.changes) > 0;
        }, "marketing_consents");
        result.deleted = result.processed;
      } else if (rule.category === "security_alerts") {
        applyRows(collectIds("security_alerts", "status = 'closed' AND ts < ?"), (id) => {
          const r = db.prepare("DELETE FROM security_alerts WHERE id = ?").run(id);
          return Number(r.changes) > 0;
        }, "security_alerts");
        result.deleted = result.processed;
      }
      db.exec("COMMIT");
      result.applied = true;
      writeAudit({
        action: `retention.${rule.category}`,
        entityType: "retention_rule",
        entityId: rule.category,
        metadata: { action: rule.action, processed: result.processed, held: result.skippedHeld, days: Math.round(rule.retention_months * 30.44) },
      });
    } catch {
      try {
        db.exec("ROLLBACK");
      } catch {
        /* ignore */
      }
      result.applied = false;
    }
    results.push(result);
  }

  return {
    dryRun: !apply,
    ranAt: now.toISOString(),
    categories: results,
    totals: {
      eligible: results.reduce((s, r) => s + r.eligible, 0),
      held: results.reduce((s, r) => s + r.held, 0),
      processed: results.reduce((s, r) => s + r.processed, 0),
    },
  };
}
