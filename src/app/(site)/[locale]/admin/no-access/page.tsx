import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePage } from "@/lib/admin-guard";
import { getStats } from "@/lib/db";
import { alertCounts } from "@/lib/audit";
import { hasPermission, ROLE_LABELS_AR } from "@/lib/rbac";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function AdminNoAccessPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, null, { allowMustChange: true, next: `/${locale}/admin/no-access` });
  const stats = getStats();
  const alerts = alertCounts();

  return (
    <AdminShell
      locale={locale}
      userName={session.name}
      role={session.role}
      active="none"
      unread={stats.unreadMessages}
      newCount={stats.newCount}
      openAlerts={alerts.open}
    >
      <div className="mx-auto max-w-lg rounded-3xl border border-amber-400/30 bg-amber-500/10 p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ivory">غير مصرح بالوصول</h1>
        <p className="mt-3 text-sm leading-7 text-ivory/75">
          دورك الحالي (<strong>{ROLE_LABELS_AR[session.role]}</strong>) لا يملك صلاحية تنفيذ هذا الإجراء أو عرض هذه الصفحة. تم تسجيل المحاولة في سجل التدقيق.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {hasPermission(session.role, "quotes:view") ? (
            <Link href={`/${locale}/admin`} className="btn-gold">
              العودة إلى لوحة الطلبات
            </Link>
          ) : null}
          <Link href={`/${locale}/admin/account`} className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-ivory/80 hover:border-gold hover:text-gold">
            صفحة حسابي والأمان
          </Link>
        </div>
      </div>
    </AdminShell>
  );
}
