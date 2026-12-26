import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft,
  Inbox,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  ShieldCheck,
  TrendingUp,
  User,
} from "lucide-react";
import { requirePage } from "@/lib/admin-guard";
import { getStats, listMessages, listQuotes, type QuoteSector, type QuoteStatus } from "@/lib/db";
import { alertCounts } from "@/lib/audit";
import { hasPermission } from "@/lib/rbac";
import { AdminShell, StatusBadge, sectorLabel } from "@/components/admin/AdminShell";
import { formatDateTime } from "@/lib/i18n";
import { markMessageAction } from "./actions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function buildQuery(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

const STATUS_TABS: { key: "" | QuoteStatus; label: string }[] = [
  { key: "", label: "الكل" },
  { key: "new", label: "جديدة" },
  { key: "review", label: "قيد المراجعة" },
  { key: "quoted", label: "تم التسعير" },
  { key: "closed", label: "مغلقة" },
];

export default async function AdminDashboardPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, null, { next: `/${locale}/admin` });

  const sp = await searchParams;
  const requestedTab = one(sp.tab) === "messages" ? "messages" : "quotes";
  const canQuotes = hasPermission(session.role, "quotes:view");
  const canMessages = hasPermission(session.role, "messages:view");
  const canManageMessages = hasPermission(session.role, "messages:manage");

  if (requestedTab === "messages" && !canMessages) redirect(`/${locale}/admin/no-access`);
  if (requestedTab === "quotes" && !canQuotes) {
    if (canMessages) redirect(`/${locale}/admin?tab=messages`);
    redirect(`/${locale}/admin/account`);
  }

  const tab = requestedTab;
  const statusRaw = one(sp.status);
  const status = (["new", "review", "quoted", "closed"].includes(statusRaw) ? statusRaw : "") as QuoteStatus | "";
  const sectorRaw = one(sp.sector);
  const sector = (["metal", "advertising"].includes(sectorRaw) ? sectorRaw : "") as QuoteSector | "";

  const stats = getStats();
  const alerts = alertCounts();
  const base = `/${locale}/admin`;

  const statCards = [
    { label: "إجمالي الطلبات", value: stats.total, hint: `${stats.metal} تشطيبات · ${stats.advertising} دعاية`, cls: "text-ivory" },
    { label: "طلبات جديدة", value: stats.newCount, hint: "بانتظار المراجعة", cls: "text-gold-300" },
    { label: "قيد المراجعة", value: stats.review, hint: "جاري إعداد العرض", cls: "text-sky-300" },
    { label: "تم التسعير", value: stats.quoted, hint: "أُرسل العرض للعميل", cls: "text-emerald-300" },
    { label: "مغلقة", value: stats.closed, hint: "مكتملة أو ملغاة", cls: "text-ivory/50" },
    { label: "الرسائل", value: stats.messages, hint: `${stats.unreadMessages} غير مقروءة`, cls: "text-ivory" },
  ];

  const quotes = tab === "quotes" ? listQuotes({ status: status || undefined, sector: sector || undefined }) : [];
  const messages = tab === "messages" ? listMessages() : [];

  return (
    <AdminShell
      locale={locale}
      userName={session.name}
      role={session.role}
      active={tab}
      unread={canMessages ? stats.unreadMessages : 0}
      newCount={canQuotes ? stats.newCount : 0}
      openAlerts={hasPermission(session.role, "security:view") ? alerts.open : 0}
    >
      {!session.mfaEnabled && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            توصية أمنية: فعّل المصادقة الثنائية (MFA) لحماية حسابك الإداري قبل الإطلاق.
          </span>
          <Link href={`${base}/account`} className="rounded-full border border-amber-300/40 px-3 py-1 font-bold text-amber-200 hover:bg-amber-400/15">
            تفعيل MFA الآن
          </Link>
        </div>
      )}

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
            <p className="text-[11px] font-semibold text-ivory/45">{card.label}</p>
            <p className={cn("mt-2 font-display text-[28px] font-extrabold leading-none", card.cls)} dir="ltr">
              {card.value}
            </p>
            <p className="mt-2 text-[10.5px] text-ivory/35">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <h1 className="font-display text-xl font-extrabold text-ivory sm:text-2xl">
          {tab === "quotes" ? "طلبات عروض الأسعار" : "رسائل التواصل"}
        </h1>
        {tab === "quotes" && (
          <span className="text-xs text-ivory/40" dir="ltr">
            {quotes.length} / {stats.total}
          </span>
        )}
      </div>

      {tab === "quotes" ? (
        <>
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((st) => {
                const active = status === st.key;
                return (
                  <Link
                    key={st.key || "all"}
                    href={`${base}${buildQuery({ status: st.key || undefined, sector: sector || undefined })}`}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                      active ? "bg-gold text-ink" : "text-ivory/55 hover:bg-white/[0.06] hover:text-ivory",
                    )}
                  >
                    {st.label}
                  </Link>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
              {(
                [
                  { key: "", label: "كل القطاعات" },
                  { key: "metal", label: "التشطيبات المعمارية" },
                  { key: "advertising", label: "الدعاية والإعلان" },
                ] as const
              ).map((s) => {
                const active = sector === s.key;
                return (
                  <Link
                    key={s.key || "all"}
                    href={`${base}${buildQuery({ status: status || undefined, sector: s.key || undefined })}`}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                      active ? "border-gold/50 bg-gold/10 text-gold-300" : "border-white/10 text-ivory/55 hover:border-white/25 hover:text-ivory",
                    )}
                  >
                    {s.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {quotes.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.05] text-ivory/40">
                <Inbox className="h-6 w-6" />
              </span>
              <p className="mt-4 font-display text-base font-bold text-ivory/80">لا توجد طلبات مطابقة</p>
              <p className="mt-1.5 max-w-sm text-sm leading-7 text-ivory/45">
                عند إرسال أي عميل لطلب عرض سعر من الموقع سيظهر هنا مشفّرًا في قاعدة البيانات مع صلاحيات الوصول المحددة.
              </p>
              {(status || sector) && (
                <Link href={base} className="mt-5 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-ivory/70 transition hover:border-gold hover:text-gold">
                  مسح التصفية
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-5 overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.025]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-start text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-[11px] text-ivory/40">
                      <th className="px-4 py-3 text-start font-semibold">المرجع</th>
                      <th className="px-4 py-3 text-start font-semibold">القطاع</th>
                      <th className="px-4 py-3 text-start font-semibold">الخدمة</th>
                      <th className="px-4 py-3 text-start font-semibold">العميل</th>
                      <th className="px-4 py-3 text-start font-semibold">الجوال</th>
                      <th className="px-4 py-3 text-start font-semibold">التاريخ</th>
                      <th className="px-4 py-3 text-start font-semibold">الحالة</th>
                      <th className="px-4 py-3 text-start font-semibold" />
                    </tr>
                  </thead>
                  <tbody>
                    {quotes.map((q) => (
                      <tr key={q.id} className="border-b border-white/[0.05] transition-colors last:border-0 hover:bg-white/[0.03]">
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <Link href={`${base}/quotes/${q.id}`} className="font-display text-[13px] font-bold text-gold transition hover:text-gold-300" dir="ltr">
                            {q.ref ?? `#${q.id}`}
                          </Link>
                          {q.attachment && (
                            <span className="ms-2 rounded-full border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[9.5px] text-ivory/50">مرفق</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                              q.sector === "metal"
                                ? "border-gold/25 bg-gold/[0.08] text-gold-300"
                                : "border-sky-400/25 bg-sky-500/[0.08] text-sky-300",
                            )}
                          >
                            {sectorLabel(q.sector)}
                          </span>
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3.5 text-ivory/75">{q.service}</td>
                        <td className="px-4 py-3.5">
                          <span className="block font-semibold text-ivory/85">{q.name}</span>
                          {q.company ? <span className="block text-[11px] text-ivory/40">{q.company}</span> : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-ivory/70" dir="ltr">
                          {q.phone}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[12px] text-ivory/45">{formatDateTime(q.created_at, "ar")}</td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge status={q.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-end">
                          <Link
                            href={`${base}/quotes/${q.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-white/12 px-3 py-1.5 text-xs font-semibold text-ivory/75 transition hover:border-gold hover:text-gold"
                          >
                            عرض
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="mt-5 space-y-3">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.05] text-ivory/40">
                <MessageSquare className="h-6 w-6" />
              </span>
              <p className="mt-4 font-display text-base font-bold text-ivory/80">لا توجد رسائل بعد</p>
              <p className="mt-1.5 max-w-sm text-sm leading-7 text-ivory/45">الرسائل المرسلة من صفحة «تواصل معنا» ستظهر هنا.</p>
            </div>
          ) : (
            messages.map((m) => (
              <article
                key={m.id}
                className={cn(
                  "rounded-2xl border p-5 transition-colors",
                  m.status === "new" ? "border-gold/25 bg-gold/[0.04]" : "border-white/[0.07] bg-white/[0.025]",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] text-ivory/60">
                      <User className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <p className="font-display text-[15px] font-bold text-ivory">{m.name}</p>
                      <p className="mt-0.5 text-[11px] text-ivory/40">{formatDateTime(m.created_at, "ar")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.status === "new" ? "unread" : "read"} />
                    {canManageMessages && (
                      <form action={markMessageAction}>
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={m.id} />
                        <input type="hidden" name="status" value={m.status === "new" ? "read" : "new"} />
                        <button
                          type="submit"
                          className="rounded-full border border-white/12 px-3 py-1.5 text-xs font-semibold text-ivory/65 transition hover:border-gold hover:text-gold"
                        >
                          {m.status === "new" ? "تحديد كمقروءة" : "تحديد كغير مقروءة"}
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {m.subject ? <p className="mt-4 font-display text-sm font-bold text-gold-300">{m.subject}</p> : null}
                <p className="mt-2 whitespace-pre-line text-sm leading-8 text-ivory/75">{m.message}</p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                  <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3.5 py-1.5 text-xs font-semibold text-ivory/75 transition hover:border-gold hover:text-gold" dir="ltr">
                    <Phone className="h-3.5 w-3.5 text-gold" />
                    {m.phone}
                  </a>
                  {m.email ? (
                    <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3.5 py-1.5 text-xs font-semibold text-ivory/75 transition hover:border-gold hover:text-gold" dir="ltr">
                      <Mail className="h-3.5 w-3.5 text-gold" />
                      {m.email}
                    </a>
                  ) : null}
                  <a
                    href={`https://wa.me/${m.phone.replace(/\D/g, "").replace(/^0/, "966")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#25D366]/30 bg-[#25D366]/10 px-3.5 py-1.5 text-xs font-semibold text-[#4ade80] transition hover:bg-[#25D366]/20"
                  >
                    <Plus className="h-3.5 w-3.5 rotate-45" />
                    واتساب
                  </a>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      <p className="mt-8 flex items-center gap-2 text-[11px] text-ivory/30">
        <TrendingUp className="h-3.5 w-3.5" />
        البيانات الشخصية ومرفقات الطلبات مشفّرة عند التخزين بـ AES-256-GCM وتُراقب عملياتها في سجل التدقيق.
      </p>
    </AdminShell>
  );
}
