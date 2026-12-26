import Link from "next/link";
import { CheckCircle2, FileSearch, ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePage } from "@/lib/admin-guard";
import { alertCounts, getAuditActionCounts, listAuditLogs, verifyAuditChain } from "@/lib/audit";
import { getStats } from "@/lib/db";
import { formatDateTime } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminAuditPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "audit:view", { next: `/${locale}/admin/audit` });
  const sp = await searchParams;
  const actionFilter = typeof sp.action === "string" ? sp.action.trim() : "";
  const resultFilter = typeof sp.result === "string" ? sp.result.trim() : "";

  const chain = verifyAuditChain();
  const logs = listAuditLogs({ action: actionFilter || undefined, result: resultFilter || undefined, limit: 250 });
  const topActions = getAuditActionCounts();
  const stats = getStats();
  const alerts = alertCounts();

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="audit" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={alerts.open}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
              <FileSearch className="h-6 w-6 text-gold" />
              سجل التدقيق المركزي (Audit Logs)
            </h1>
            <p className="mt-1 text-xs leading-6 text-ivory/55">
              سجل إلحاق فقط (Append-only) محمي بمشغّلات قاعدة البيانات وتوقيع سلسلة HMAC-SHA256، وخالٍ من كلمات المرور والمرفقات وبيانات العملاء الشخصية.
            </p>
          </div>

          <div
            className={
              chain.ok
                ? "flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-xs font-bold text-emerald-200"
                : "flex items-center gap-2 rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-xs font-bold text-red-200"
            }
          >
            {chain.ok ? <CheckCircle2 className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
            {chain.ok ? `سلامة السلسلة موثّقة (${chain.count} سجل)` : `تنبيه: انكسرت سلسلة التحقق عند السجل #${chain.brokenAt}`}
          </div>
        </div>

        {/* تصفية */}
        <form method="get" className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-xs">
          <input
            name="action"
            defaultValue={actionFilter}
            placeholder="تصفية ببادئة الحدث (مثال: auth. أو quote.)"
            dir="ltr"
            className="min-w-[220px] rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2 text-ivory focus:border-gold focus:outline-none"
          />
          <select name="result" defaultValue={resultFilter} className="rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2 text-ivory">
            <option value="">كل النتائج</option>
            <option value="success">success</option>
            <option value="failure">failure</option>
            <option value="denied">denied</option>
            <option value="error">error</option>
          </select>
          <button type="submit" className="btn-gold">
            تطبيق التصفية
          </button>
          {(actionFilter || resultFilter) && (
            <Link href={`/${locale}/admin/audit`} className="rounded-full border border-white/15 px-3.5 py-2 text-ivory/70 hover:text-gold">
              مسح
            </Link>
          )}
        </form>

        {/* ملخص الأحداث */}
        {topActions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {topActions.map((a) => (
              <Link
                key={a.action}
                href={`/${locale}/admin/audit?action=${encodeURIComponent(a.action)}`}
                className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-ivory/70 hover:border-gold/50 hover:text-gold"
                dir="ltr"
              >
                {a.action}: <strong>{a.count}</strong>
              </Link>
            ))}
          </div>
        )}

        <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.025]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-start text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-ivory/45">
                  <th className="px-4 py-3 text-start font-semibold">#</th>
                  <th className="px-4 py-3 text-start font-semibold">الوقت</th>
                  <th className="px-4 py-3 text-start font-semibold">الحدث</th>
                  <th className="px-4 py-3 text-start font-semibold">النتيجة</th>
                  <th className="px-4 py-3 text-start font-semibold">الفاعل / الدور</th>
                  <th className="px-4 py-3 text-start font-semibold">الهدف</th>
                  <th className="px-4 py-3 text-start font-semibold">IP / التفاصيل</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-ivory/45">
                      لا توجد سجلات مطابقة.
                    </td>
                  </tr>
                ) : (
                  logs.map((row) => (
                    <tr key={row.id} className="border-b border-white/[0.05] last:border-0">
                      <td className="px-4 py-3 font-mono text-ivory/50" dir="ltr">
                        {row.id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ivory/60">{formatDateTime(row.ts, "ar")}</td>
                      <td className="px-4 py-3 font-mono font-bold text-gold-300" dir="ltr">
                        {row.action}
                      </td>
                      <td className="px-4 py-3" dir="ltr">
                        <span
                          className={
                            row.result === "success"
                              ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300"
                              : row.result === "denied"
                                ? "rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200"
                                : "rounded-full bg-red-500/20 px-2 py-0.5 text-red-200"
                          }
                        >
                          {row.result}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ivory/75" dir="ltr">
                        {row.actor_id ? `#${row.actor_id}` : "anon"} {row.actor_role ? `(${row.actor_role})` : ""}
                      </td>
                      <td className="px-4 py-3 text-ivory/65" dir="ltr">
                        {row.entity_type ? `${row.entity_type}:${row.entity_id ?? "-"}` : "-"}
                      </td>
                      <td className="max-w-[300px] truncate px-4 py-3 text-ivory/55" dir="ltr">
                        {row.ip || "-"} {row.reason ? `· ${row.reason}` : ""} {row.metadata ? `· ${row.metadata}` : ""}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
