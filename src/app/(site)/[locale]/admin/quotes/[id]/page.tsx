import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Paperclip,
  Phone,
  Ruler,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import { metaFromHeaders } from "@/lib/auth";
import { requirePage } from "@/lib/admin-guard";
import { alertCounts, writeAudit } from "@/lib/audit";
import { getQuote, getStats } from "@/lib/db";
import { isUnderLegalHold } from "@/lib/db-privacy";
import { hasPermission } from "@/lib/rbac";
import { AdminShell, StatusBadge, sectorLabel } from "@/components/admin/AdminShell";
import { formatDateTime } from "@/lib/i18n";
import { updateQuoteAction } from "../../actions";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("966")) return digits;
  if (digits.startsWith("0")) return `966${digits.slice(1)}`;
  if (digits.length === 9) return `966${digits}`;
  return digits;
}

export default async function AdminQuoteDetailPage({ params, searchParams }: Props) {
  const { locale: raw, id: rawId } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "quotes:view", { next: `/${locale}/admin/quotes/${rawId}` });
  const meta = await metaFromHeaders();

  const id = Number(rawId);
  const quote = Number.isInteger(id) && id > 0 ? getQuote(id) : null;
  const stats = getStats();
  const alerts = alertCounts();
  const base = `/${locale}/admin`;
  const sp = await searchParams;
  const saved = sp.saved === "1";

  const canManage = hasPermission(session.role, "quotes:manage");
  const canDownload = hasPermission(session.role, "attachments:download");

  if (quote) {
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "quote.view",
      entityType: "quote",
      entityId: quote.id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
  }

  if (!quote) {
    return (
      <AdminShell locale={locale} userName={session.name} role={session.role} active="quotes" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={alerts.open}>
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-20 text-center">
          <p className="font-display text-xl font-bold text-ivory">الطلب غير موجود</p>
          <p className="mt-2 text-sm text-ivory/50">ربما تم حذف الطلب أو أن الرابط غير صحيح.</p>
          <Link href={base} className="mt-6 rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-ivory/75 transition hover:border-gold hover:text-gold">
            العودة إلى الطلبات
          </Link>
        </div>
      </AdminShell>
    );
  }

  const legalHold = isUnderLegalHold("quote_requests", quote.id) || isUnderLegalHold("quote_requests", null);
  const isImage = Boolean(quote.attachment_mime && /^image\/(jpeg|png|webp)$/.test(quote.attachment_mime));

  const detailRows: { icon: ReactNode; label: string; value: string | null }[] = [
    { icon: <Layers className="h-4 w-4" />, label: "القطاع", value: sectorLabel(quote.sector) },
    { icon: <FileText className="h-4 w-4" />, label: "الخدمة المطلوبة", value: quote.service },
    { icon: <FileText className="h-4 w-4" />, label: "التشطيب المطلوب", value: quote.finish },
    { icon: <MapPin className="h-4 w-4" />, label: "مكان الاستخدام", value: quote.usage },
    { icon: <Ruler className="h-4 w-4" />, label: "المقاسات", value: quote.dimensions },
    { icon: <Layers className="h-4 w-4" />, label: "الكميات", value: quote.quantity },
    { icon: <MapPin className="h-4 w-4" />, label: "المدينة", value: quote.city },
    { icon: <Clock className="h-4 w-4" />, label: "الموعد المطلوب", value: quote.timeline },
    { icon: <FileText className="h-4 w-4" />, label: "الميزانية التقديرية", value: quote.budget },
  ].filter((row) => row.value);

  const prefLabel =
    quote.preferred_contact === "whatsapp" ? "واتساب" : quote.preferred_contact === "email" ? "بريد إلكتروني" : "اتصال هاتفي";

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="quotes" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={alerts.open}>
      <Link href={base} className="inline-flex items-center gap-2 text-xs font-semibold text-ivory/50 transition hover:text-gold">
        <ArrowRight className="h-3.5 w-3.5" />
        العودة إلى الطلبات
      </Link>

      {saved && (
        <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-200">
          <CheckCircle2 className="h-4.5 w-4.5" />
          تم حفظ تحديث الحالة والملاحظات بنجاح.
        </div>
      )}

      {legalHold && (
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-200">
          <Lock className="h-4 w-4 shrink-0" />
          هذا الطلب خاضع لحجز قانوني نشط (Legal Hold) — يُمنع إتلافه أو إخفاؤه تلقائيًا.
        </div>
      )}

      {/* رأس الطلب */}
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold font-serif text-xl italic text-ink" dir="ltr">
            #{quote.id}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-extrabold text-ivory" dir="ltr">
                {quote.ref ?? `#${quote.id}`}
              </h1>
              <StatusBadge status={quote.status} />
            </div>
            <p className="mt-1.5 text-xs text-ivory/45">
              أُنشئ في {formatDateTime(quote.created_at, "ar")} · آخر تحديث {formatDateTime(quote.updated_at, "ar")}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ivory/40">
              <ShieldCheck className="h-3.5 w-3.5 text-gold" />
              إشعار الخصوصية: {quote.privacy_notice_version || "1.0"} · الموافقة التسويقية: {quote.marketing_consent ? "نعم" : "لا"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${quote.phone}`} className="inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-xs font-bold text-ink transition hover:bg-gold-300">
            <Phone className="h-3.5 w-3.5" />
            اتصال بالعميل
          </a>
          <a
            href={`https://wa.me/${waNumber(quote.phone)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#25D366]/35 bg-[#25D366]/10 px-4 py-2 text-xs font-bold text-[#4ade80] transition hover:bg-[#25D366]/20"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            واتساب
          </a>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7 xl:col-span-8">
          <section className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-ivory">وصف المشروع / المتطلبات</h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-9 text-ivory/75">{quote.description}</p>

            {detailRows.length > 0 && (
              <dl className="mt-6 grid gap-3 border-t border-white/[0.06] pt-5 sm:grid-cols-2">
                {detailRows.map((row) => (
                  <div key={row.label} className="flex items-start gap-3 rounded-2xl bg-white/[0.03] px-4 py-3">
                    <span className="mt-0.5 text-gold">{row.icon}</span>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-ivory/40">{row.label}</dt>
                      <dd className="mt-0.5 break-words text-sm font-semibold text-ivory/85">{row.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {/* المرفق */}
          <section className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
              <Paperclip className="h-4 w-4 text-gold" />
              المرفق
            </h2>
            {quote.attachment ? (
              canDownload ? (
                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
                        <FileText className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ivory" dir="auto">
                          {quote.attachment_name || "مرفق"}
                        </p>
                        <p className="text-[11px] text-ivory/40">ملف مشفر AES-256-GCM — يُفك تشفيره في الذاكرة ويُسجّل كل تحميل في سجل التدقيق</p>
                      </div>
                    </div>
                    <a
                      href={`/api/admin/attachments/${quote.id}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-bold text-gold-300 transition hover:bg-gold hover:text-ink"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      تحميل المرفق
                    </a>
                  </div>
                  {isImage && (
                    <a
                      href={`/api/admin/attachments/${quote.id}?inline=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 block overflow-hidden rounded-2xl border border-white/10 bg-ink/40"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/admin/attachments/${quote.id}?inline=1`}
                        alt={quote.attachment_name || "مرفق الطلب"}
                        className="max-h-[420px] w-full object-contain"
                      />
                    </a>
                  )}
                </div>
              ) : (
                <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-ivory/55">
                  يوجد مرفق لهذا الطلب، لكن دورك الحالي لا يملك صلاحية تنزيل المرفقات (<code dir="ltr">attachments:download</code>).
                </p>
              )
            ) : (
              <p className="mt-3 text-sm text-ivory/40">لم يُرفق العميل أي ملف مع هذا الطلب.</p>
            )}
          </section>
        </div>

        {/* العميل + الحالة */}
        <div className="space-y-5 lg:col-span-5 xl:col-span-4">
          <section className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-ivory">بيانات العميل</h2>
            <dl className="mt-4 space-y-3.5 text-sm">
              <div className="flex items-start gap-3">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <dt className="text-[11px] text-ivory/40">الاسم</dt>
                  <dd className="font-semibold text-ivory">{quote.name}</dd>
                </div>
              </div>
              {quote.company && (
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <div>
                    <dt className="text-[11px] text-ivory/40">الجهة / الشركة</dt>
                    <dd className="font-semibold text-ivory">{quote.company}</dd>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <dt className="text-[11px] text-ivory/40">رقم الجوال</dt>
                  <dd>
                    <a href={`tel:${quote.phone}`} className="font-semibold text-ivory transition hover:text-gold" dir="ltr">
                      {quote.phone}
                    </a>
                  </dd>
                </div>
              </div>
              {quote.email && (
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <div>
                    <dt className="text-[11px] text-ivory/40">البريد الإلكتروني</dt>
                    <dd>
                      <a href={`mailto:${quote.email}`} className="break-all font-semibold text-ivory transition hover:text-gold" dir="ltr">
                        {quote.email}
                      </a>
                    </dd>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <dt className="text-[11px] text-ivory/40">طريقة التواصل المفضلة</dt>
                  <dd className="font-semibold text-ivory">{prefLabel}</dd>
                </div>
              </div>
            </dl>
          </section>

          <section className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-ivory">متابعة الطلب</h2>
            {canManage ? (
              <form action={updateQuoteAction} className="mt-4 space-y-4">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="id" value={quote.id} />
                <div>
                  <label htmlFor="status" className="mb-2 block text-xs font-semibold text-ivory/60">
                    حالة الطلب
                  </label>
                  <select
                    id="status"
                    name="status"
                    defaultValue={quote.status}
                    className="w-full rounded-xl border border-white/10 bg-[#14161a] px-4 py-3 text-sm text-ivory transition focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/15"
                  >
                    <option value="new">جديد — بانتظار المراجعة</option>
                    <option value="review">قيد المراجعة — جاري إعداد العرض</option>
                    <option value="quoted">تم التسعير — أُرسل العرض للعميل</option>
                    <option value="closed">مغلق — مكتمل أو ملغى</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="notes" className="mb-2 block text-xs font-semibold text-ivory/60">
                    ملاحظات داخلية (مشفّرة عند التخزين)
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={5}
                    defaultValue={quote.admin_notes ?? ""}
                    placeholder="مثال: تم إرسال العرض على الواتساب بتاريخ…"
                    className="w-full resize-y rounded-xl border border-white/10 bg-[#14161a] px-4 py-3 text-sm leading-7 text-ivory placeholder:text-ivory/25 transition focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/15"
                  />
                </div>
                <button type="submit" className="btn-gold w-full">
                  <Save className="h-4 w-4" />
                  حفظ التحديث
                </button>
              </form>
            ) : (
              <div className="mt-3 space-y-2 text-xs text-ivory/55">
                <p>وضع القراءة فقط — دورك لا يملك صلاحية تعديل حالة الطلبات.</p>
                {quote.admin_notes && (
                  <p className="rounded-xl border border-white/10 bg-black/25 p-3 whitespace-pre-line text-ivory/75">{quote.admin_notes}</p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
