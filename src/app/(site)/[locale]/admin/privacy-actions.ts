"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, metaFromHeaders } from "@/lib/auth";
import {
  DSR_STATUSES,
  INCIDENT_TYPES,
  TRANSFER_STATUSES,
  addLegalHold,
  anonymizeMessage,
  anonymizeQuote,
  createIncident,
  createNotice,
  getDsr,
  isUnderLegalHold,
  logDeletion,
  releaseLegalHold,
  saveDpia,
  saveRopa,
  searchPersonalRecords,
  updateDsr,
  updateIncident,
  updateRetentionRule,
  updateTransfer,
  withdrawConsentsById,
  type PersonalRecordMatch,
} from "@/lib/db-privacy";
import { runRetention, type RetentionRunResult } from "@/lib/retention";
import { hasPermission } from "@/lib/rbac";
import { raiseAlert, writeAudit } from "@/lib/audit";
import { fieldBool, fieldInt, fieldStr, safeLocale } from "@/lib/admin-guard";

async function requirePrivacyManage(locale: "ar" | "en", action: string) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "privacy:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action, result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }
  return { session, meta };
}

export async function createNoticeAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "privacy.notice_create");
  const noticeLocale = formData.get("notice_locale") === "en" ? "en" : "ar";
  const version = fieldStr(formData, "version", 20);
  const title = fieldStr(formData, "title", 160);
  const body = fieldStr(formData, "body", 20000);
  const effectiveDate = fieldStr(formData, "effective_date", 20) || new Date().toISOString().slice(0, 10);
  const publish = fieldBool(formData, "publish");

  if (!version || !title || body.length < 20) redirect(`/${locale}/admin/privacy?section=notices&err=invalid`);
  try {
    const id = createNotice({ locale: noticeLocale, version, title, body, effectiveDate, publish });
    writeAudit({ actorId: session.id, actorRole: session.role, action: "privacy.notice_create", entityType: "privacy_notice", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { noticeLocale, version, publish } });
    revalidatePath(`/${locale}/admin/privacy`);
    revalidatePath(`/${noticeLocale}/privacy`);
    redirect(`/${locale}/admin/privacy?section=notices&saved=1`);
  } catch {
    redirect(`/${locale}/admin/privacy?section=notices&err=duplicate`);
  }
}

export async function withdrawConsentAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "consent.withdraw");
  const id = fieldInt(formData, "id");
  if (id) {
    const ok = withdrawConsentsById(id);
    writeAudit({ actorId: session.id, actorRole: session.role, action: "consent.withdraw", entityType: "consent", entityId: id, result: ok ? "success" : "failure", ip: meta.ip, userAgent: meta.userAgent, metadata: { via: "admin" } });
  }
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=consents&saved=1`);
}

export async function updateDsrAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "dsr.update");
  const id = fieldInt(formData, "id");
  if (!id) redirect(`/${locale}/admin/privacy?section=dsr&err=invalid`);
  const existing = getDsr(id);
  if (!existing) redirect(`/${locale}/admin/privacy?section=dsr&err=not_found`);

  const statusRaw = fieldStr(formData, "status", 40);
  const status = (DSR_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : existing.status;
  const identityVerified = fieldBool(formData, "identity_verified");
  const assignedTo = fieldStr(formData, "assigned_to", 160);
  const resolution = fieldStr(formData, "resolution", 2000);
  const rejectionReason = fieldStr(formData, "rejection_reason", 2000);
  const correspondence = fieldStr(formData, "correspondence", 8000);
  const extendedDueAt = fieldStr(formData, "extended_due_at", 30) || null;
  const extensionReason = fieldStr(formData, "extension_reason", 500);
  const completedAt = status === "completed" || status === "rejected" ? existing.completed_at ?? new Date().toISOString() : null;

  updateDsr(id, {
    status,
    identityVerified,
    assignedTo,
    resolution,
    rejectionReason,
    correspondence,
    extendedDueAt,
    extensionReason,
    completedAt,
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "dsr.update", entityType: "dsr", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { status, identityVerified } });
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=dsr&saved=1`);
}

export interface DsrToolState {
  error?: string;
  message?: string;
  matches?: PersonalRecordMatch[];
}

export async function searchDsrRecordsAction(_prev: DsrToolState | undefined, formData: FormData): Promise<DsrToolState> {
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "privacy:view")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "dsr.search", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية الاطلاع على سجلات الخصوصية." };
  }
  const query = fieldStr(formData, "query", 160);
  if (query.length < 3) return { error: "أدخل 3 أحرف على الأقل للبحث." };
  const matches = searchPersonalRecords(query, 30);
  writeAudit({ actorId: session.id, actorRole: session.role, action: "dsr.search", result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { count: matches.length } });
  return { matches, message: matches.length === 0 ? "لا توجد سجلات مطابقة." : `تم العثور على ${matches.length} سجل مطابق.` };
}

export async function anonymizeDsrRecordAction(_prev: DsrToolState | undefined, formData: FormData): Promise<DsrToolState> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "privacy:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "dsr.anonymize", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية تنفيذ الإتلاف/الإخفاء." };
  }
  const recordType = formData.get("record_type") === "message" ? "message" : "quote";
  const id = fieldInt(formData, "record_id");
  const dsrRef = fieldStr(formData, "dsr_ref", 40) || "manual";
  if (!id) return { error: "معرّف السجل غير صالح." };

  const entityTable = recordType === "quote" ? "quote_requests" : "contact_messages";
  if (isUnderLegalHold(entityTable, id) || isUnderLegalHold(entityTable, null)) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "dsr.anonymize", entityType: entityTable, entityId: id, result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "legal_hold" });
    return { error: "السجل خاضع لحجز قانوني نشط (Legal Hold) — لا يمكن إتلافه أو إخفاؤه." };
  }

  const ok = recordType === "quote" ? anonymizeQuote(id) : anonymizeMessage(id);
  if (!ok) return { error: "السجل غير موجود أو تم إخفاؤه مسبقًا." };
  logDeletion({ entityType: entityTable, entityId: id, action: "anonymize", reason: `dsr:${dsrRef}`, performedBy: `admin:${session.id}` });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "dsr.anonymize", entityType: entityTable, entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { dsrRef } });
  revalidatePath(`/${locale}/admin`);
  revalidatePath(`/${locale}/admin/privacy`);
  return { message: `تم إخفاء هوية السجل (${recordType} #${id}) وإزالة المرفق المرتبط وتسجيل ذلك في سجل الإتلاف.` };
}

export async function saveRopaAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "ropa.save");
  const id = fieldInt(formData, "id") ?? undefined;
  const activity = fieldStr(formData, "activity", 240);
  if (!activity) redirect(`/${locale}/admin/privacy?section=ropa&err=invalid`);
  const dpiaRequired = fieldBool(formData, "dpia_required");
  const savedId = saveRopa({
    id,
    activity,
    purpose: fieldStr(formData, "purpose", 600),
    data_subjects: fieldStr(formData, "data_subjects", 300),
    data_categories: fieldStr(formData, "data_categories", 600),
    recipients: fieldStr(formData, "recipients", 400),
    retention: fieldStr(formData, "retention", 300),
    cross_border: fieldBool(formData, "cross_border") ? 1 : 0,
    cross_border_details: fieldStr(formData, "cross_border_details", 400),
    legal_basis: fieldStr(formData, "legal_basis", 300),
    security_measures: fieldStr(formData, "security_measures", 600),
    dpia_required: dpiaRequired ? 1 : 0,
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "ropa.save", entityType: "ropa", entityId: savedId, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { dpiaRequired } });
  if (dpiaRequired) {
    raiseAlert("dpia_required", "medium", `نشاط معالجة جديد/محدّث (${activity.slice(0, 80)}) يستوجب إعداد تقييم أثر (DPIA — المادة 25)`, { ropaId: savedId });
  }
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=ropa&saved=1${dpiaRequired ? "&dpia_warn=1" : ""}`);
}

export async function saveDpiaAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "dpia.save");
  const id = fieldInt(formData, "id") ?? undefined;
  const title = fieldStr(formData, "title", 240);
  if (!title) redirect(`/${locale}/admin/privacy?section=dpia&err=invalid`);
  const savedId = saveDpia({
    id,
    title,
    processing_type: fieldStr(formData, "processing_type", 200),
    purpose: fieldStr(formData, "purpose", 600),
    data_used: fieldStr(formData, "data_used", 600),
    data_sources: fieldStr(formData, "data_sources", 400),
    subject_categories: fieldStr(formData, "subject_categories", 400),
    recipients: fieldStr(formData, "recipients", 400),
    geographic_scope: fieldStr(formData, "geographic_scope", 300),
    risks: fieldStr(formData, "risks", 1200),
    impact: fieldStr(formData, "impact", 800),
    mitigations: fieldStr(formData, "mitigations", 1200),
    residual_risk: fieldStr(formData, "residual_risk", 400),
    status: fieldStr(formData, "status", 40) || "draft",
    reviewed_by: fieldStr(formData, "reviewed_by", 160),
    review_date: fieldStr(formData, "review_date", 30),
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "dpia.save", entityType: "dpia", entityId: savedId, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=dpia&saved=1`);
}

export async function updateTransferAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "transfer.update");
  const id = fieldInt(formData, "id");
  const statusRaw = fieldStr(formData, "status", 40);
  if (!id || !(TRANSFER_STATUSES as readonly string[]).includes(statusRaw)) {
    redirect(`/${locale}/admin/privacy?section=transfers&err=invalid`);
  }
  updateTransfer(id, {
    data_center_country: fieldStr(formData, "data_center_country", 160),
    legal_basis: fieldStr(formData, "legal_basis", 400),
    safeguards: fieldStr(formData, "safeguards", 800),
    risk_assessment: fieldStr(formData, "risk_assessment", 1200),
    status: statusRaw,
    review_date: fieldStr(formData, "review_date", 30) || new Date().toISOString().slice(0, 10),
    notes: fieldStr(formData, "notes", 1200),
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "transfer.update", entityType: "transfer_record", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { status: statusRaw } });
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=transfers&saved=1`);
}

export async function updateRetentionAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "retention.rule_update");
  const id = fieldInt(formData, "id");
  const months = fieldInt(formData, "retention_months");
  const action = fieldStr(formData, "action", 20);
  if (!id || !months || months < 1 || !["anonymize", "delete", "archive"].includes(action)) {
    redirect(`/${locale}/admin/privacy?section=retention&err=invalid`);
  }
  updateRetentionRule(id, {
    retentionMonths: months,
    action,
    autoApply: fieldBool(formData, "auto_apply"),
    basis: fieldStr(formData, "basis", 300),
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "retention.rule_update", entityType: "retention_rule", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { months, action } });
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=retention&saved=1`);
}

export interface RetentionUiState {
  error?: string;
  result?: RetentionRunResult;
}

export async function runRetentionAction(_prev: RetentionUiState | undefined, formData: FormData): Promise<RetentionUiState> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "privacy:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "retention.manual_run", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية تشغيل سياسة الاحتفاظ." };
  }
  const apply = fieldStr(formData, "mode", 20) === "apply";
  const category = fieldStr(formData, "category", 60);
  const result = runRetention({
    apply,
    categories: category ? [category] : [],
    performedBy: `admin:${session.id}`,
  });
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "retention.manual_run",
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { apply, category: category || "auto", processed: result.totals.processed },
  });
  revalidatePath(`/${locale}/admin/privacy`);
  return { result };
}

export async function addLegalHoldAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "legal_hold.add");
  const entityType = fieldStr(formData, "entity_type", 60);
  const entityId = fieldStr(formData, "entity_id", 80) || null;
  const reason = fieldStr(formData, "reason", 500);
  if (!entityType || !reason) redirect(`/${locale}/admin/privacy?section=retention&err=invalid`);
  const id = addLegalHold({ entityType, entityId, reason, createdBy: session.id });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "legal_hold.add", entityType: "legal_hold", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { targetType: entityType } });
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=retention&saved=1`);
}

export async function releaseLegalHoldAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "legal_hold.release");
  const id = fieldInt(formData, "id");
  if (id) {
    releaseLegalHold(id, session.id);
    writeAudit({ actorId: session.id, actorRole: session.role, action: "legal_hold.release", entityType: "legal_hold", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  }
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=retention&saved=1`);
}

export async function createIncidentAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "incident.create");
  const title = fieldStr(formData, "title", 200);
  const typeRaw = fieldStr(formData, "type", 40);
  const sevRaw = fieldStr(formData, "severity", 20);
  const type = (INCIDENT_TYPES as readonly string[]).includes(typeRaw) ? typeRaw : "other";
  const severity = ["low", "medium", "high", "critical"].includes(sevRaw) ? sevRaw : "medium";
  if (title.length < 3) redirect(`/${locale}/admin/privacy?section=incidents&err=invalid`);

  const created = createIncident({
    title,
    type,
    severity,
    affectedData: fieldStr(formData, "affected_data", 1000),
    affectedCount: fieldInt(formData, "affected_count"),
    impact: fieldStr(formData, "impact", 2000),
    immediateActions: fieldStr(formData, "immediate_actions", 2000),
    owner: fieldStr(formData, "owner", 120) || session.name,
    notificationRequired: fieldBool(formData, "notification_required"),
    notificationNotes: fieldStr(formData, "notification_notes", 2000),
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "incident.create", entityType: "incident", entityId: created.id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { ref: created.ref, severity, type } });
  raiseAlert("incident_reported", severity === "critical" || severity === "high" ? "critical" : "high", `حادثة أمنية مسجلة ${created.ref}: ${title.slice(0, 80)} — راجع التزامات الإبلاغ (72 ساعة)`, { incidentId: created.id });
  revalidatePath(`/${locale}/admin/privacy`);
  revalidatePath(`/${locale}/admin/security`);
  redirect(`/${locale}/admin/privacy?section=incidents&saved=1`);
}

export async function updateIncidentAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const { session, meta } = await requirePrivacyManage(locale, "incident.update");
  const id = fieldInt(formData, "id");
  if (!id) redirect(`/${locale}/admin/privacy?section=incidents&err=invalid`);
  const statusRaw = fieldStr(formData, "status", 20);
  const status = ["open", "contained", "investigating", "resolved", "closed"].includes(statusRaw) ? statusRaw : undefined;
  updateIncident(id, {
    status,
    evidence: fieldStr(formData, "evidence", 4000),
    correctiveActions: fieldStr(formData, "corrective_actions", 4000),
    notificationRequired: fieldBool(formData, "notification_required"),
    notificationNotes: fieldStr(formData, "notification_notes", 2000),
    reportedToRegulatorAt: fieldStr(formData, "reported_to_regulator_at", 30) || null,
    closedAt: status === "closed" ? new Date().toISOString() : null,
  });
  writeAudit({ actorId: session.id, actorRole: session.role, action: "incident.update", entityType: "incident", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { status } });
  revalidatePath(`/${locale}/admin/privacy`);
  redirect(`/${locale}/admin/privacy?section=incidents&saved=1`);
}
