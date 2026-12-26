import { Settings } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePage } from "@/lib/admin-guard";
import { getStats } from "@/lib/db";
import { updateSettingAction } from "../settings-actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminSettingsPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "users:manage", { next: `/${locale}/admin/settings` });
  const sp = await searchParams;
  const stats = getStats();
  const saved = sp.saved === "1";

  let settings: Array<{ key: string; value: string; type: string; description: string | null; updated_at: string }> = [];
  try {
    const res = await fetch("/api/admin/settings", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      settings = json.settings ?? [];
    }
  } catch {
    /* ignore */
  }

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="settings" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={0}>
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
            <Settings className="h-6 w-6 text-gold" />
            إعدادات الموقع
          </h1>
          {saved && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
              تم الحفظ
            </span>
          )}
        </div>
        <p className="text-sm leading-7 text-ivory/55">
          تعديل بيانات الموقع الظاهرة للعملاء (الاسم، البريد، الهواتف، رابط الخريطة، رسالة الواتساب الافتراضية، ونصوص الصفحة الرئيسية).
        </p>

        {settings.length === 0 && (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center text-ivory/50">
            <p>لا توجد إعدادات مسجلة بعد.</p>
          </div>
        )}

        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] text-ivory/45">
                <th className="px-4 py-3">المفتاح</th>
                <th className="px-4 py-3">القيمة</th>
                <th className="px-4 py-3">النوع</th>
                <th className="px-4 py-3">التفاصيل</th>
                <th className="px-4 py-3">آخر تحديث</th>
                <th className="px-4 py-3 text-right">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {settings.map((s) => (
                <tr key={s.key} className="border-b border-white/[0.05] align-top last:border-0">
                  <td className="px-4 py-3 font-mono text-[11px] text-ivory/70">{s.key}</td>
                  <td className="px-4 py-3">
                    <form action={updateSettingAction} className="flex gap-2">
                      <input type="hidden" name="setting_key" value={s.key} />
                      <input type="hidden" name="setting_type" value={s.type} />
                      <input type="hidden" name="setting_description" value={s.description ?? ""} />
                      <input
                        name="setting_value"
                        defaultValue={s.value}
                        type={s.type === "url" ? "url" : s.type === "number" ? "number" : "text"}
                        className="flex-1 rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-sm text-ivory focus:border-gold"
                      />
                      <button type="submit" className="rounded-full border border-gold/30 px-3 py-1.5 text-[11px] font-semibold text-gold hover:bg-gold/10">
                        حفظ
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px] text-ivory/50">{s.type}</td>
                  <td className="px-4 py-3 text-[11px] text-ivory/50">{s.description || "—"}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-ivory/50">{new Date(s.updated_at).toLocaleString("ar-SA")}</td>
                  <td className="px-4 py-3 text-right">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
