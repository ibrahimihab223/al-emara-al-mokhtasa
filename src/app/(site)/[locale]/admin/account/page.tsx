import { AlertTriangle, KeyRound, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ChangePasswordForm, DisableMfaForm, EnableMfaForm } from "@/components/admin/AccountForms";
import {
  cancelMfaSetupAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  startMfaSetupAction,
} from "@/app/(site)/[locale]/admin/account-actions";
import { requirePage } from "@/lib/admin-guard";
import { getAdminAuthById, getStats, listActiveSessionsForUser } from "@/lib/db";
import { alertCounts } from "@/lib/audit";
import { decField } from "@/lib/crypto";
import { totpAuthUri } from "@/lib/totp";
import { ROLE_DESCRIPTIONS_AR, ROLE_LABELS_AR, permissionsOf, PERMISSION_LABELS_AR } from "@/lib/rbac";
import { formatDateTime } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminAccountPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, null, { allowMustChange: true, next: `/${locale}/admin/account` });
  const sp = await searchParams;
  const mustBanner = sp.must === "1" || session.mustChangePassword;

  const user = getAdminAuthById(session.id);
  const sessions = listActiveSessionsForUser(session.id);
  const stats = getStats();
  const alerts = alertCounts();

  let pendingSecret: string | null = null;
  let pendingUri: string | null = null;
  if (user && !user.mfa_enabled && user.mfa_secret_enc) {
    try {
      pendingSecret = decField(user.mfa_secret_enc, "admin_users.mfa_secret_enc");
      if (pendingSecret) pendingUri = totpAuthUri({ secret: pendingSecret, email: user.email });
    } catch {
      pendingSecret = null;
    }
  }

  let recoveryLeft = 0;
  if (user?.mfa_recovery_hashes) {
    try {
      const parsed = JSON.parse(user.mfa_recovery_hashes) as unknown[];
      if (Array.isArray(parsed)) recoveryLeft = parsed.length;
    } catch {
      recoveryLeft = 0;
    }
  }

  const perms = permissionsOf(session.role);

  return (
    <AdminShell
      locale={locale}
      userName={session.name}
      role={session.role}
      active="account"
      unread={stats.unreadMessages}
      newCount={stats.newCount}
      openAlerts={alerts.open}
    >
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ivory">حسابي والأمان</h1>
          <p className="mt-1 text-sm text-ivory/55">
            {session.email} · الدور: <strong className="text-gold-300">{ROLE_LABELS_AR[session.role]}</strong>
          </p>
          <p className="mt-1 text-xs text-ivory/45">{ROLE_DESCRIPTIONS_AR[session.role]}</p>
        </div>

        {mustBanner && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-4 text-sm text-amber-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="font-bold">يلزم تغيير كلمة المرور المؤقتة قبل المتابعة</p>
              <p className="mt-1 text-xs text-amber-200/80">عيّن كلمة مرور جديدة خاصة بك (12 حرفًا فأكثر) للوصول إلى بقية أقسام لوحة التحكم.</p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* تغيير كلمة المرور */}
          <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ivory">
              <KeyRound className="h-4 w-4 text-gold" />
              تغيير كلمة المرور
            </h2>
            <ChangePasswordForm locale={locale} />
          </section>

          {/* المصادقة الثنائية */}
          <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
                <ShieldCheck className="h-4 w-4 text-gold" />
                المصادقة الثنائية (TOTP / MFA)
              </h2>
              <span
                className={
                  user?.mfa_enabled
                    ? "rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300"
                    : "rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-200"
                }
              >
                {user?.mfa_enabled ? "مفعّلة" : "غير مفعّلة"}
              </span>
            </div>

            {user?.mfa_enabled ? (
              <div className="space-y-3 text-xs leading-7 text-ivory/75">
                <p>حسابك محمي برموز TOTP الزمنية. رموز الاسترداد المتبقية: <strong className="text-gold-300">{recoveryLeft}</strong>.</p>
                <DisableMfaForm />
              </div>
            ) : pendingSecret && pendingUri ? (
              <div className="space-y-3">
                <EnableMfaForm secret={pendingSecret} authUri={pendingUri} />
                <form action={cancelMfaSetupAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <button type="submit" className="text-xs text-ivory/50 hover:text-ivory">
                    إلغاء الإعداد الحالي
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs leading-7 text-ivory/65">
                  أضف طبقة حماية ثانية باستخدام تطبيق مصادقة (RFC 6238) مع 10 رموز استرداد أحادية الاستخدام. يُنصح بشدة بتفعيلها لجميع الحسابات الإدارية قبل التشغيل الفعلي.
                </p>
                <form action={startMfaSetupAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <button type="submit" className="btn-gold">
                    <ShieldCheck className="h-4 w-4" />
                    بدء إعداد المصادقة الثنائية
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>

        {/* الجلسات النشطة */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
              <MonitorSmartphone className="h-4 w-4 text-gold" />
              الجلسات النشطة ({sessions.length})
            </h2>
            {sessions.length > 1 && (
              <form action={revokeOtherSessionsAction}>
                <input type="hidden" name="locale" value={locale} />
                <button type="submit" className="rounded-full border border-red-400/35 px-4 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500/15">
                  إنهاء جميع الجلسات الأخرى
                </button>
              </form>
            )}
          </div>
          <p className="mt-1 text-xs text-ivory/45">تنتهي الجلسة تلقائيًا بعد 30 دقيقة من الخمول أو 12 ساعة كحد أقصى.</p>

          <div className="mt-4 space-y-2.5">
            {sessions.map((s) => {
              const isCurrent = s.token_hash === session.tokenHash;
              return (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-xs">
                  <div className="min-w-0 space-y-1">
                    <p className="flex items-center gap-2 font-semibold text-ivory">
                      <span dir="ltr">IP: {s.ip || "direct"}</span>
                      {isCurrent && <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold-300">الجلسة الحالية</span>}
                    </p>
                    <p className="truncate text-[11px] text-ivory/50" dir="ltr">
                      {s.user_agent || "unknown-ua"}
                    </p>
                    <p className="text-[11px] text-ivory/40">
                      بدأت: {formatDateTime(s.created_at, "ar")} · آخر نشاط: {formatDateTime(s.last_seen_at, "ar")}
                    </p>
                  </div>
                  <form action={revokeSessionAction}>
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="id" value={s.id} />
                    <button type="submit" className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-ivory/75 hover:border-red-400/40 hover:text-red-200">
                      {isCurrent ? "خروج من هذه الجلسة" : "إبطال الجلسة"}
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </section>

        {/* الصلاحيات الفعلية للحساب */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="font-display text-base font-bold text-ivory">صلاحياتك الحالية في النظام</h2>
          {perms.length === 0 ? (
            <p className="mt-2 text-xs text-ivory/55">هذا الدور مخصص للمرحلة الثانية ولا يملك صلاحيات داخل لوحة الإدارة الحالية.</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {perms.map((p) => (
                <span key={p} className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-xs text-ivory/80">
                  {PERMISSION_LABELS_AR[p]} <span className="text-[10px] text-ivory/40" dir="ltr">({p})</span>
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
