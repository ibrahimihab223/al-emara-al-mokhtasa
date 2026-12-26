import { ShieldCheck, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { CreateUserForm, ResetLinkButton } from "@/components/admin/UsersManager";
import { toggleUserActiveAction, unlockUserAction, updateUserRoleAction } from "@/app/(site)/[locale]/admin/users-actions";
import { requirePage } from "@/lib/admin-guard";
import { alertCounts } from "@/lib/audit";
import { getStats, listAdminUsers } from "@/lib/db";
import { formatDateTime } from "@/lib/i18n";
import { isSmtpConfigured } from "@/lib/mail";
import { ASSIGNABLE_ROLES, PERMISSION_LABELS_AR, ROLE_DESCRIPTIONS_AR, ROLE_LABELS_AR, ROLES, permissionsOf } from "@/lib/rbac";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminUsersPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "users:manage", { next: `/${locale}/admin/users` });
  const sp = await searchParams;

  const users = listAdminUsers();
  const stats = getStats();
  const alerts = alertCounts();

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="users" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={alerts.open}>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
            <Users className="h-6 w-6 text-gold" />
            إدارة المستخدمين والأدوار (RBAC)
          </h1>
          <p className="mt-1 text-sm text-ivory/55">
            تُفرض الصلاحيات في الخادم عند كل صفحة وإجراء ومسار API. لا يمكن تعطيل حسابك الحالي أو إزالة آخر مدير نظام أعلى نشط.
          </p>
        </div>

        {sp.saved && (
          <p className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-200">
            تم تنفيذ التحديث بنجاح وتسجيله في سجل التدقيق.
          </p>
        )}
        {sp.err && (
          <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-200">
            تعذّر تنفيذ الإجراء: {String(sp.err)} (حماية آخر Super Admin أو منع تعطيل الذات).
          </p>
        )}

        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="mb-4 font-display text-base font-bold text-ivory">إضافة مستخدم جديد</h2>
          <CreateUserForm locale={locale} smtpConfigured={isSmtpConfigured()} />
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03]">
          <div className="border-b border-white/[0.07] px-6 py-4">
            <h2 className="font-display text-base font-bold text-ivory">الحسابات المسجلة ({users.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-start text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-ivory/45">
                  <th className="px-4 py-3 text-start font-semibold">المستخدم</th>
                  <th className="px-4 py-3 text-start font-semibold">الحالة / MFA</th>
                  <th className="px-4 py-3 text-start font-semibold">آخر دخول</th>
                  <th className="px-4 py-3 text-start font-semibold">الدور</th>
                  <th className="px-4 py-3 text-start font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const locked = Boolean(u.locked_until && Date.parse(u.locked_until) > Date.now());
                  return (
                    <tr key={u.id} className="border-b border-white/[0.05] align-top last:border-0">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-ivory">{u.name}</p>
                        <p className="mt-0.5 text-ivory/55" dir="ltr">
                          {u.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 space-y-1">
                        <div className="flex flex-wrap gap-1.5">
                          <span className={u.is_active ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300" : "rounded-full bg-red-500/15 px-2 py-0.5 text-red-200"}>
                            {u.is_active ? "نشط" : "معطّل"}
                          </span>
                          <span className={u.mfa_enabled ? "rounded-full bg-gold/20 px-2 py-0.5 text-gold-300" : "rounded-full bg-white/[0.06] px-2 py-0.5 text-ivory/45"}>
                            {u.mfa_enabled ? "MFA مفعّلة" : "بلا MFA"}
                          </span>
                          {locked && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">مقفل مؤقتًا</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-ivory/55">
                        {u.last_login_at ? formatDateTime(u.last_login_at, "ar") : "لم يسجل بعد"}
                      </td>
                      <td className="px-4 py-3.5">
                        <form action={updateUserRoleAction} className="flex items-center gap-2">
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="id" value={u.id} />
                          <select name="role" defaultValue={u.role} className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-xs text-ivory">
                            {ASSIGNABLE_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS_AR[r]}
                              </option>
                            ))}
                          </select>
                          <button type="submit" className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-ivory/80 hover:border-gold hover:text-gold">
                            تحديث
                          </button>
                        </form>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-start gap-2">
                          <form action={toggleUserActiveAction}>
                            <input type="hidden" name="locale" value={locale} />
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="active" value={u.is_active ? "0" : "1"} />
                            <button
                              type="submit"
                              className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-ivory/75 hover:border-red-400/50 hover:text-red-200"
                            >
                              {u.is_active ? "تعطيل + إنهاء الجلسات" : "تفعيل"}
                            </button>
                          </form>
                          {locked && (
                            <form action={unlockUserAction}>
                              <input type="hidden" name="locale" value={locale} />
                              <input type="hidden" name="id" value={u.id} />
                              <button type="submit" className="rounded-full border border-amber-400/35 px-3 py-1 text-[11px] font-semibold text-amber-200">
                                فك القفل
                              </button>
                            </form>
                          )}
                          <ResetLinkButton locale={locale} userId={u.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* مصفوفة الأدوار */}
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ivory">
            <ShieldCheck className="h-4 w-4 text-gold" />
            مصفوفة الصلاحيات حسب الدور (10 أدوار)
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {ROLES.map((r) => {
              const perms = permissionsOf(r);
              return (
                <div key={r} className="rounded-2xl border border-white/10 bg-black/25 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-gold-300">{ROLE_LABELS_AR[r]}</p>
                    <code className="text-[10px] text-ivory/40" dir="ltr">
                      {r}
                    </code>
                  </div>
                  <p className="mt-1 leading-6 text-ivory/60">{ROLE_DESCRIPTIONS_AR[r]}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {perms.length === 0 ? (
                      <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-[10px] text-ivory/40">دون صلاحيات لوحة حالية (المرحلة الثانية)</span>
                    ) : (
                      perms.map((p) => (
                        <span key={p} className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-ivory/75">
                          {PERMISSION_LABELS_AR[p]}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
