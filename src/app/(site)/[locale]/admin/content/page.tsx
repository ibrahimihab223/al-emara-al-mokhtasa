import { FileText, Save } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePage } from "@/lib/admin-guard";
import { getStats } from "@/lib/db";
import { updateContentAction } from "../content-actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminContentPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const viewLocale = raw === "en" ? "en" : "ar";
  const session = await requirePage(viewLocale, "users:manage", { next: `/${viewLocale}/admin/content` });
  const sp = await searchParams;
  const stats = getStats();
  const saved = sp.saved === "1";

  const editLocale = (sp.locale as string) === "en" ? "en" : "ar";

  let content: Array<{ key: string; title: string; body: string | null; image_url: string | null; link_url: string | null; is_visible: boolean; sort_order: number; updated_at: string }> = [];
  try {
    const res = await fetch(`/api/admin/content?locale=${editLocale}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      content = json.content ?? [];
    }
  } catch {
    /* ignore */
  }

  return (
    <AdminShell locale={viewLocale} userName={session.name} role={session.role} active="content" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={0}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
              <FileText className="h-6 w-6 text-gold" />
              محتوى الصفحات
            </h1>
            {saved && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
                تم الحفظ
              </span>
            )}
          </div>
          <div className="flex gap-1">
            <a
              href={`/${viewLocale}/admin/content?locale=ar`}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${editLocale === "ar" ? "bg-gold text-ink" : "border border-white/10 text-ivory/60 hover:bg-white/[0.06]"}`}
            >
              العربية
            </a>
            <a
              href={`/${viewLocale}/admin/content?locale=en`}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${editLocale === "en" ? "bg-gold text-ink" : "border border-white/10 text-ivory/60 hover:bg-white/[0.06]"}`}
            >
              English
            </a>
          </div>
        </div>
        <p className="text-sm leading-7 text-ivory/55">
          تعديل محتوى الصفحات الظاهرة للعملاء حسب اللغة المختارة.
        </p>

        {content.length === 0 && (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center text-ivory/50">
            <p>لا توجد محتوى مسجل للغة المختارة.</p>
          </div>
        )}

        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] text-ivory/45">
                <th className="px-4 py-3">المفتاح</th>
                <th className="px-4 py-3">العنوان</th>
                <th className="px-4 py-3">النص</th>
                <th className="px-4 py-3">الرابط</th>
                <th className="px-4 py-3 text-right">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {content.map((c) => (
                <tr key={`${c.key}:${editLocale}`} className="border-b border-white/[0.05] align-top last:border-0">
                  <td className="px-4 py-3 font-mono text-[11px] text-ivory/70">{c.key}</td>
                  <td className="px-4 py-3">
                    <form action={updateContentAction} className="flex gap-2">
                      <input type="hidden" name="content_key" value={c.key} />
                      <input type="hidden" name="locale" value={editLocale} />
                      <input
                        name="title"
                        defaultValue={c.title}
                        className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-sm text-ivory focus:border-gold"
                      />
                      <button type="submit" className="rounded-full border border-gold/30 px-3 py-1.5 text-[11px] font-semibold text-gold hover:bg-gold/10">
                        حفظ
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3">
                    <form action={updateContentAction} className="flex gap-2">
                      <input type="hidden" name="content_key" value={c.key} />
                      <input type="hidden" name="locale" value={editLocale} />
                      <textarea
                        name="body"
                        defaultValue={c.body ?? ""}
                        rows={2}
                        className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-sm text-ivory focus:border-gold"
                      />
                      <button type="submit" className="rounded-full border border-gold/30 px-3 py-1.5 text-[11px] font-semibold text-gold hover:bg-gold/10">
                        حفظ
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      defaultValue={c.link_url ?? ""}
                      type="url"
                      className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-sm text-ivory focus:border-gold"
                    />
                  </td>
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
