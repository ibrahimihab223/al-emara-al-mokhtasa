import { Folder, Plus } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePage } from "@/lib/admin-guard";
import { getStats } from "@/lib/db";
import { createProjectAction } from "../projects-actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminProjectsPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "users:manage", { next: `/${locale}/admin/projects` });
  const sp = await searchParams;
  const stats = getStats();
  const saved = sp.saved === "1";

  let projects: Array<{ id: number; title: string; slug: string; category: string; description: string | null; client_name: string | null; completed_at: string | null; is_visible: boolean; updated_at: string }> = [];
  try {
    const res = await fetch("/api/admin/projects", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      projects = json.projects ?? [];
    }
  } catch {
    /* ignore */
  }

  const categoryLabels: Record<string, string> = { metal: "التشطيبات", advertising: "الدعاية والإعلان", wood: "الخشب", other: "أخرى" };

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="projects" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={0}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
              <Folder className="h-6 w-6 text-gold" />
              المشاريع
            </h1>
            {saved && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
                تم الحفظ
              </span>
            )}
          </div>
        </div>
        <p className="text-sm leading-7 text-ivory/55">
          إدارة معرض المشاريع المنفذة. يمكن إضافة مشاريع حقيقية مع صور وشهادات عملاء لعرضها على الموقع.
        </p>

        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <form action={createProjectAction} className="grid gap-3 md:grid-cols-4">
            <input type="hidden" name="locale" value={locale} />
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">عنوان المشروع
              <input name="title" required className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="مثال: طلاء корпу métallique لشركة..." />
            </label>
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">الرابط المختصر (slug)
              <input name="slug" required dir="ltr" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="metal-coating-company-x" />
            </label>
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">الفئة
              <select name="category" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory">
                <option value="metal">التشطيبات المعدنية</option>
                <option value="advertising">الدعاية والإعلان</option>
                <option value="wood">التشطيبات الخشبية</option>
                <option value="other">أخرى</option>
              </select>
            </label>
            <label className="col-span-4 block text-xs text-ivory/65">وصف المشروع
              <textarea name="description" rows={3} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory focus:border-gold" placeholder="وصف موجز للمشروع..." /></label>
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">اسم العميل
              <input name="client_name" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="اسم العميل (اختياري)" /></label>
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">الموقع
              <input name="location" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="المدينة/الموقع" /></label>
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">تاريخ الإنجاز
              <input name="completed_at" type="date" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" /></label>
            <label className="col-span-4 md:col-span-1 block text-xs text-ivory/65">رابط الصورة الرئيسية
              <input name="image_url" type="url" dir="ltr" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="https://..." /></label>
            <div className="col-span-4">
              <button type="submit" className="btn-gold"><Plus className="h-4 w-4" /> إضافة مشروع</button>
            </div>
          </form>
        </div>

        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03]">
          <div className="border-b border-white/[0.07] px-6 py-4">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">قائمة المشاريع ({projects.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.07] text-ivory/45">
                  <th className="px-4 py-3">العنوان</th>
                  <th className="px-4 py-3">الفئة</th>
                  <th className="px-4 py-3">العميل</th>
                  <th className="px-4 py-3">تاريخ الإنجاز</th>
                  <th className="px-4 py-3 text-right">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {projects.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-ivory/45">لا توجد مشاريع مسجلة بعد. أضف مشروعك الأول من النموذج أعلاه.</td></tr>
                )}
                {projects.map((p) => (
                  <tr key={p.id} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-4 py-3 font-medium text-ivory">{p.title}</td>
                    <td className="px-4 py-3">{categoryLabels[p.category] || p.category}</td>
                    <td className="px-4 py-3 text-ivory/60">{p.client_name || "—"}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ivory/50">{p.completed_at || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.is_visible ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-200"}`}>
                        {p.is_visible ? "مظهر" == "مظهر" ? "مظهور" : "مخفي" : "مخفي"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
