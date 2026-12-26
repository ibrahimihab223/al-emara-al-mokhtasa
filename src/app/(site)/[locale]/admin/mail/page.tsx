import { Mail, Mailbox, Plus, Send, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePage } from "@/lib/admin-guard";
import { alertCounts } from "@/lib/audit";
import { getStats, listAdminUsers } from "@/lib/db";
import { listEmailLogs, listMailboxes } from "@/lib/db-mail";
import { getMailFromAddress, isSmtpConfigured } from "@/lib/mail";
import { formatDateTime } from "@/lib/i18n";
import { createMailboxAction, deleteMailboxAction, sendInviteAction, updateMailboxAction } from "../mail-actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const STATUS_LABEL: Record<string, string> = { planned: "مخطط", active: "نشط", suspended: "موقوف" };
const TYPE_LABEL: Record<string, string> = { person: "موظف/شخص", role: "دور/قسم", shared: "مشترك" };

export default async function AdminMailPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "users:manage", { next: `/${locale}/admin/mail` });
  const sp = await searchParams;
  const stats = getStats();
  const alerts = alertCounts();
  const mailboxes = listMailboxes();
  const logs = listEmailLogs(60);
  const users = listAdminUsers();
  const smtpOk = isSmtpConfigured();

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="mail" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={alerts.open}>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
            <Mail className="h-6 w-6 text-gold" />
            البريد الرسمي للموظفين والمدراء
          </h1>
          <p className="mt-1 text-sm leading-7 text-ivory/55">
            هذا السجل هو <span className="text-ivory/80">مرجع إدارة البريد الرسمي</span> داخل النظام (من يملك أي بريد، حالته، وربطه بحساب اللوحة). إنشاء/استضافة صندوق البريد الفعلي يتم عند مزود البريد (Google Workspace / Microsoft 365 / Zoho...) — النظام لا ينشئ صندوق بريد حقيقي لدى المزود تلقائيًا.
          </p>
        </div>

        {sp.saved && <p className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-200">تم الحفظ وتسجيل العملية في سجل التدقيق.</p>}
        {sp.err && <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-200">تعذر تنفيذ العملية: {String(sp.err)}</p>}

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs text-ivory/50">حالة إرسال SMTP</p>
            <p className={`mt-2 text-sm font-bold ${smtpOk ? "text-emerald-300" : "text-amber-300"}`}>{smtpOk ? "مُعد (جاهز للإرسال)" : "غير مُعد"}</p>
            <p className="mt-1 text-[11px] text-ivory/45" dir="ltr">From: {getMailFromAddress()}</p>
            <p className="mt-2 text-[11px] leading-6 text-ivory/45">اضبط SMTP_HOST/SMTP_USER/SMTP_PASS/MAIL_FROM في بيئة الخادم لتفعيل إرسال الدعوات وروابط إعادة التعيين.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs text-ivory/50">عدد البريدات المسجلة</p>
            <p className="mt-2 text-2xl font-extrabold text-ivory">{mailboxes.length}</p>
            <p className="mt-1 text-[11px] text-ivory/45">نشط: {mailboxes.filter((m) => m.status === "active").length} · مخطط: {mailboxes.filter((m) => m.status === "planned").length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs text-ivory/50">سجل الإرسال</p>
            <p className="mt-2 text-2xl font-extrabold text-ivory">{logs.length}</p>
            <p className="mt-1 text-[11px] text-ivory/45">آخر {logs.length} رسالة نظام (دعوة/إعادة تعيين/إشعار).</p>
          </div>
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ivory"><Plus className="h-4 w-4 text-gold" /> إضافة بريد رسمي (موظف/مدير/قسم)</h2>
          <form action={createMailboxAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <input type="hidden" name="locale" value={locale} />
            <label className="block text-xs text-ivory/65">الاسم
              <input name="person_name" required className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="اسم الموظف / اسم القسم" />
            </label>
            <label className="block text-xs text-ivory/65">البريد الرسمي
              <input name="email" type="email" dir="ltr" required className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder={locale === "ar" ? "البريد الرسمي" : "Official email"} />
            </label>
            <label className="block text-xs text-ivory/65">القسم
              <input name="department" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="الإدارة / المبيعات / المصنع..." />
            </label>
            <label className="block text-xs text-ivory/65">المسمى الوظيفي
              <input name="role_title" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="مدير عام / موظف مبيعات..." />
            </label>
            <label className="block text-xs text-ivory/65">النوع
              <select name="mailbox_type" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory">
                <option value="person">موظف/شخص</option>
                <option value="role">دور/قسم (مثل sales@)</option>
                <option value="shared">مشترك</option>
              </select>
            </label>
            <label className="block text-xs text-ivory/65">الحالة
              <select name="status" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory">
                <option value="planned">مخطط (لم يُنشأ عند المزود بعد)</option>
                <option value="active">نشط</option>
                <option value="suspended">موقوف</option>
              </select>
            </label>
            <label className="block text-xs text-ivory/65">مزود البريد
              <input name="provider" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="Google Workspace / Microsoft 365 / Zoho" />
            </label>
            <label className="block text-xs text-ivory/65">ربط بحساب لوحة (اختياري)
              <select name="admin_user_id" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory">
                <option value="">— بدون ربط —</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
              </select>
            </label>
            <label className="block text-xs text-ivory/65 md:col-span-2 xl:col-span-1">ملاحظات (داخلية)
              <input name="notes" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="ملاحظة إدارية" />
            </label>
            <div className="md:col-span-2 xl:col-span-3">
              <button type="submit" className="btn-gold"><Plus className="h-4 w-4" /> حفظ البريد</button>
            </div>
          </form>
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ivory"><Send className="h-4 w-4 text-gold" /> إرسال دعوة أو رابط إعادة تعيين</h2>
          <p className="mb-4 text-xs text-ivory/55">يُرسَل إلى البريد المسجل في دليل البريد أعلاه. إذا لم يكن SMTP مضبوطاً، تُسجل المحاولة في سجل الرسائل كـ "تخطٍ" دون إرسال فعلي.</p>
          <form action={sendInviteAction} className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="locale" value={locale} />
            <label className="block text-xs text-ivory/65">البريد المستلم
              <input name="email" type="email" dir="ltr" required className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder={locale === "ar" ? "البريد الرسمي" : "Official email"} />
            </label>
            <label className="block text-xs text-ivory/65">اسم المستلم
              <input name="name" required className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="اسم الموظف أو المدير" />
            </label>
            <label className="block text-xs text-ivory/65">نوع الإرسال
              <select name="reset_only" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory">
                <option value="0">دعوة دخول (with temp password)</option>
                <option value="1">رابط إعادة تعيين كلمة مرور</option>
              </select>
            </label>
            <label className="block text-xs text-ivory/65">كلمة مرور مؤقتة (اختياري)
              <input name="temp_password" type="password" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory" placeholder="تُنشأ تلقائياً إذا تُركت فارغة" />
            </label>
            <label className="block text-xs text-ivory/65">ربط ببريد رسمي (اختياري)
              <select name="mailbox_id" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory">
                <option value="">— بدون ربط —</option>
                {mailboxes.map((m) => <option key={m.id} value={m.id}>{m.email} ({m.personName})</option>)}
              </select>
            </label>
            <div className="md:col-span-3">
              <button type="submit" className="btn-gold"><Send className="h-4 w-4" /> إرسال الإيميل</button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03]">
          <div className="border-b border-white/[0.07] px-6 py-4">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory"><Mailbox className="h-4 w-4 text-gold" /> دليل البريد الرسمي ({mailboxes.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-start text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-ivory/45">
                  <th className="px-4 py-3 text-start font-semibold">الاسم / المسمى</th>
                  <th className="px-4 py-3 text-start font-semibold">البريد</th>
                  <th className="px-4 py-3 text-start font-semibold">القسم / النوع</th>
                  <th className="px-4 py-3 text-start font-semibold">الحالة / المزود</th>
                  <th className="px-4 py-3 text-start font-semibold">تحديث</th>
                </tr>
              </thead>
              <tbody>
                {mailboxes.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-ivory/45">لا توجد بريدات مسجلة بعد. أضف بريد المدير والموظفين من النموذج أعلاه.</td></tr>
                )}
                {mailboxes.map((m) => (
                  <tr key={m.id} className="border-b border-white/[0.05] align-top last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-bold text-ivory">{m.personName}</p>
                      <p className="mt-0.5 text-ivory/50">{m.roleTitle || "—"}</p>
                    </td>
                    <td className="px-4 py-3" dir="ltr"><span className="font-mono text-[11px] text-gold-200">{m.email}</span></td>
                    <td className="px-4 py-3 text-ivory/65">
                      <p>{m.department || "—"}</p>
                      <p className="mt-0.5 text-ivory/45">{TYPE_LABEL[m.mailboxType] || m.mailboxType}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${m.status === "active" ? "bg-emerald-500/15 text-emerald-300" : m.status === "suspended" ? "bg-red-500/15 text-red-200" : "bg-amber-500/15 text-amber-200"}`}>{STATUS_LABEL[m.status] || m.status}</span>
                      <p className="mt-1 text-ivory/45">{m.provider || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <details>
                        <summary className="cursor-pointer text-[11px] font-semibold text-gold hover:text-gold-300">تعديل / حذف</summary>
                        <form action={updateMailboxAction} className="mt-2 grid gap-2">
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="id" value={m.id} />
                          <input name="person_name" defaultValue={m.personName} className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory" />
                          <input name="email" defaultValue={m.email} dir="ltr" className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory" />
                          <input name="department" defaultValue={m.department || ""} placeholder="القسم" className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory" />
                          <input name="role_title" defaultValue={m.roleTitle || ""} placeholder="المسمى" className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory" />
                          <select name="mailbox_type" defaultValue={m.mailboxType} className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory">
                            <option value="person">موظف/شخص</option>
                            <option value="role">دور/قسم</option>
                            <option value="shared">مشترك</option>
                          </select>
                          <select name="status" defaultValue={m.status} className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory">
                            <option value="planned">مخطط</option>
                            <option value="active">نشط</option>
                            <option value="suspended">موقوف</option>
                          </select>
                          <input name="provider" defaultValue={m.provider || ""} placeholder="المزود" className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory" />
                          <select name="admin_user_id" defaultValue={m.adminUserId ?? ""} className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory">
                            <option value="">— بدون ربط —</option>
                            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                          </select>
                          <input name="notes" defaultValue={m.notes || ""} placeholder="ملاحظات" className="rounded-lg border border-white/10 bg-[#14161a] px-2.5 py-1.5 text-[11px] text-ivory" />
                          <button type="submit" className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-ivory/80 hover:border-gold hover:text-gold">حفظ التعديل</button>
                        </form>
                        <form action={deleteMailboxAction} className="mt-2">
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="id" value={m.id} />
                          <button type="submit" className="inline-flex items-center gap-1 rounded-full border border-red-400/30 px-3 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/10"><Trash2 className="h-3 w-3" /> حذف</button>
                        </form>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03]">
          <div className="border-b border-white/[0.07] px-6 py-4">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory"><Send className="h-4 w-4 text-gold" /> سجل رسائل النظام (آخر 60)</h2>
            <p className="mt-1 text-[11px] text-ivory/45">يُسجَّل هنا إرسال الدعوات/إعادة التعيين/الإشعارات. لا يتم تسجيل محتوى سري أو كلمات مرور.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-start text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-ivory/45">
                  <th className="px-4 py-3 text-start font-semibold">الوقت</th>
                  <th className="px-4 py-3 text-start font-semibold">إلى</th>
                  <th className="px-4 py-3 text-start font-semibold">القالب</th>
                  <th className="px-4 py-3 text-start font-semibold">الموضوع</th>
                  <th className="px-4 py-3 text-start font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-ivory/45">لا توجد رسائل مسجلة بعد.</td></tr>}
                {logs.map((l) => (
                  <tr key={l.id} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-4 py-3 text-ivory/55 whitespace-nowrap">{formatDateTime(l.createdAt, "ar")}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ivory/75" dir="ltr">{l.toEmail}</td>
                    <td className="px-4 py-3 text-ivory/60">{l.templateKey || "—"}</td>
                    <td className="px-4 py-3 text-ivory/65">{l.subject || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${l.status === "sent" ? "bg-emerald-500/15 text-emerald-300" : l.status === "failed" ? "bg-red-500/15 text-red-200" : l.status === "skipped" ? "bg-amber-500/15 text-amber-200" : "bg-white/10 text-ivory/60"}`}>{l.status}</span>
                      {l.error && <p className="mt-1 max-w-[260px] text-[10px] leading-5 text-red-200/80">{l.error}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
