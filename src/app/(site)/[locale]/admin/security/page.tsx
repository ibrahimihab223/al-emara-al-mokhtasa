import { AlertTriangle, CheckCircle2, DatabaseBackup, Lock, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { CreateBackupButton, VerifyBackupButton } from "@/components/admin/SecurityActionsClient";
import { acknowledgeAlertAction, closeAlertAction } from "@/app/(site)/[locale]/admin/security-actions";
import { requirePage } from "@/lib/admin-guard";
import { alertCounts, listAlerts } from "@/lib/audit";
import { listBackups } from "@/lib/backup";
import { getProductionSecretErrors } from "@/lib/crypto";
import { getStats, recentLoginAttempts } from "@/lib/db";
import { formatDateTime } from "@/lib/i18n";
import { hasPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function AdminSecurityPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "security:view", { next: `/${locale}/admin/security` });

  const canManage = hasPermission(session.role, "security:manage");
  const alerts = listAlerts();
  const counts = alertCounts();
  const attempts = recentLoginAttempts(15);
  const backups = listBackups();
  const secretErrors = getProductionSecretErrors();
  const stats = getStats();

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="security" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={counts.open}>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
            <ShieldCheck className="h-6 w-6 text-gold" />
            مركز الأمان والنسخ الاحتياطي
          </h1>
          <p className="mt-1 text-sm text-ivory/55">متابعة التنبيهات الأمنية، محاولات الدخول، جاهزية المفاتيح، والنسخ الاحتياطية المشفرة.</p>
        </div>

        {/* حالة الجاهزية والمفاتيح */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
            <p className="font-semibold text-ivory/50">مفاتيح التشفير والسرية</p>
            {secretErrors.length === 0 ? (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                جميع مفاتيح الإنتاج مهيأة (32 بايت)
              </p>
            ) : (
              <div className="mt-2 space-y-1 text-amber-200">
                <p className="font-bold">بيئة تطوير بمفاتيح افتراضية / نواقص:</p>
                {secretErrors.map((e) => (
                  <p key={e} dir="ltr" className="text-[11px] text-amber-200/80">
                    • {e}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
            <p className="font-semibold text-ivory/50">فحص البرمجيات الخبيثة للمرفقات</p>
            <p className="mt-2 text-sm font-bold text-ivory">
              {process.env.CLAMAV_HOST ? `ClamAV مفعّل (${process.env.CLAMAV_HOST})` : "فحص أساسي فقط (EICAR + حظر PDF النشط)"}
            </p>
            <p className="mt-1 text-[11px] text-ivory/45">الربط مع ClamAV/AV مؤسسي اختياري عبر متغير CLAMAV_HOST.</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
            <p className="font-semibold text-ivory/50">التنبيهات المفتوحة</p>
            <p className="mt-2 font-display text-2xl font-extrabold text-ivory" dir="ltr">
              {counts.open} <span className="text-xs font-normal text-red-300">({counts.critical} حرجة · {counts.high} عالية)</span>
            </p>
            <p className="mt-1 text-[11px] text-ivory/45">TRUST_PROXY={process.env.TRUST_PROXY === "1" ? "1 (مفعّل)" : "0 (مباشر)"}</p>
          </div>
        </div>

        {/* النسخ الاحتياطية */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
                <DatabaseBackup className="h-4 w-4 text-gold" />
                النسخ الاحتياطية المحلية المشفرة ({backups.length})
              </h2>
              <p className="mt-1 text-xs text-ivory/50">
                تستخدم <code dir="ltr">VACUUM INTO</code> + AES-256-GCM لكل ملف + <code dir="ltr">manifest.json</code> موقّع بـ HMAC-SHA256. النسخ خارج الموقع (Off-site) يتطلب تحديد مزود معتمد متوافق مع PDPL.
              </p>
            </div>
            {canManage && <CreateBackupButton locale={locale} />}
          </div>

          <div className="mt-4 space-y-2.5">
            {backups.length === 0 ? (
              <p className="text-xs text-ivory/45">لا توجد نسخ احتياطية محلية حتى الآن.</p>
            ) : (
              backups.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-xs">
                  <div>
                    <p className="font-mono font-bold text-gold-300" dir="ltr">
                      {b.id}
                    </p>
                    <p className="mt-0.5 text-ivory/55">
                      {b.createdAt ? formatDateTime(b.createdAt, "ar") : "-"} · {b.fileCount} ملف · {(b.totalBytes / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  {canManage && <VerifyBackupButton locale={locale} backupId={b.id} />}
                </div>
              ))
            )}
          </div>
        </section>

        {/* التنبيهات الأمنية */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ivory">
            <AlertTriangle className="h-4 w-4 text-gold" />
            التنبيهات الأمنية ({alerts.length})
          </h2>
          <div className="space-y-2.5">
            {alerts.length === 0 ? (
              <p className="text-xs text-ivory/45">لا توجد تنبيهات مسجلة.</p>
            ) : (
              alerts.map((a) => (
                <div key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          a.severity === "critical" || a.severity === "high"
                            ? "rounded-full bg-red-500/20 px-2 py-0.5 font-bold text-red-200"
                            : "rounded-full bg-amber-500/20 px-2 py-0.5 font-bold text-amber-200"
                        }
                        dir="ltr"
                      >
                        {a.severity}
                      </span>
                      <span className="font-mono text-ivory/50" dir="ltr">
                        {a.type}
                      </span>
                      <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-ivory/65" dir="ltr">
                        {a.status}
                      </span>
                    </div>
                    <p className="font-semibold text-ivory">{a.summary}</p>
                    <p className="text-[11px] text-ivory/45">{formatDateTime(a.ts, "ar")}</p>
                  </div>
                  {canManage && a.status !== "closed" && (
                    <div className="flex gap-2">
                      {a.status === "open" && (
                        <form action={acknowledgeAlertAction}>
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="id" value={a.id} />
                          <button type="submit" className="rounded-full border border-white/15 px-3 py-1 text-[11px] text-ivory/80 hover:border-gold hover:text-gold">
                            إقرار بالاطلاع
                          </button>
                        </form>
                      )}
                      <form action={closeAlertAction}>
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={a.id} />
                        <button type="submit" className="rounded-full border border-emerald-400/35 px-3 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/15">
                          إغلاق
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* محاولات الدخول الأخيرة */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-ivory">
            <Lock className="h-4 w-4 text-gold" />
            أحدث محاولات الدخول ({attempts.length})
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {attempts.map((att) => (
              <div key={att.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-mono text-ivory/75" dir="ltr">
                    {att.ip || "direct"}
                  </p>
                  <p className="text-[11px] text-ivory/40">{formatDateTime(att.ts, "ar")}</p>
                </div>
                <span className={att.success ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300" : "rounded-full bg-red-500/20 px-2 py-0.5 text-red-200"}>
                  {att.success ? "نجاح" : "فشل"}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
