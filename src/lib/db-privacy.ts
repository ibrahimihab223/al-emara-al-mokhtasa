import fs from "node:fs";
import path from "node:path";
import { blindIndex, decField, encField, randomToken } from "./crypto";
import { getDb, getUploadDir } from "./db";
import { PRIVACY_NOTICES_SEED } from "./privacy-seed";

/* ───────────────────────────── إشعار الخصوصية ───────────────────────────── */

export interface PrivacyNoticeRow {
  id: number;
  locale: "ar" | "en";
  version: string;
  title: string;
  body: string;
  effective_date: string;
  published: number;
  created_at: string;
  updated_at: string;
}

export function getPublishedNotice(locale: "ar" | "en"): PrivacyNoticeRow | null {
  try {
    const row = getDb()
      .prepare("SELECT * FROM privacy_notices WHERE locale = ? AND published = 1 ORDER BY id DESC LIMIT 1")
      .get(locale) as unknown as PrivacyNoticeRow | undefined;
    if (row) return row;
  } catch {
    /* DB غير متاح على بيئة Serverless — العودة إلى البذرة الافتراضية */
  }
  const seed = PRIVACY_NOTICES_SEED.find((n) => n.locale === locale);
  if (seed) {
    return {
      id: 0,
      locale: seed.locale as "ar" | "en",
      version: seed.version,
      title: seed.title,
      body: seed.body,
      effective_date: seed.effective_date,
      published: 1,
      created_at: seed.effective_date,
      updated_at: seed.effective_date,
    };
  }
  return null;
}

export function listNotices(): PrivacyNoticeRow[] {
  return getDb().prepare("SELECT * FROM privacy_notices ORDER BY locale ASC, id DESC").all() as unknown as PrivacyNoticeRow[];
}

export function createNotice(input: { locale: "ar" | "en"; version: string; title: string; body: string; effectiveDate: string; publish: boolean }): number {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    if (input.publish) db.prepare("UPDATE privacy_notices SET published = 0, updated_at = ? WHERE locale = ? AND published = 1").run(now, input.locale);
    const result = db
      .prepare(
        "INSERT INTO privacy_notices (locale, version, title, body, effective_date, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(input.locale, input.version.trim().slice(0, 20), input.title.trim().slice(0, 160), input.body.trim(), input.effectiveDate, input.publish ? 1 : 0, now, now);
    db.exec("COMMIT");
    return Number(result.lastInsertRowid);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** نسخة الإشعار المعتمدة حاليًا لتخزينها مع الطلبات والموافقات */
export function currentNoticeVersion(locale: "ar" | "en" = "ar"): string {
  try {
    return getPublishedNotice(locale)?.version ?? getPublishedNotice("ar")?.version ?? "1.0";
  } catch {
    return "1.0";
  }
}

/* ───────────────────────────── الموافقات ───────────────────────────── */

export interface ConsentRow {
  id: number;
  subject_name_enc: string | null;
  subject_contact_enc: string | null;
  subject_contact_bidx: string | null;
  purpose: string;
  notice_version: string;
  source: string;
  method: string;
  granted_at: string;
  withdrawn_at: string | null;
  unsubscribe_token: string;
  ip: string | null;
}

export interface SafeConsent {
  id: number;
  name: string | null;
  contact: string | null;
  purpose: string;
  notice_version: string;
  source: string;
  method: string;
  granted_at: string;
  withdrawn_at: string | null;
  unsubscribe_token: string;
  ip: string | null;
}

export function decryptConsent(row: ConsentRow): SafeConsent {
  return {
    id: row.id,
    name: decField(row.subject_name_enc, "consents.subject_name_enc"),
    contact: decField(row.subject_contact_enc, "consents.subject_contact_enc"),
    purpose: row.purpose,
    notice_version: row.notice_version,
    source: row.source,
    method: row.method,
    granted_at: row.granted_at,
    withdrawn_at: row.withdrawn_at,
    unsubscribe_token: row.unsubscribe_token,
    ip: row.ip,
  };
}

export function createConsent(input: {
  name?: string | null;
  contact: string;
  purpose: "marketing" | "privacy_notice" | string;
  noticeVersion: string;
  source: string;
  method: string;
  grantedAt?: string;
  ip?: string | null;
}): { id: number; unsubscribeToken: string } {
  const db = getDb();
  const token = randomToken(24);
  const result = db
    .prepare(
      `INSERT INTO consents (subject_name_enc, subject_contact_enc, subject_contact_bidx, purpose, notice_version, source, method, granted_at, unsubscribe_token, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.name ? encField(input.name.slice(0, 160), "consents.subject_name_enc") : null,
      input.contact ? encField(input.contact.slice(0, 200), "consents.subject_contact_enc") : null,
      input.contact ? blindIndex(input.contact) : null,
      input.purpose,
      input.noticeVersion,
      input.source,
      input.method,
      input.grantedAt ?? new Date().toISOString(),
      token,
      input.ip ?? null,
    );
  return { id: Number(result.lastInsertRowid), unsubscribeToken: token };
}

export function listConsents(limit = 300): SafeConsent[] {
  const rows = getDb().prepare("SELECT * FROM consents ORDER BY id DESC LIMIT ?").all(limit) as unknown as ConsentRow[];
  return rows.map(decryptConsent);
}

export function getConsentByToken(token: string): SafeConsent | null {
  if (!token || token.length < 16) return null;
  const row = getDb().prepare("SELECT * FROM consents WHERE unsubscribe_token = ?").get(token) as unknown as ConsentRow | undefined;
  return row ? decryptConsent(row) : null;
}

export function withdrawConsentByToken(token: string): { ok: boolean; alreadyWithdrawn?: boolean; id?: number } {
  const row = getDb().prepare("SELECT id, withdrawn_at FROM consents WHERE unsubscribe_token = ?").get(token) as
    | { id: number; withdrawn_at: string | null }
    | undefined;
  if (!row) return { ok: false };
  if (row.withdrawn_at) return { ok: true, alreadyWithdrawn: true, id: row.id };
  getDb().prepare("UPDATE consents SET withdrawn_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
  return { ok: true, id: row.id };
}

export function withdrawConsentsById(id: number): boolean {
  const result = getDb()
    .prepare("UPDATE consents SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL")
    .run(new Date().toISOString(), id);
  return Number(result.changes) > 0;
}

export function consentStats(): { marketingActive: number; marketingWithdrawn: number; total: number } {
  const row = getDb()
    .prepare(
      `SELECT
        SUM(CASE WHEN purpose = 'marketing' AND withdrawn_at IS NULL THEN 1 ELSE 0 END) AS marketingActive,
        SUM(CASE WHEN purpose = 'marketing' AND withdrawn_at IS NOT NULL THEN 1 ELSE 0 END) AS marketingWithdrawn,
        COUNT(*) AS total
       FROM consents`,
    )
    .get() as { marketingActive: number | null; marketingWithdrawn: number | null; total: number | null };
  return {
    marketingActive: Number(row.marketingActive ?? 0),
    marketingWithdrawn: Number(row.marketingWithdrawn ?? 0),
    total: Number(row.total ?? 0),
  };
}

/* ───────────────────────────── طلبات أصحاب البيانات (DSR) ───────────────────────────── */

export interface DsrRow {
  id: number;
  ref: string;
  request_type: string;
  subject_name_enc: string | null;
  contact_enc: string | null;
  contact_bidx: string | null;
  details_enc: string | null;
  identity_verified: number;
  status: string;
  received_at: string;
  due_at: string;
  extended_due_at: string | null;
  extension_reason: string | null;
  assigned_to: string | null;
  resolution: string | null;
  rejection_reason_enc: string | null;
  correspondence_enc: string | null;
  completed_at: string | null;
  updated_at: string;
}

export interface SafeDsr {
  id: number;
  ref: string;
  request_type: string;
  subject_name: string | null;
  contact: string | null;
  details: string | null;
  identity_verified: number;
  status: string;
  received_at: string;
  due_at: string;
  extended_due_at: string | null;
  extension_reason: string | null;
  assigned_to: string | null;
  resolution: string | null;
  rejection_reason: string | null;
  correspondence: string | null;
  completed_at: string | null;
  updated_at: string;
}

export const DSR_TYPES = ["access", "copy", "correct", "delete", "withdraw_consent", "object", "other"] as const;
export const DSR_STATUSES = ["received", "identity_verification", "in_progress", "completed", "rejected"] as const;

export function decryptDsr(row: DsrRow): SafeDsr {
  return {
    id: row.id,
    ref: row.ref,
    request_type: row.request_type,
    subject_name: decField(row.subject_name_enc, "dsr_requests.subject_name_enc"),
    contact: decField(row.contact_enc, "dsr_requests.contact_enc"),
    details: decField(row.details_enc, "dsr_requests.details_enc"),
    identity_verified: row.identity_verified,
    status: row.status,
    received_at: row.received_at,
    due_at: row.due_at,
    extended_due_at: row.extended_due_at,
    extension_reason: row.extension_reason,
    assigned_to: row.assigned_to,
    resolution: row.resolution,
    rejection_reason: decField(row.rejection_reason_enc, "dsr_requests.rejection_reason_enc"),
    correspondence: decField(row.correspondence_enc, "dsr_requests.correspondence_enc"),
    completed_at: row.completed_at,
    updated_at: row.updated_at,
  };
}

export function createDsr(input: { requestType: string; name: string; contact: string; details: string; locale?: string }): { id: number; ref: string; dueAt: string } {
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const due = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const dueIso = due.toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db
      .prepare(
        `INSERT INTO dsr_requests (ref, request_type, subject_name_enc, contact_enc, contact_bidx, details_enc, status, received_at, due_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'received', ?, ?, ?)`,
      )
      .run(
        `PENDING-${randomToken(8)}`,
        input.requestType,
        encField(input.name, "dsr_requests.subject_name_enc"),
        encField(input.contact, "dsr_requests.contact_enc"),
        blindIndex(input.contact),
        encField(input.details, "dsr_requests.details_enc"),
        nowIso,
        dueIso,
        nowIso,
      );
    const id = Number(result.lastInsertRowid);
    const ref = `DSR-${now.getFullYear()}-${String(id).padStart(4, "0")}`;
    db.prepare("UPDATE dsr_requests SET ref = ? WHERE id = ?").run(ref, id);
    db.exec("COMMIT");
    return { id, ref, dueAt: dueIso };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listDsr(): SafeDsr[] {
  const rows = getDb().prepare("SELECT * FROM dsr_requests ORDER BY id DESC LIMIT 300").all() as unknown as DsrRow[];
  return rows.map(decryptDsr);
}

export function getDsr(id: number): SafeDsr | null {
  const row = getDb().prepare("SELECT * FROM dsr_requests WHERE id = ?").get(id) as unknown as DsrRow | undefined;
  return row ? decryptDsr(row) : null;
}

export function updateDsr(
  id: number,
  patch: {
    status?: string;
    identityVerified?: boolean;
    assignedTo?: string;
    resolution?: string;
    rejectionReason?: string;
    correspondence?: string;
    extendedDueAt?: string | null;
    extensionReason?: string;
    completedAt?: string | null;
  },
): boolean {
  const sets: string[] = ["updated_at = ?"];
  const params: (string | number | null)[] = [new Date().toISOString()];
  if (patch.status !== undefined) {
    sets.push("status = ?");
    params.push(patch.status);
  }
  if (patch.identityVerified !== undefined) {
    sets.push("identity_verified = ?");
    params.push(patch.identityVerified ? 1 : 0);
  }
  if (patch.assignedTo !== undefined) {
    sets.push("assigned_to = ?");
    params.push(patch.assignedTo.slice(0, 160) || null);
  }
  if (patch.resolution !== undefined) {
    sets.push("resolution = ?");
    params.push(patch.resolution.slice(0, 2000) || null);
  }
  if (patch.rejectionReason !== undefined) {
    sets.push("rejection_reason_enc = ?");
    params.push(patch.rejectionReason ? encField(patch.rejectionReason.slice(0, 2000), "dsr_requests.rejection_reason_enc") : null);
  }
  if (patch.correspondence !== undefined) {
    sets.push("correspondence_enc = ?");
    params.push(patch.correspondence ? encField(patch.correspondence.slice(0, 8000), "dsr_requests.correspondence_enc") : null);
  }
  if (patch.extendedDueAt !== undefined) {
    sets.push("extended_due_at = ?");
    params.push(patch.extendedDueAt);
  }
  if (patch.extensionReason !== undefined) {
    sets.push("extension_reason = ?");
    params.push(patch.extensionReason.slice(0, 500) || null);
  }
  if (patch.completedAt !== undefined) {
    sets.push("completed_at = ?");
    params.push(patch.completedAt);
  }
  params.push(id);
  const result = getDb().prepare(`UPDATE dsr_requests SET ${sets.join(", ")} WHERE id = ?`).run(...params);
  return Number(result.changes) > 0;
}

export interface PersonalRecordMatch {
  type: "quote" | "message";
  id: number;
  ref: string;
  name: string;
  phone: string;
  email: string | null;
  createdAt: string;
  summary: string;
}

/** البحث في الطلبات والرسائل غير المجهولة عن سجلات تطابق بيانات صاحب الطلب (للوصول/الإتلاف) */
export function searchPersonalRecords(query: string, limit = 50): PersonalRecordMatch[] {
  const q = query.trim().toLowerCase();
  if (q.length < 3) return [];
  const db = getDb();
  const digits = q.replace(/\D/g, "");
  const matches = (name: string, phone: string, email: string | null): boolean => {
    if (name.toLowerCase().includes(q)) return true;
    if (email && email.toLowerCase() === q) return true;
    if (digits.length >= 6 && phone.replace(/\D/g, "").includes(digits)) return true;
    return false;
  };
  const out: PersonalRecordMatch[] = [];
  const quotes = db
    .prepare("SELECT id, ref, name, phone, email, description, created_at FROM quote_requests WHERE anonymized_at IS NULL ORDER BY id DESC LIMIT 500")
    .all() as unknown as { id: number; ref: string | null; name: string; phone: string; email: string | null; description: string; created_at: string }[];
  for (const row of quotes) {
    const name = decField(row.name, "quote_requests.name") ?? "";
    const phone = decField(row.phone, "quote_requests.phone") ?? "";
    const email = decField(row.email, "quote_requests.email");
    if (matches(name, phone, email)) {
      out.push({
        type: "quote",
        id: row.id,
        ref: row.ref ?? `#${row.id}`,
        name,
        phone,
        email,
        createdAt: row.created_at,
        summary: (decField(row.description, "quote_requests.description") ?? "").slice(0, 180),
      });
      if (out.length >= limit) return out;
    }
  }
  const messages = db
    .prepare("SELECT id, name, phone, email, message, created_at FROM contact_messages WHERE anonymized_at IS NULL ORDER BY id DESC LIMIT 500")
    .all() as unknown as { id: number; name: string; phone: string; email: string | null; message: string; created_at: string }[];
  for (const row of messages) {
    const name = decField(row.name, "contact_messages.name") ?? "";
    const phone = decField(row.phone, "contact_messages.phone") ?? "";
    const email = decField(row.email, "contact_messages.email");
    if (matches(name, phone, email)) {
      out.push({
        type: "message",
        id: row.id,
        ref: `MSG-${row.id}`,
        name,
        phone,
        email,
        createdAt: row.created_at,
        summary: (decField(row.message, "contact_messages.message") ?? "").slice(0, 180),
      });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/** إخفاء هوية طلب (لا يمكن عكسه) — يحذف المرفق المشفر أيضًا */
export function anonymizeQuote(id: number): boolean {
  const db = getDb();
  const now = new Date().toISOString();
  const row = db.prepare("SELECT attachment FROM quote_requests WHERE id = ? AND anonymized_at IS NULL").get(id) as
    | { attachment: string | null }
    | undefined;
  if (!row) return false;
  const att = db.prepare("SELECT uuid, storage_key FROM attachments WHERE quote_id = ? AND deleted_at IS NULL").all(id) as unknown as {
    uuid: string;
    storage_key: string;
  }[];
  for (const a of att) removeStoredAttachmentFile(a.storage_key);
  db.prepare("UPDATE attachments SET deleted_at = ? WHERE quote_id = ? AND deleted_at IS NULL").run(now, id);
  const result = db
    .prepare(
      `UPDATE quote_requests SET name = ?, phone = ?, email = NULL, company = NULL, description = ?, admin_notes = NULL, attachment = NULL, attachment_name = NULL, anonymized_at = ?, updated_at = ? WHERE id = ? AND anonymized_at IS NULL`,
    )
    .run(encField("محذوف", "quote_requests.name"), encField("محذوف", "quote_requests.phone"), encField("محذوف", "quote_requests.description"), now, now, id);
  return Number(result.changes) > 0;
}

export function anonymizeMessage(id: number): boolean {
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      `UPDATE contact_messages SET name = ?, phone = ?, email = NULL, subject = NULL, message = ?, anonymized_at = ? WHERE id = ? AND anonymized_at IS NULL`,
    )
    .run(
      encField("محذوف", "contact_messages.name"),
      encField("محذوف", "contact_messages.phone"),
      encField("محذوف", "contact_messages.message"),
      now,
      id,
    );
  return Number(result.changes) > 0;
}

export function removeStoredAttachmentFile(storageKey: string): boolean {
  const safe = path.basename(storageKey);
  if (!/^[a-f0-9-]{36}\.enc$/i.test(safe)) return false;
  const filePath = path.join(getUploadDir(), safe);
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
}

/* ───────────────────────────── الحوكمة: RoPA / DPIA / النقل / المخزون ───────────────────────────── */

export interface RopaRow {
  id: number;
  activity: string;
  purpose: string | null;
  data_subjects: string | null;
  data_categories: string | null;
  recipients: string | null;
  retention: string | null;
  cross_border: number;
  cross_border_details: string | null;
  legal_basis: string | null;
  security_measures: string | null;
  dpia_required: number;
  updated_at: string;
}

export function listRopa(): RopaRow[] {
  return getDb().prepare("SELECT * FROM ropa_records ORDER BY id ASC").all() as unknown as RopaRow[];
}

export function saveRopa(input: Partial<RopaRow> & { activity: string }): number {
  const db = getDb();
  const now = new Date().toISOString();
  if (input.id) {
    db.prepare(
      `UPDATE ropa_records SET activity = ?, purpose = ?, data_subjects = ?, data_categories = ?, recipients = ?, retention = ?, cross_border = ?, cross_border_details = ?, legal_basis = ?, security_measures = ?, dpia_required = ?, updated_at = ? WHERE id = ?`,
    ).run(
      input.activity,
      input.purpose ?? null,
      input.data_subjects ?? null,
      input.data_categories ?? null,
      input.recipients ?? null,
      input.retention ?? null,
      input.cross_border ? 1 : 0,
      input.cross_border_details ?? null,
      input.legal_basis ?? null,
      input.security_measures ?? null,
      input.dpia_required ? 1 : 0,
      now,
      input.id,
    );
    return input.id;
  }
  const result = db
    .prepare(
      `INSERT INTO ropa_records (activity, purpose, data_subjects, data_categories, recipients, retention, cross_border, cross_border_details, legal_basis, security_measures, dpia_required, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.activity,
      input.purpose ?? null,
      input.data_subjects ?? null,
      input.data_categories ?? null,
      input.recipients ?? null,
      input.retention ?? null,
      input.cross_border ? 1 : 0,
      input.cross_border_details ?? null,
      input.legal_basis ?? null,
      input.security_measures ?? null,
      input.dpia_required ? 1 : 0,
      now,
    );
  return Number(result.lastInsertRowid);
}

export interface DpiaRow {
  id: number;
  title: string;
  processing_type: string | null;
  purpose: string | null;
  data_used: string | null;
  data_sources: string | null;
  subject_categories: string | null;
  recipients: string | null;
  geographic_scope: string | null;
  risks: string | null;
  impact: string | null;
  mitigations: string | null;
  residual_risk: string | null;
  status: string;
  reviewed_by: string | null;
  review_date: string | null;
  created_at: string;
  updated_at: string;
}

export function listDpia(): DpiaRow[] {
  return getDb().prepare("SELECT * FROM dpia_records ORDER BY id DESC").all() as unknown as DpiaRow[];
}

export function saveDpia(input: Partial<DpiaRow> & { title: string }): number {
  const db = getDb();
  const now = new Date().toISOString();
  if (input.id) {
    db.prepare(
      `UPDATE dpia_records SET title = ?, processing_type = ?, purpose = ?, data_used = ?, data_sources = ?, subject_categories = ?, recipients = ?, geographic_scope = ?, risks = ?, impact = ?, mitigations = ?, residual_risk = ?, status = ?, reviewed_by = ?, review_date = ?, updated_at = ? WHERE id = ?`,
    ).run(
      input.title,
      input.processing_type ?? null,
      input.purpose ?? null,
      input.data_used ?? null,
      input.data_sources ?? null,
      input.subject_categories ?? null,
      input.recipients ?? null,
      input.geographic_scope ?? null,
      input.risks ?? null,
      input.impact ?? null,
      input.mitigations ?? null,
      input.residual_risk ?? null,
      input.status ?? "draft",
      input.reviewed_by ?? null,
      input.review_date ?? null,
      now,
      input.id,
    );
    return input.id;
  }
  const result = db
    .prepare(
      `INSERT INTO dpia_records (title, processing_type, purpose, data_used, data_sources, subject_categories, recipients, geographic_scope, risks, impact, mitigations, residual_risk, status, reviewed_by, review_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.title,
      input.processing_type ?? null,
      input.purpose ?? null,
      input.data_used ?? null,
      input.data_sources ?? null,
      input.subject_categories ?? null,
      input.recipients ?? null,
      input.geographic_scope ?? null,
      input.risks ?? null,
      input.impact ?? null,
      input.mitigations ?? null,
      input.residual_risk ?? null,
      input.status ?? "draft",
      input.reviewed_by ?? null,
      input.review_date ?? null,
      now,
      now,
    );
  return Number(result.lastInsertRowid);
}

export interface TransferRow {
  id: number;
  provider: string;
  company: string | null;
  service_type: string | null;
  data_center_country: string | null;
  data_types: string | null;
  purpose: string | null;
  recipient: string | null;
  legal_basis: string | null;
  safeguards: string | null;
  risk_assessment: string | null;
  status: string;
  review_date: string | null;
  notes: string | null;
  updated_at: string;
}

export const TRANSFER_STATUSES = ["pending_review", "approved_with_safeguards", "not_applicable", "rejected"] as const;

export function listTransfers(): TransferRow[] {
  return getDb().prepare("SELECT * FROM transfer_records ORDER BY id ASC").all() as unknown as TransferRow[];
}

export function updateTransfer(
  id: number,
  patch: Partial<Pick<TransferRow, "provider" | "company" | "service_type" | "data_center_country" | "data_types" | "purpose" | "recipient" | "legal_basis" | "safeguards" | "risk_assessment" | "status" | "review_date" | "notes">>,
): boolean {
  const fields: (keyof typeof patch)[] = [
    "provider",
    "company",
    "service_type",
    "data_center_country",
    "data_types",
    "purpose",
    "recipient",
    "legal_basis",
    "safeguards",
    "risk_assessment",
    "status",
    "review_date",
    "notes",
  ];
  const sets: string[] = ["updated_at = ?"];
  const params: (string | null)[] = [new Date().toISOString()];
  for (const f of fields) {
    if (patch[f] !== undefined) {
      sets.push(`${f} = ?`);
      params.push((patch[f] as string | null) || null);
    }
  }
  params.push(String(id));
  const result = getDb().prepare(`UPDATE transfer_records SET ${sets.join(", ")} WHERE id = ?`).run(...params);
  return Number(result.changes) > 0;
}

export interface InventoryRow {
  id: number;
  name: string;
  category: string | null;
  classification: string;
  legal_nature: string;
  purpose: string | null;
  source: string | null;
  data_subject: string | null;
  department: string | null;
  storage_location: string | null;
  recipients: string | null;
  retention: string | null;
  cross_border: number;
  cross_border_details: string | null;
  legal_basis: string | null;
  security_measures: string | null;
  notes: string | null;
  updated_at: string;
}

export function listInventory(): InventoryRow[] {
  return getDb().prepare("SELECT * FROM data_inventory ORDER BY id ASC").all() as unknown as InventoryRow[];
}

/* ───────────────────────────── الاحتفاظ والحذف والحجز القانوني ───────────────────────────── */

export interface RetentionRuleRow {
  id: number;
  category: string;
  description: string | null;
  retention_months: number;
  action: "anonymize" | "delete" | "archive" | string;
  basis: string | null;
  auto_apply: number;
  updated_at: string;
}

export function listRetentionRules(): RetentionRuleRow[] {
  return getDb().prepare("SELECT * FROM retention_rules ORDER BY id ASC").all() as unknown as RetentionRuleRow[];
}

export function updateRetentionRule(id: number, patch: { retentionMonths?: number; action?: string; autoApply?: boolean; description?: string; basis?: string }): boolean {
  const sets: string[] = ["updated_at = ?"];
  const params: (string | number)[] = [new Date().toISOString()];
  if (patch.retentionMonths !== undefined) {
    sets.push("retention_months = ?");
    params.push(Math.max(1, Math.floor(patch.retentionMonths)));
  }
  if (patch.action !== undefined) {
    sets.push("action = ?");
    params.push(patch.action);
  }
  if (patch.autoApply !== undefined) {
    sets.push("auto_apply = ?");
    params.push(patch.autoApply ? 1 : 0);
  }
  if (patch.description !== undefined) {
    sets.push("description = ?");
    params.push(patch.description.slice(0, 300));
  }
  if (patch.basis !== undefined) {
    sets.push("basis = ?");
    params.push(patch.basis.slice(0, 300));
  }
  params.push(id);
  const result = getDb().prepare(`UPDATE retention_rules SET ${sets.join(", ")} WHERE id = ?`).run(...params);
  return Number(result.changes) > 0;
}

export interface LegalHoldRow {
  id: number;
  entity_type: string;
  entity_id: string | null;
  reason: string;
  created_by: number | null;
  created_at: string;
  released_by: number | null;
  released_at: string | null;
}

export function listLegalHolds(activeOnly = false): LegalHoldRow[] {
  const sql = activeOnly
    ? "SELECT * FROM legal_holds WHERE released_at IS NULL ORDER BY id DESC"
    : "SELECT * FROM legal_holds ORDER BY id DESC LIMIT 200";
  return getDb().prepare(sql).all() as unknown as LegalHoldRow[];
}

export function addLegalHold(input: { entityType: string; entityId?: string | null; reason: string; createdBy: number | null }): number {
  const result = getDb()
    .prepare("INSERT INTO legal_holds (entity_type, entity_id, reason, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(input.entityType.slice(0, 60), input.entityId ? String(input.entityId).slice(0, 80) : null, input.reason.slice(0, 500), input.createdBy, new Date().toISOString());
  return Number(result.lastInsertRowid);
}

export function releaseLegalHold(id: number, releasedBy: number): boolean {
  const result = getDb()
    .prepare("UPDATE legal_holds SET released_by = ?, released_at = ? WHERE id = ? AND released_at IS NULL")
    .run(releasedBy, new Date().toISOString(), id);
  return Number(result.changes) > 0;
}

/** هل السجل (أو فئته بالكامل) تحت حجز قانوني نشط؟ */
export function isUnderLegalHold(entityType: string, entityId?: number | string | null): boolean {
  const row = getDb()
    .prepare(
      "SELECT id FROM legal_holds WHERE released_at IS NULL AND entity_type = ? AND (entity_id IS NULL OR entity_id = ?) LIMIT 1",
    )
    .get(entityType, entityId !== undefined && entityId !== null ? String(entityId) : "") as { id: number } | undefined;
  return Boolean(row);
}

export interface DeletionLogRow {
  id: number;
  ts: string;
  entity_type: string;
  entity_id: string | null;
  action: string;
  reason: string | null;
  performed_by: string | null;
  details: string | null;
}

export function logDeletion(input: { entityType: string; entityId?: string | number | null; action: string; reason: string; performedBy: string; details?: string | null }): number {
  const result = getDb()
    .prepare("INSERT INTO deletion_logs (ts, entity_type, entity_id, action, reason, performed_by, details) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(
      new Date().toISOString(),
      input.entityType.slice(0, 60),
      input.entityId !== undefined && input.entityId !== null ? String(input.entityId).slice(0, 80) : null,
      input.action.slice(0, 40),
      input.reason.slice(0, 300),
      input.performedBy.slice(0, 80),
      input.details ? input.details.slice(0, 500) : null,
    );
  return Number(result.lastInsertRowid);
}

export function listDeletionLogs(limit = 200): DeletionLogRow[] {
  return getDb().prepare("SELECT * FROM deletion_logs ORDER BY id DESC LIMIT ?").all(limit) as unknown as DeletionLogRow[];
}

/* ───────────────────────────── الحوادث ───────────────────────────── */

export interface IncidentRow {
  id: number;
  ref: string;
  title: string;
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "contained" | "investigating" | "resolved" | "closed";
  detected_at: string;
  reported_internal_at: string | null;
  affected_data: string | null;
  affected_count: number | null;
  impact: string | null;
  immediate_actions: string | null;
  evidence: string | null;
  owner: string | null;
  corrective_actions: string | null;
  notification_required: number;
  notification_notes: string | null;
  reported_to_regulator_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export const INCIDENT_TYPES = ["data_breach", "unauthorized_access", "malware", "availability", "insider", "lost_device", "other"] as const;

export function listIncidents(): IncidentRow[] {
  return getDb().prepare("SELECT * FROM incidents ORDER BY id DESC LIMIT 200").all() as unknown as IncidentRow[];
}

export function getIncident(id: number): IncidentRow | null {
  return (getDb().prepare("SELECT * FROM incidents WHERE id = ?").get(id) as unknown as IncidentRow | undefined) ?? null;
}

export function createIncident(input: {
  title: string;
  type: string;
  severity: string;
  detectedAt?: string;
  affectedData?: string;
  affectedCount?: number | null;
  impact?: string;
  immediateActions?: string;
  owner?: string;
  notificationRequired?: boolean;
  notificationNotes?: string;
}): { id: number; ref: string } {
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db
      .prepare(
        `INSERT INTO incidents (ref, title, type, severity, status, detected_at, reported_internal_at, affected_data, affected_count, impact, immediate_actions, owner, notification_required, notification_notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        `PENDING-${randomToken(8)}`,
        input.title.slice(0, 200),
        input.type,
        input.severity,
        input.detectedAt || nowIso,
        nowIso,
        input.affectedData?.slice(0, 1000) || null,
        input.affectedCount ?? null,
        input.impact?.slice(0, 2000) || null,
        input.immediateActions?.slice(0, 2000) || null,
        input.owner?.slice(0, 120) || null,
        input.notificationRequired ? 1 : 0,
        input.notificationNotes?.slice(0, 2000) || null,
        nowIso,
        nowIso,
      );
    const id = Number(result.lastInsertRowid);
    const ref = `INC-${now.getFullYear()}-${String(id).padStart(4, "0")}`;
    db.prepare("UPDATE incidents SET ref = ? WHERE id = ?").run(ref, id);
    db.exec("COMMIT");
    return { id, ref };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function updateIncident(
  id: number,
  patch: {
    status?: string;
    severity?: string;
    impact?: string;
    immediateActions?: string;
    evidence?: string;
    owner?: string;
    correctiveActions?: string;
    notificationRequired?: boolean;
    notificationNotes?: string;
    reportedToRegulatorAt?: string | null;
    closedAt?: string | null;
  },
): boolean {
  const map: Record<string, string> = {
    status: "status",
    severity: "severity",
    impact: "impact",
    immediateActions: "immediate_actions",
    evidence: "evidence",
    owner: "owner",
    correctiveActions: "corrective_actions",
    notificationNotes: "notification_notes",
  };
  const sets: string[] = ["updated_at = ?"];
  const params: (string | number | null)[] = [new Date().toISOString()];
  for (const [key, col] of Object.entries(map)) {
    const value = (patch as Record<string, unknown>)[key];
    if (value !== undefined) {
      sets.push(`${col} = ?`);
      params.push(typeof value === "string" ? value.slice(0, 4000) : null);
    }
  }
  if (patch.notificationRequired !== undefined) {
    sets.push("notification_required = ?");
    params.push(patch.notificationRequired ? 1 : 0);
  }
  if (patch.reportedToRegulatorAt !== undefined) {
    sets.push("reported_to_regulator_at = ?");
    params.push(patch.reportedToRegulatorAt || null);
  }
  if (patch.closedAt !== undefined) {
    sets.push("closed_at = ?");
    params.push(patch.closedAt || null);
  }
  params.push(id);
  const result = getDb().prepare(`UPDATE incidents SET ${sets.join(", ")} WHERE id = ?`).run(...params);
  return Number(result.changes) > 0;
}
