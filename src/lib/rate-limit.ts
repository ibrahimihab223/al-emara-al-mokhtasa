import { getDb } from "./db";
import { randomToken } from "./crypto";

/**
 * محدد معدل الطلبات المخزَّن في قاعدة البيانات (يبقى بعد إعادة تشغيل الخادم).
 * غير مخصص للاستخدام في Edge — يُستدعى من مسارات Node/server actions فقط.
 */
export function rateLimit(key: string, limit = 10, windowMs = 60_000): { ok: boolean; retryAfterSec: number } {
  const db = getDb();
  const now = Date.now();
  const row = db.prepare("SELECT window_start, count FROM rate_limits WHERE key = ?").get(key) as
    | { window_start: number; count: number }
    | undefined;

  if (!row || row.window_start + windowMs < now) {
    db.prepare(
      "INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = 1",
    ).run(key, now);
    if (Math.random() < 0.05) {
      try {
        db.prepare("DELETE FROM rate_limits WHERE window_start < ?").run(now - 24 * 60 * 60 * 1000);
      } catch {
        /* ignore cleanup errors */
      }
    }
    return { ok: true, retryAfterSec: 0 };
  }

  if (row.count >= limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((row.window_start + windowMs - now) / 1000)) };
  }
  db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").run(key);
  return { ok: true, retryAfterSec: 0 };
}

/** قراءة عدد المحاولات الحالية (لأغراض الاختبار/العرض) */
export function rateLimitCount(key: string): number {
  const row = getDb().prepare("SELECT count FROM rate_limits WHERE key = ?").get(key) as { count: number } | undefined;
  return row ? Number(row.count) : 0;
}

/** إعادة تعيين مفتاح محدد (للاختبارات فقط) */
export function rateLimitReset(key: string): void {
  getDb().prepare("DELETE FROM rate_limits WHERE key = ?").run(key);
}

export { randomToken as _randomToken };
