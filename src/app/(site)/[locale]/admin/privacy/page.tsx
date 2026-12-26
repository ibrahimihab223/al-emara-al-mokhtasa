import Link from "next/link";
import { AlertTriangle, FileCheck2, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DsrRecordSearchPanel, RetentionRunnerPanel } from "@/components/admin/PrivacyActionsClient";
import {
  addLegalHoldAction,
  createIncidentAction,
  createNoticeAction,
  releaseLegalHoldAction,
  saveDpiaAction,
  saveRopaAction,
  updateDsrAction,
  updateIncidentAction,
  updateRetentionAction,
  updateTransferAction,
  withdrawConsentAction,
} from "@/app/(site)/[locale]/admin/privacy-actions";
import { requirePage } from "@/lib/admin-guard";
import { alertCounts } from "@/lib/audit";
import { getStats } from "@/lib/db";
import {
  consentStats,
  DSR_STATUSES,
  INCIDENT_TYPES,
  listConsents,
  listDeletionLogs,
  listDpia,
  listDsr,
  listIncidents,
  listInventory,
  listLegalHolds,
  listNotices,
  listRetentionRules,
  listRopa,
  listTransfers,
  TRANSFER_STATUSES,
} from "@/lib/db-privacy";
import { formatDateTime } from "@/lib/i18n";
import { hasPermission } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SectionKey = "dsr" | "consents" | "notices" | "ropa" | "dpia" | "transfers" | "retention" | "incidents" | "inventory";

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: "dsr", label: "طلبات أصحاب البيانات (DSR)" },
  { key: "consents", label: "الموافقات والتسويق" },
  { key: "notices", label: "إشعارات الخصوصية" },
  { key: "transfers", label: "النقل الدولي والاستضافة" },
  { key: "retention", label: "الاحتفاظ والحجز القانوني" },
  { key: "incidents", label: "الحوادث الأمنية" },
  { key: "ropa", label: "سجل المعالجة (RoPA)" },
  { key: "dpia", label: "تقييم الأثر (DPIA)" },
  { key: "inventory", label: "جرد وتصنيف البيانات" },
];

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminPrivacyPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await requirePage(locale, "privacy:view", { next: `/${locale}/admin/privacy` });
  const sp = await searchParams;
  const secRaw = typeof sp.section === "string" ? sp.section : "dsr";
  const section: SectionKey = SECTIONS.some((s) => s.key === secRaw) ? (secRaw as SectionKey) : "dsr";

  const canManage = hasPermission(session.role, "privacy:manage");
  const stats = getStats();
  const alerts = alertCounts();
  const base = `/${locale}/admin/privacy`;

  const transfers = listTransfers();
  const pendingTransfers = transfers.filter((t) => t.status === "pending_review").length;
  const dsrs = section === "dsr" ? listDsr() : [];
  const consents = section === "consents" ? listConsents(200) : [];
  const cStats = section === "consents" ? consentStats() : null;
  const notices = section === "notices" ? listNotices() : [];
  const ropa = section === "ropa" ? listRopa() : [];
  const dpias = section === "dpia" ? listDpia() : [];
  const retentionRules = section === "retention" ? listRetentionRules() : [];
  const legalHolds = section === "retention" ? listLegalHolds(false) : [];
  const deletionLogs = section === "retention" ? listDeletionLogs(100) : [];
  const incidents = section === "incidents" ? listIncidents() : [];
  const inventory = section === "inventory" ? listInventory() : [];

  return (
    <AdminShell locale={locale} userName={session.name} role={session.role} active="privacy" unread={stats.unreadMessages} newCount={stats.newCount} openAlerts={alerts.open}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ivory">
              <ShieldCheck className="h-6 w-6 text-gold" />
              وحدة الخصوصية والامتثال (PDPL)
            </h1>
            <p className="mt-1 text-xs leading-6 text-ivory/55">
              إدارة حقوق أصحاب البيانات، الموافقات، الإشعارات، سجل المعالجة، تقييم الأثر، النقل الدولي، الاحتفاظ، والحوادث. الضوابط التقنية منفذة، والاعتماد النهائي يتطلب مراجعة قانونية.
            </p>
          </div>
          {pendingTransfers > 0 && (
            <Link
              href={`${base}?section=transfers`}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200"
            >
              <AlertTriangle className="h-4 w-4" />
              {pendingTransfers} سجل نقل دولي بحالة Pending Compliance Review
            </Link>
          )}
        </div>

        {sp.saved && (
          <p className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-200">
            تم حفظ التحديث في قاعدة البيانات وتسجيل العملية في سجل التدقيق.
          </p>
        )}
        {sp.dpia_warn && (
          <p className="rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-200">
            تنبيه المادة (25): تم تحديد أن النشاط يستوجب تقييم أثر (DPIA). يرجى إنشاء سجل DPIA في تبويب تقييم الأثر.
          </p>
        )}
        {sp.err && (
          <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-200">
            تعذّر الحفظ: تحقق من الحقول المدخلة ({String(sp.err)}).
          </p>
        )}

        {/* التبويبات */}
        <nav className="flex flex-wrap gap-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-2.5">
          {SECTIONS.map((s) => (
            <Link
              key={s.key}
              href={`${base}?section=${s.key}`}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                section === s.key ? "bg-gold text-ink" : "text-ivory/65 hover:bg-white/[0.06] hover:text-ivory",
              )}
            >
              {s.label}
            </Link>
          ))}
        </nav>

        {/* 1) DSR */}
        {section === "dsr" && (
          <div className="space-y-6">
            <DsrRecordSearchPanel locale={locale} canManage={canManage} />
            <div className="space-y-4">
              <h2 className="font-display text-base font-bold text-ivory">الطلبات الواردة ({dsrs.length})</h2>
              {dsrs.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-xs text-ivory/50">لا توجد طلبات أصحاب بيانات بعد.</p>
              ) : (
                dsrs.map((d) => (
                  <div key={d.id} className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold text-gold-300" dir="ltr">
                        {d.ref} · {d.request_type} · {d.status}
                      </p>
                      <p className="text-ivory/55">
                        الاستلام: {formatDateTime(d.received_at, "ar")} · المهلة (30 يومًا): {formatDateTime(d.extended_due_at ?? d.due_at, "ar")}
                      </p>
                    </div>
                    <p className="mt-2 font-semibold text-ivory">
                      {d.subject_name} — <span dir="ltr">{d.contact}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line text-ivory/70">{d.details}</p>

                    {canManage && (
                      <form action={updateDsrAction} className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={d.id} />
                        <select name="status" defaultValue={d.status} className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                          {DSR_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <input name="assigned_to" defaultValue={d.assigned_to ?? ""} placeholder="القسم / المسؤول" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                        <label className="inline-flex items-center gap-2 text-ivory/80">
                          <input type="checkbox" name="identity_verified" value="1" defaultChecked={Boolean(d.identity_verified)} className="accent-gold" />
                          تم التحقق من الهوية
                        </label>
                        <input name="resolution" defaultValue={d.resolution ?? ""} placeholder="ملخص الإجراء / الرد" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory sm:col-span-2" />
                        <input name="rejection_reason" defaultValue={d.rejection_reason ?? ""} placeholder="سبب الرفض النظامي (إن وجد)" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                        <input name="correspondence" defaultValue={d.correspondence ?? ""} placeholder="سجل المراسلات" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory sm:col-span-2" />
                        <div className="flex gap-2">
                          <input name="extension_reason" defaultValue={d.extension_reason ?? ""} placeholder="سبب التمديد (إن وُجد)" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                          <button type="submit" className="btn-gold shrink-0">
                            حفظ
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 2) Consents */}
        {section === "consents" && (
          <div className="space-y-4">
            {cStats && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs">
                  <p className="text-ivory/50">إجمالي سجلات الموافقات</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-ivory" dir="ltr">
                    {cStats.total}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs">
                  <p className="text-ivory/50">موافقات تسويقية نشطة</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-emerald-300" dir="ltr">
                    {cStats.marketingActive}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs">
                  <p className="text-ivory/50">موافقات مسحوبة</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-amber-200" dir="ltr">
                    {cStats.marketingWithdrawn}
                  </p>
                </div>
              </div>
            )}
            <div className="space-y-2.5">
              {consents.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] px-4 py-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-bold text-ivory">
                      {c.name || "-"} · <span dir="ltr">{c.contact}</span>
                    </p>
                    <p className="text-ivory/55" dir="ltr">
                      purpose={c.purpose} · notice={c.notice_version} · source={c.source} · method={c.method} · granted={formatDateTime(c.granted_at, "ar")}
                    </p>
                    {c.purpose === "marketing" && (
                      <p className="text-[11px] text-gold-300" dir="ltr">
                        /ar/unsubscribe?token={c.unsubscribe_token}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {c.withdrawn_at ? (
                      <span className="rounded-full bg-amber-500/15 px-3 py-1 text-amber-200">مسحوبة ({formatDateTime(c.withdrawn_at, "ar")})</span>
                    ) : (
                      canManage && (
                        <form action={withdrawConsentAction}>
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="id" value={c.id} />
                          <button type="submit" className="rounded-full border border-red-400/35 px-3 py-1 text-[11px] text-red-200 hover:bg-red-500/15">
                            سحب الموافقة
                          </button>
                        </form>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3) Privacy Notices */}
        {section === "notices" && (
          <div className="space-y-6">
            {canManage && (
              <form action={createNoticeAction} className="space-y-4 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 text-xs">
                <input type="hidden" name="locale" value={locale} />
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
                  <FileCheck2 className="h-4 w-4 text-gold" />
                  إنشاء إصدار جديد لإشعار الخصوصية
                </h2>
                <div className="grid gap-3 sm:grid-cols-4">
                  <select name="notice_locale" defaultValue="ar" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                    <option value="ar">العربية (ar)</option>
                    <option value="en">الإنجليزية (en)</option>
                  </select>
                  <input name="version" required placeholder="الإصدار مثال 1.1" dir="ltr" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="effective_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} dir="ltr" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <label className="inline-flex items-center gap-2 text-ivory/80">
                    <input type="checkbox" name="publish" value="1" defaultChecked className="accent-gold" />
                    نشر واعتماد فورًا
                  </label>
                </div>
                <input name="title" required placeholder="عنوان الإشعار" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                <textarea name="body" rows={6} required placeholder="نص إشعار الخصوصية الكامل…" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                <button type="submit" className="btn-gold">
                  حفظ الإصدار
                </button>
              </form>
            )}

            <div className="space-y-3">
              {notices.map((n) => (
                <div key={n.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-ivory">
                      [{n.locale}] {n.title} — v{n.version}
                    </p>
                    <span className={n.published ? "rounded-full bg-emerald-500/15 px-3 py-0.5 text-emerald-300" : "rounded-full bg-white/10 px-3 py-0.5 text-ivory/55"}>
                      {n.published ? "منشور حاليًا" : "أرشيف"} ({n.effective_date})
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-4 whitespace-pre-line text-ivory/60">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4) Cross-border Transfers */}
        {section === "transfers" && (
          <div className="space-y-4">
            <p className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-6 text-amber-100">
              يُظهر هذا السجل حالة خدمات الاستضافة والتكاملات. أي خدمة خارج المملكة لم يُستكمل تقييم نقلها والضمانات التعاقدية (SCCs / تقييم مخاطر المادة 8) تبقى بحالة{" "}
              <strong dir="ltr">pending_review (Pending Compliance Review)</strong> ولا يُسمح باعتمادها تلقائيًا.
            </p>
            {transfers.map((tr) => (
              <div key={tr.id} className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-ivory">
                    {tr.provider} {tr.company ? `(${tr.company})` : ""} — <span className="text-gold-300">{tr.service_type}</span>
                  </p>
                  <span
                    className={
                      tr.status === "pending_review"
                        ? "rounded-full bg-amber-500/20 px-3 py-1 font-bold text-amber-200"
                        : tr.status === "approved_with_safeguards"
                          ? "rounded-full bg-emerald-500/20 px-3 py-1 font-bold text-emerald-200"
                          : "rounded-full bg-white/10 px-3 py-1 text-ivory/65"
                    }
                    dir="ltr"
                  >
                    {tr.status === "pending_review" ? "Pending Compliance Review" : tr.status}
                  </span>
                </div>
                <p className="mt-2 text-ivory/65">
                  مركز البيانات: <strong>{tr.data_center_country}</strong> · البيانات: {tr.data_types} · الغرض: {tr.purpose}
                </p>
                {canManage && (
                  <form action={updateTransferAction} className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="id" value={tr.id} />
                    <input name="data_center_country" defaultValue={tr.data_center_country ?? ""} placeholder="الدولة / المنطقة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                    <input name="legal_basis" defaultValue={tr.legal_basis ?? ""} placeholder="الأساس النظامي للنقل" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                    <select name="status" defaultValue={tr.status} className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                      {TRANSFER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <input name="safeguards" defaultValue={tr.safeguards ?? ""} placeholder="الضمانات (SCCs، تشفير، إلخ)" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory sm:col-span-2" />
                    <input name="risk_assessment" defaultValue={tr.risk_assessment ?? ""} placeholder="ملخص تقييم المخاطر" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                    <input name="notes" defaultValue={tr.notes ?? ""} placeholder="ملاحظات المراجعة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory sm:col-span-2" />
                    <button type="submit" className="btn-gold">
                      تحديث سجل النقل
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 5) Retention + Legal Hold + Deletion Logs */}
        {section === "retention" && (
          <div className="space-y-6">
            {canManage && <RetentionRunnerPanel locale={locale} categories={retentionRules.map((r) => r.category)} />}

            <section className="space-y-3">
              <h2 className="font-display text-base font-bold text-ivory">قواعد الاحتفاظ ({retentionRules.length})</h2>
              {retentionRules.map((r) => (
                <form key={r.id} action={updateRetentionAction} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4 text-xs">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="id" value={r.id} />
                  <div className="min-w-[240px] flex-1">
                    <p className="font-bold text-gold-300" dir="ltr">
                      {r.category}
                    </p>
                    <p className="mt-0.5 text-ivory/70">{r.description}</p>
                    <p className="mt-0.5 text-[11px] text-ivory/45">{r.basis}</p>
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input name="retention_months" type="number" min={1} defaultValue={r.retention_months} className="w-20 rounded-lg border border-white/10 bg-[#14161a] px-2 py-1.5 text-ivory" />
                      <span className="text-ivory/50">شهر</span>
                      <select name="action" defaultValue={r.action} className="rounded-lg border border-white/10 bg-[#14161a] px-2 py-1.5 text-ivory">
                        <option value="anonymize">anonymize</option>
                        <option value="archive">archive</option>
                        <option value="delete">delete</option>
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-ivory/75">
                        <input type="checkbox" name="auto_apply" value="1" defaultChecked={Boolean(r.auto_apply)} className="accent-gold" />
                        تلقائي
                      </label>
                      <input type="hidden" name="basis" value={r.basis ?? ""} />
                      <button type="submit" className="rounded-full border border-white/15 px-3 py-1.5 font-semibold text-ivory/80 hover:border-gold hover:text-gold">
                        حفظ
                      </button>
                    </div>
                  )}
                </form>
              ))}
            </section>

            {/* الحجز القانوني */}
            <section className="space-y-3 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
              <h2 className="font-display text-base font-bold text-ivory">الحجز القانوني (Legal Hold)</h2>
              {canManage && (
                <form action={addLegalHoldAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="locale" value={locale} />
                  <select name="entity_type" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                    <option value="quote_requests">quote_requests</option>
                    <option value="contact_messages">contact_messages</option>
                    <option value="marketing_consents">marketing_consents</option>
                  </select>
                  <input name="entity_id" placeholder="معرّف السجل (اتركه فارغًا لكامل الفئة)" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="reason" required placeholder="السبب النظامي/القضائي للحجز" className="min-w-[220px] flex-1 rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <button type="submit" className="btn-gold">
                    إضافة حجز
                  </button>
                </form>
              )}
              {legalHolds.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5">
                  <div>
                    <span className="font-mono font-bold text-amber-200" dir="ltr">
                      {h.entity_type}:{h.entity_id ?? "*"}
                    </span>{" "}
                    — {h.reason}
                    <p className="text-[11px] text-ivory/45">{h.released_at ? `أُفرج عنه ${formatDateTime(h.released_at, "ar")}` : "نشط"}</p>
                  </div>
                  {canManage && !h.released_at && (
                    <form action={releaseLegalHoldAction}>
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="id" value={h.id} />
                      <button type="submit" className="rounded-full border border-white/15 px-3 py-1 text-[11px] text-ivory/75 hover:border-gold hover:text-gold">
                        إنهاء الحجز
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </section>

            {/* سجل الإتلاف */}
            <section className="space-y-2 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
              <h2 className="font-display text-base font-bold text-ivory">سجل الإتلاف والإخفاء (Deletion Logs — {deletionLogs.length})</h2>
              {deletionLogs.length === 0 ? (
                <p className="text-ivory/45">لا توجد عمليات إتلاف مسجلة بعد.</p>
              ) : (
                deletionLogs.map((dl) => (
                  <div key={dl.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2" dir="ltr">
                    <span>
                      {dl.entity_type} #{dl.entity_id ?? "-"} · <strong>{dl.action}</strong> · {dl.reason}
                    </span>
                    <span className="text-ivory/50">
                      {dl.performed_by} · {formatDateTime(dl.ts, "ar")}
                    </span>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {/* 6) Incidents */}
        {section === "incidents" && (
          <div className="space-y-6">
            {canManage && (
              <form action={createIncidentAction} className="space-y-3 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 text-xs">
                <input type="hidden" name="locale" value={locale} />
                <h2 className="font-display text-base font-bold text-ivory">تسجيل حادثة أمنية / خرق بيانات</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input name="title" required placeholder="عنوان الحادثة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <select name="type" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                    {INCIDENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select name="severity" defaultValue="medium" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                    <option value="low">low</option>
                    <option value="medium">medium</option>
                    <option value="high">high</option>
                    <option value="critical">critical</option>
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input name="affected_data" placeholder="البيانات المتأثرة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="affected_count" type="number" min={0} placeholder="العدد المحتمل للأشخاص" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="owner" placeholder="المسؤول عن المعالجة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                </div>
                <textarea name="immediate_actions" rows={2} placeholder="الإجراءات العاجلة المتخذة" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                <label className="inline-flex items-center gap-2 text-ivory/80">
                  <input type="checkbox" name="notification_required" value="1" className="accent-gold" />
                  يحتمل أن يتطلب إبلاغ الجهة المختصة خلال 72 ساعة / إشعار الأشخاص (قرار المراجعة القانونية)
                </label>
                <div>
                  <button type="submit" className="btn-gold">
                    تسجيل الحادثة وإطلاق تنبيه داخلي
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {incidents.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-xs text-ivory/50">لا توجد حوادث مسجلة.</p>
              ) : (
                incidents.map((inc) => (
                  <div key={inc.id} className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold text-ivory">
                        <span className="text-gold-300" dir="ltr">
                          {inc.ref}
                        </span>{" "}
                        · {inc.title}
                      </p>
                      <span className="rounded-full bg-red-500/20 px-3 py-0.5 font-bold text-red-200" dir="ltr">
                        {inc.severity} · {inc.status}
                      </span>
                    </div>
                    <p className="mt-1 text-ivory/55">
                      اكتُشفت: {formatDateTime(inc.detected_at, "ar")} · المسؤول: {inc.owner || "-"} · البيانات: {inc.affected_data || "-"}
                    </p>
                    {canManage && (
                      <form action={updateIncidentAction} className="mt-3 grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-3">
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="id" value={inc.id} />
                        <select name="status" defaultValue={inc.status} className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory">
                          <option value="open">open</option>
                          <option value="contained">contained</option>
                          <option value="investigating">investigating</option>
                          <option value="resolved">resolved</option>
                          <option value="closed">closed</option>
                        </select>
                        <input name="evidence" defaultValue={inc.evidence ?? ""} placeholder="الأدلة المحفوظة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                        <input name="corrective_actions" defaultValue={inc.corrective_actions ?? ""} placeholder="الإجراءات التصحيحية" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                        <input name="notification_notes" defaultValue={inc.notification_notes ?? ""} placeholder="تقييم الإبلاغ (72 ساعة)" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory sm:col-span-2" />
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 text-ivory/75">
                            <input type="checkbox" name="notification_required" value="1" defaultChecked={Boolean(inc.notification_required)} className="accent-gold" />
                            إبلاغ مطلوب
                          </label>
                          <button type="submit" className="btn-gold">
                            تحديث
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 7) RoPA */}
        {section === "ropa" && (
          <div className="space-y-6">
            {canManage && (
              <form action={saveRopaAction} className="space-y-3 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 text-xs">
                <input type="hidden" name="locale" value={locale} />
                <h2 className="font-display text-base font-bold text-ivory">إضافة نشاط معالجة (RoPA — يُحفظ 5 سنوات بعد انتهاء النشاط)</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="activity" required placeholder="اسم نشاط المعالجة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="purpose" placeholder="الغرض" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="data_subjects" placeholder="فئات أصحاب البيانات" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="data_categories" placeholder="أنواع البيانات" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="legal_basis" placeholder="الأساس النظامي" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="retention" placeholder="مدة الاحتفاظ" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                </div>
                <div className="flex flex-wrap gap-4 text-ivory/80">
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" name="cross_border" value="1" className="accent-gold" />
                    نقل خارج المملكة
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" name="dpia_required" value="1" className="accent-gold" />
                    يستوجب تقييم أثر DPIA (المادة 25)
                  </label>
                </div>
                <button type="submit" className="btn-gold">
                  إضافة نشاط
                </button>
              </form>
            )}
            <div className="space-y-3">
              {ropa.map((r) => (
                <div key={r.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-bold text-gold-300">{r.activity}</p>
                    <span className="text-ivory/45">{formatDateTime(r.updated_at, "ar")}</span>
                  </div>
                  <p className="mt-1 text-ivory/75">الغرض: {r.purpose} · الفئات: {r.data_subjects} · الأساس: {r.legal_basis}</p>
                  <p className="mt-1 text-ivory/55">الاحتفاظ: {r.retention} · الضوابط: {r.security_measures}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8) DPIA */}
        {section === "dpia" && (
          <div className="space-y-6">
            {canManage && (
              <form action={saveDpiaAction} className="space-y-3 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 text-xs">
                <input type="hidden" name="locale" value={locale} />
                <h2 className="font-display text-base font-bold text-ivory">إعداد تقييم أثر حماية البيانات (DPIA)</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="title" required placeholder="عنوان التقييم" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="processing_type" placeholder="نوع المعالجة" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="purpose" placeholder="الغرض" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                  <input name="geographic_scope" placeholder="النطاق الجغرافي" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                </div>
                <textarea name="risks" rows={2} placeholder="المخاطر المحتملة" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                <textarea name="mitigations" rows={2} placeholder="التدابير الوقائية" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-ivory" />
                <button type="submit" className="btn-gold">
                  حفظ DPIA
                </button>
              </form>
            )}
            <div className="space-y-3">
              {dpias.map((d) => (
                <div key={d.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-bold text-gold-300">{d.title}</p>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-ivory/75" dir="ltr">
                      {d.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-ivory/70">الغرض: {d.purpose} · النطاق: {d.geographic_scope}</p>
                  <p className="mt-1 text-ivory/60">المخاطر: {d.risks}</p>
                  <p className="mt-1 text-ivory/60">التدابير: {d.mitigations}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9) Data Inventory */}
        {section === "inventory" && (
          <div className="space-y-3">
            <p className="text-xs text-ivory/60">
              يُفصل هذا السجل بين <strong>التصنيف الداخلي للسرية</strong> (Public / Internal / Confidential / Highly Confidential) وبين{" "}
              <strong>التعريف النظامي في PDPL</strong> (Personal vs Legally Sensitive Personal Data).
            </p>
            <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.025]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-start text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-ivory/45">
                      <th className="px-4 py-3 text-start font-semibold">البيانات</th>
                      <th className="px-4 py-3 text-start font-semibold">السرية الداخلية</th>
                      <th className="px-4 py-3 text-start font-semibold">الصفة النظامية (PDPL)</th>
                      <th className="px-4 py-3 text-start font-semibold">الأساس والاحتفاظ</th>
                      <th className="px-4 py-3 text-start font-semibold">الحماية / النقل</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((item) => (
                      <tr key={item.id} className="border-b border-white/[0.05] last:border-0">
                        <td className="px-4 py-3 font-bold text-ivory">
                          {item.name}
                          <p className="mt-0.5 font-normal text-ivory/50">{item.purpose}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-gold-300" dir="ltr">
                          {item.classification}
                        </td>
                        <td className="px-4 py-3 font-mono text-sky-300" dir="ltr">
                          {item.legal_nature}
                        </td>
                        <td className="px-4 py-3 text-ivory/70">
                          {item.legal_basis} · {item.retention}
                        </td>
                        <td className="px-4 py-3 text-ivory/60">
                          {item.security_measures} {item.cross_border ? "· نقل محتمل" : "· محلي"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
