import type { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import crypto from "node:crypto";
import path from "node:path";
import { hashPassword } from "./password";
import {
  blindIndex,
  decField,
  encField,
  encryptBuffer,
  getProductionSecretErrors,
  isEncryptedField,
  sha256Hex,
  type Keyring,
} from "./crypto";
import {
  DATA_INVENTORY_SEED,
  DPIA_SEED,
  PRIVACY_NOTICES_SEED,
  RETENTION_SEED,
  ROPA_SEED,
  TRANSFER_SEED,
} from "./privacy-seed";
import type { Role } from "./rbac";

export type QuoteSector = "metal" | "advertising";
export type QuoteStatus = "new" | "review" | "quoted" | "closed";
export type MessageStatus = "new" | "read";

export interface QuoteRow {
  id: number;
  ref: string;
  sector: QuoteSector;
  service: string;
  description: string;
  finish: string | null;
  usage: string | null;
  dimensions: string | null;
  quantity: string | null;
  city: string | null;
  timeline: string | null;
  budget: string | null;
  name: string;
  company: string | null;
  phone: string;
  email: string | null;
  preferred_contact: string | null;
  attachment: string | null;
  attachment_name: string | null;
  attachment_mime?: string | null;
  attachment_size?: number | null;
  status: QuoteStatus;
  admin_notes: string | null;
  privacy_notice_version?: string | null;
  marketing_consent?: number;
  consent_at?: string | null;
  anonymized_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  subject: string | null;
  message: string;
  status: MessageStatus;
  privacy_notice_version?: string | null;
  marketing_consent?: number;
  consent_at?: string | null;
  anonymized_at?: string | null;
  created_at: string;
}

export interface AdminUserRecord {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  is_active: number;
  failed_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  password_changed_at: string | null;
  must_change_password: number;
  mfa_enabled: number;
  mfa_secret_enc: string | null;
  mfa_recovery_hashes: string | null;
  mfa_last_used_step: number | null;
  email_bidx: string | null;
  created_at: string;
}

export interface SafeAdminUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  is_active: number;
  last_login_at: string | null;
  password_changed_at: string | null;
  mfa_enabled: number;
  locked_until: string | null;
  created_at: string;
}

export interface AttachmentMetaRow {
  id: number;
  uuid: string;
  quote_id: number | null;
  storage_key: string;
  original_name_enc: string | null;
  mime: string;
  size: number;
  sha256: string;
  key_id: string | null;
  scan_result: string;
  scan_notes: string | null;
  created_at: string;
  deleted_at: string | null;
}

export interface QuoteInput {
  sector: QuoteSector;
  service: string;
  description: string;
  finish?: string;
  usage?: string;
  dimensions?: string;
  quantity?: string;
  city?: string;
  timeline?: string;
  budget?: string;
  name: string;
  company?: string;
  phone: string;
  email?: string;
  preferred_contact?: string;
  privacy_notice_version?: string;
  marketing_consent?: boolean;
  attachment?: {
    uuid: string;
    storageKey: string;
    originalName: string;
    mime: string;
    size: number;
    sha256: string;
    keyId: string;
    scanResult: string;
    scanNotes?: string | null;
  } | null;
}

export interface MessageInput {
  name: string;
  phone: string;
  email?: string;
  subject?: string;
  message: string;
  privacy_notice_version?: string;
  marketing_consent?: boolean;
}

const globalForDb = globalThis as unknown as {
  __amDb?: DatabaseSync;
  __amDataDir?: string;
};

export function getDataDir(): string {
  if (!globalForDb.__amDataDir) {
    if (process.env.DATA_DIR) {
      globalForDb.__amDataDir = path.resolve(process.env.DATA_DIR);
    } else if (process.env.VERCEL) {
      // بيئة Vercel Serverless: مجلد المشروع للقراءة فقط — نستخدم /tmp القابل للكتابة (مؤقت لكل نسخة)
      globalForDb.__amDataDir = path.join(os.tmpdir(), "al-emara-data");
    } else {
      globalForDb.__amDataDir = path.resolve(path.join(process.cwd(), "data"));
    }
  }
  return globalForDb.__amDataDir;
}

export function getUploadDir(): string {
  return path.join(getDataDir(), "uploads");
}

export function getBackupDir(): string {
  return path.join(getDataDir(), "backups");
}

/** ملفات الترحيل القديمة كانت بأسماء UUID.ext — نستخرج UUID منها */
export function legacyAttachmentUuid(name: string): string | null {
  const base = path.basename(name);
  const m = base.match(/^([a-f0-9-]{36})(?:\.(jpg|png|webp|pdf))?$/i);
  return m ? m[1] : null;
}

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

/* ───────────────────────────── المخطط الأساسي (الإصدار 1) ───────────────────────────── */

const BASE_SCHEMA = `
CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quote_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT UNIQUE,
  sector TEXT NOT NULL CHECK (sector IN ('metal','advertising')),
  service TEXT NOT NULL,
  description TEXT NOT NULL,
  finish TEXT,
  usage TEXT,
  dimensions TEXT,
  quantity TEXT,
  city TEXT,
  timeline TEXT,
  budget TEXT,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  preferred_contact TEXT,
  attachment TEXT,
  attachment_name TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','review','quoted','closed')),
  admin_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quote_requests(status);
CREATE INDEX IF NOT EXISTS idx_quotes_sector ON quote_requests(sector);
CREATE INDEX IF NOT EXISTS idx_quotes_created ON quote_requests(created_at);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  subject TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_status ON contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_messages_created ON contact_messages(created_at);
`;

/* ───────────────────────────── المخطط الأمني/الخصوصي (الإصدار 2) ───────────────────────────── */

const V2_TABLES = `
CREATE TABLE IF NOT EXISTS auth_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  idle_expires_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  revoked_at TEXT,
  revoked_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_bidx TEXT,
  ip TEXT,
  success INTEGER NOT NULL DEFAULT 0,
  ts TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ts ON login_attempts(ts);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mfa_challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_mfa_challenges_user ON mfa_challenges(user_id);

CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_by INTEGER,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  actor_id INTEGER,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  result TEXT NOT NULL DEFAULT 'success',
  ip TEXT,
  user_agent TEXT,
  reason TEXT,
  metadata TEXT,
  prev_hash TEXT,
  entry_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_logs(ts);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id);
CREATE TRIGGER IF NOT EXISTS audit_logs_no_update BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only');
END;
CREATE TRIGGER IF NOT EXISTS audit_logs_no_delete BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE TABLE IF NOT EXISTS security_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low','medium','high','critical')),
  summary TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','closed')),
  acknowledged_by INTEGER,
  acknowledged_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON security_alerts(status);

CREATE TABLE IF NOT EXISTS attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  quote_id INTEGER,
  storage_key TEXT NOT NULL,
  original_name_enc TEXT,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  key_id TEXT,
  scan_result TEXT NOT NULL DEFAULT 'skipped',
  scan_notes TEXT,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_attachments_quote ON attachments(quote_id);

CREATE TABLE IF NOT EXISTS privacy_notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  locale TEXT NOT NULL CHECK (locale IN ('ar','en')),
  version TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(locale, version)
);

CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_name_enc TEXT,
  subject_contact_enc TEXT,
  subject_contact_bidx TEXT,
  purpose TEXT NOT NULL,
  notice_version TEXT NOT NULL,
  source TEXT NOT NULL,
  method TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  withdrawn_at TEXT,
  unsubscribe_token TEXT NOT NULL UNIQUE,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS idx_consents_contact ON consents(subject_contact_bidx);

CREATE TABLE IF NOT EXISTS dsr_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL,
  subject_name_enc TEXT,
  contact_enc TEXT,
  contact_bidx TEXT,
  details_enc TEXT,
  identity_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'received',
  received_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  extended_due_at TEXT,
  extension_reason TEXT,
  assigned_to TEXT,
  resolution TEXT,
  rejection_reason_enc TEXT,
  correspondence_enc TEXT,
  completed_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS data_inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT,
  classification TEXT NOT NULL DEFAULT 'internal',
  legal_nature TEXT NOT NULL DEFAULT 'personal',
  purpose TEXT,
  source TEXT,
  data_subject TEXT,
  department TEXT,
  storage_location TEXT,
  recipients TEXT,
  retention TEXT,
  cross_border INTEGER NOT NULL DEFAULT 0,
  cross_border_details TEXT,
  legal_basis TEXT,
  security_measures TEXT,
  notes TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ropa_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity TEXT NOT NULL,
  purpose TEXT,
  data_subjects TEXT,
  data_categories TEXT,
  recipients TEXT,
  retention TEXT,
  cross_border INTEGER NOT NULL DEFAULT 0,
  cross_border_details TEXT,
  legal_basis TEXT,
  security_measures TEXT,
  dpia_required INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dpia_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  processing_type TEXT,
  purpose TEXT,
  data_used TEXT,
  data_sources TEXT,
  subject_categories TEXT,
  recipients TEXT,
  geographic_scope TEXT,
  risks TEXT,
  impact TEXT,
  mitigations TEXT,
  residual_risk TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  reviewed_by TEXT,
  review_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transfer_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  company TEXT,
  service_type TEXT,
  data_center_country TEXT,
  data_types TEXT,
  purpose TEXT,
  recipient TEXT,
  legal_basis TEXT,
  safeguards TEXT,
  risk_assessment TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review',
  review_date TEXT,
  notes TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS retention_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL UNIQUE,
  description TEXT,
  retention_months INTEGER NOT NULL,
  action TEXT NOT NULL DEFAULT 'anonymize',
  basis TEXT,
  auto_apply INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS legal_holds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  reason TEXT NOT NULL,
  created_by INTEGER,
  created_at TEXT NOT NULL,
  released_by INTEGER,
  released_at TEXT
);

CREATE TABLE IF NOT EXISTS deletion_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  action TEXT NOT NULL,
  reason TEXT,
  performed_by TEXT,
  details TEXT
);

CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','contained','investigating','resolved','closed')),
  detected_at TEXT NOT NULL,
  reported_internal_at TEXT,
  affected_data TEXT,
  affected_count INTEGER,
  impact TEXT,
  immediate_actions TEXT,
  evidence TEXT,
  owner TEXT,
  corrective_actions TEXT,
  notification_required INTEGER NOT NULL DEFAULT 0,
  notification_notes TEXT,
  reported_to_regulator_at TEXT,
  closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

const V3_TABLES = `
CREATE TABLE IF NOT EXISTS official_mailboxes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_name TEXT NOT NULL,
  email_enc TEXT NOT NULL,
  email_bidx TEXT NOT NULL,
  department TEXT,
  role_title TEXT,
  mailbox_type TEXT NOT NULL DEFAULT 'person' CHECK (mailbox_type IN ('person','role','shared')),
  provider TEXT,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','active','suspended')),
  admin_user_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
  notes_enc TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mailboxes_bidx ON official_mailboxes(email_bidx);
CREATE INDEX IF NOT EXISTS idx_mailboxes_status ON official_mailboxes(status);
CREATE INDEX IF NOT EXISTS idx_mailboxes_dept ON official_mailboxes(department);

CREATE TABLE IF NOT EXISTS email_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_email_enc TEXT NOT NULL,
  to_email_bidx TEXT,
  mailbox_id INTEGER REFERENCES official_mailboxes(id) ON DELETE SET NULL,
  template_key TEXT,
  subject_enc TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','skipped')),
  error TEXT,
  provider_message_id TEXT,
  meta_json TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs(status);
`;

/* ───────────────────────────── المخطط الإعدادات والمحتوى (الإصدار 4) ───────────────────────────── */

const V4_TABLES = `
CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value_enc TEXT,
  setting_type TEXT NOT NULL DEFAULT 'text' CHECK (setting_type IN ('text','number','boolean','url','json')),
  description TEXT,
  is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_site_settings_key ON site_settings(setting_key);

CREATE TABLE IF NOT EXISTS site_content (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_key TEXT NOT NULL UNIQUE,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar','en')),
  title_enc TEXT,
  body_enc TEXT,
  image_url TEXT,
  link_url TEXT,
  is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_site_content_key_locale ON site_content(content_key, locale);
CREATE INDEX IF NOT EXISTS idx_site_content_visible ON site_content(is_visible);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_enc TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'metal' CHECK (category IN ('metal','advertising','wood','other')),
  description_enc TEXT,
  client_name_enc TEXT,
  location_enc TEXT,
  completed_at TEXT,
  image_url TEXT,
  gallery_json TEXT,
  testimonial_enc TEXT,
  testimonial_client_enc TEXT,
  is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_category ON projects(category);
CREATE INDEX IF NOT EXISTS idx_projects_visible ON projects(is_visible);
CREATE INDEX IF NOT EXISTS idx_projects_sort ON projects(sort_order);
`;

/* ───────────────────────────── الترحيل ───────────────────────────── */

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return rows.some((r) => r.name === column);
}

function addColumn(db: DatabaseSync, table: string, column: string, ddl: string): void {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
}

function encryptColumnIfNeeded(db: DatabaseSync, table: string, column: string, aad: string): void {
  const rows = db.prepare(`SELECT id, ${column} AS value FROM ${table} WHERE ${column} IS NOT NULL AND ${column} != ''`).all() as {
    id: number;
    value: string;
  }[];
  const update = db.prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`);
  for (const row of rows) {
    if (!isEncryptedField(row.value)) update.run(encField(row.value, aad), row.id);
  }
}

function legacyFileToEncrypted(uuid: string, uploadsDir: string, ring: Keyring): { storageKey: string; mime: string; size: number; sha256: string; keyId: string } | null {
  const candidates = ["jpg", "jpeg", "png", "webp", "pdf"];
  for (const ext of candidates) {
    const legacyPath = path.join(uploadsDir, `${uuid}.${ext}`);
    if (!fs.existsSync(legacyPath)) continue;
    const plain = fs.readFileSync(legacyPath);
    const enc = encryptBuffer(plain, `attachment:${uuid}`, ring);
    const storageKey = `${uuid}.enc`;
    fs.writeFileSync(path.join(uploadsDir, storageKey), enc, { mode: 0o600 });
    // إزالة النسخة الصريحة القديمة بعد نجاح كتابة المشفرة
    fs.unlinkSync(legacyPath);
    return { storageKey, mime: MIME_BY_EXT[ext] ?? "application/octet-stream", size: plain.length, sha256: sha256Hex(plain), keyId: ring.activeId };
  }
  return null;
}

function migrateV2(db: DatabaseSync): void {
  const uploadsDir = getUploadDir();
  const ring = getDataKeyringForMigration();

  db.exec("BEGIN IMMEDIATE");
  try {
    // أعمدة admin_users
    addColumn(db, "admin_users", "role", "TEXT NOT NULL DEFAULT 'super_admin'");
    addColumn(db, "admin_users", "is_active", "INTEGER NOT NULL DEFAULT 1");
    addColumn(db, "admin_users", "failed_attempts", "INTEGER NOT NULL DEFAULT 0");
    addColumn(db, "admin_users", "locked_until", "TEXT");
    addColumn(db, "admin_users", "last_login_at", "TEXT");
    addColumn(db, "admin_users", "password_changed_at", "TEXT");
    addColumn(db, "admin_users", "must_change_password", "INTEGER NOT NULL DEFAULT 0");
    addColumn(db, "admin_users", "mfa_enabled", "INTEGER NOT NULL DEFAULT 0");
    addColumn(db, "admin_users", "mfa_secret_enc", "TEXT");
    addColumn(db, "admin_users", "mfa_recovery_hashes", "TEXT");
    addColumn(db, "admin_users", "mfa_last_used_step", "INTEGER");
    addColumn(db, "admin_users", "email_bidx", "TEXT");
    // أعمدة quote_requests
    addColumn(db, "quote_requests", "privacy_notice_version", "TEXT");
    addColumn(db, "quote_requests", "marketing_consent", "INTEGER NOT NULL DEFAULT 0");
    addColumn(db, "quote_requests", "consent_at", "TEXT");
    addColumn(db, "quote_requests", "anonymized_at", "TEXT");
    // أعمدة contact_messages
    addColumn(db, "contact_messages", "privacy_notice_version", "TEXT");
    addColumn(db, "contact_messages", "marketing_consent", "INTEGER NOT NULL DEFAULT 0");
    addColumn(db, "contact_messages", "consent_at", "TEXT");
    addColumn(db, "contact_messages", "anonymized_at", "TEXT");

    db.exec("DROP INDEX IF EXISTS idx_admin_email_bidx");
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_email_bidx ON admin_users(email_bidx)");
    db.exec(V2_TABLES);

    // نقل بيانات المدير القديمة: بريد مشفر + فهرس أعمى
    const admins = db.prepare("SELECT id, email, email_bidx FROM admin_users").all() as { id: number; email: string; email_bidx: string | null }[];
    const updAdmin = db.prepare("UPDATE admin_users SET email = ?, email_bidx = ?, password_changed_at = COALESCE(password_changed_at, ?) WHERE id = ?");
    const nowIso = new Date().toISOString();
    for (const admin of admins) {
      if (!isEncryptedField(admin.email)) {
        updAdmin.run(encField(admin.email, "admin_users.email"), admin.email_bidx || blindIndex(admin.email), nowIso, admin.id);
      } else if (!admin.email_bidx) {
        const plain = decField(admin.email, "admin_users.email") ?? "";
        updAdmin.run(admin.email, blindIndex(plain), nowIso, admin.id);
      }
    }

    // تشفير حقول PII للطلبات
    for (const col of ["name", "company", "phone", "email", "description", "admin_notes", "attachment_name"]) {
      encryptColumnIfNeeded(db, "quote_requests", col, `quote_requests.${col}`);
    }
    // تشفير حقول PII للرسائل
    for (const col of ["name", "phone", "email", "subject", "message"]) {
      encryptColumnIfNeeded(db, "contact_messages", col, `contact_messages.${col}`);
    }

    // ترحيل المرفقات القديمة: نقل الملفات من نص صريح إلى مشفر + جدول البيانات الوصفية
    const legacyQuotes = db
      .prepare("SELECT id, attachment, attachment_name, created_at FROM quote_requests WHERE attachment IS NOT NULL AND attachment != ''")
      .all() as { id: number; attachment: string; attachment_name: string | null; created_at: string }[];
    const existingAtt = db.prepare("SELECT id FROM attachments WHERE quote_id = ?").get();
    const insertAtt = db.prepare(
      `INSERT OR IGNORE INTO attachments (uuid, quote_id, storage_key, original_name_enc, mime, size, sha256, key_id, scan_result, scan_notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'legacy-migrated', NULL, ?)`,
    );
    const updQuoteAtt = db.prepare("UPDATE quote_requests SET attachment = ? WHERE id = ?");
    for (const q of legacyQuotes) {
      const existing = db.prepare("SELECT id FROM attachments WHERE quote_id = ?").get(q.id);
      if (existing) continue;
      const uuid = legacyAttachmentUuid(q.attachment);
      if (!uuid) continue;
      const migrated = legacyFileToEncrypted(uuid, uploadsDir, ring);
      if (!migrated) continue;
      const plainName = q.attachment_name && isEncryptedField(q.attachment_name) ? decField(q.attachment_name, "quote_requests.attachment_name") : q.attachment_name;
      insertAtt.run(
        uuid,
        q.id,
        migrated.storageKey,
        plainName ? encField(plainName, "quote_requests.attachment_name") : null,
        migrated.mime,
        migrated.size,
        migrated.sha256,
        migrated.keyId,
        q.created_at,
      );
      updQuoteAtt.run(uuid, q.id);
    }

    db.exec("PRAGMA user_version = 2");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function migrateV3(db: DatabaseSync): void {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(V3_TABLES);

    // بذرة دليل البريد الرسمي (عناوين قياسية) — بدون إنشاء صناديق حقيقية لدى المزود
    const defaults: Array<[string, string, string, string, string, string]> = [
      ["المدير العام / الإدارة", "admin@al-emara.sa", "الإدارة العليا", "المدير العام", "person", "planned"],
      ["المبيعات", "sales@al-emara.sa", "المبيعات", "بريد قسم المبيعات", "role", "planned"],
      ["الموارد البشرية", "hr@al-emara.sa", "الموارد البشرية", "بريد قسم الموارد البشرية", "role", "planned"],
      ["الحسابات", "accounting@al-emara.sa", "المالية", "بريد قسم الحسابات", "role", "planned"],
      ["الدعم والاستقبال", "info@al-emara.sa", "عام", "البريد العام", "role", "planned"],
    ];
    const now = new Date().toISOString();
    const ins = db.prepare(
      `INSERT OR IGNORE INTO official_mailboxes (person_name, email_enc, email_bidx, department, role_title, mailbox_type, provider, status, admin_user_id, notes_enc, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?, ?)`,
    );
    for (const [person, email, dept, title, type, status] of defaults) {
      const bidx = blindIndex(email);
      const exists = db.prepare("SELECT id FROM official_mailboxes WHERE email_bidx = ?").get(bidx);
      if (exists) continue;
      ins.run(
        person,
        encField(email, "official_mailboxes.email"),
        bidx,
        dept,
        title,
        type,
        "Google Workspace / Microsoft 365 (مقترح)",
        status,
        encField("سجل افتراضي — أكّد الإنشاء الفعلي عند مزود البريد ثم غيّر الحالة إلى نشط.", "official_mailboxes.notes"),
        now,
        now,
      );
    }

    db.exec("PRAGMA user_version = 3");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function migrateV4(db: DatabaseSync): void {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(V4_TABLES);

    const now = new Date().toISOString();

    // بذرة إعدادات الموقع الأساسية
    const settings: Array<[string, string, string, string]> = [
      ["site_name", "مؤسسة العمارة المختصة", "text", "اسم الموقع المعروض"],
      ["site_name_en", "Al Emara Al Mokhtasa", "text", "Site name in English"],
      ["site_email", "info@al-emara.sa", "text", "البريد الإلكتروني للتواصل"],
      ["site_phone_metal", "+966591832881", "text", "رقم الجوال الرئيسي للتشطيبات"],
      ["site_phone_advertising", "+966507033559", "text", "رقم الجوال الرئيسي للدعاية والإعلان"],
      ["site_maps_url", "https://www.google.com/maps?cid=15297247648125823451", "url", "رابط خريطة جوجل"],
      ["site_whatsapp_text", "السلام عليكم، أود الاستفسار عن خدمات التشطيبات المعمارية للمعادن والدعاية والإعلان.", "text", "الرسالة الافتراضية للواتساب"],
      ["hero_subtitle_ar", "تشطيبات معدنية بخبرة decades في الدمام — طلاء بودرة، ألوان خشبية، دعاية وإعلان.", "text", "نصparagraph البطل بالعربية"],
      ["hero_subtitle_en", "Metal coating with decades of experience in Dammam — powder coating, wood-grain finishes, advertising & signage.", "text", "Hero subtitle in English"],
    ];
    const insSetting = db.prepare(
      `INSERT OR IGNORE INTO site_settings (setting_key, setting_value_enc, setting_type, description, is_public, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
    );
    for (const [key, value, type, desc] of settings) {
      insSetting.run(key, encField(value, `site_settings.${key}`), type, desc, now, now);
    }

    // بذرة محتوى الصفحة الرئيسية الأساسية
    const contents: Array<[string, string, string, string | null, string | null, string | null, number]> = [
      ["hero_title", "ar", "المؤسسة الرائدة في التشطيبات المعمارية", null, null, null, 1],
      ["hero_title", "en", "Leading Architectural Finishing Company", null, null, null, 1],
      ["about_title", "ar", "عن المؤسسة", null, null, null, 2],
      ["about_title", "en", "About Us", null, null, null, 2],
    ];
    const insContent = db.prepare(
      `INSERT OR IGNORE INTO site_content (content_key, locale, title_enc, body_enc, image_url, link_url, is_visible, sort_order, updated_at)
       VALUES (?, ?, ?, ?, NULL, NULL, 1, ?, ?)`,
    );
    for (const [key, locale, title, body, image, link, sort] of contents) {
      insContent.run(key, locale, encField(title, `site_content.${key}.${locale}`), body ? encField(body, `site_content.${key}.${locale}`) : null, sort, now);
    }

    db.exec("PRAGMA user_version = 4");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// نستورد getDataKeyring هنا لتجنب الاستخدام قبل تعريف الدوال المساعدة
import { getDataKeyring as getDataKeyringForMigration } from "./crypto";

/* ───────────────────────────── البذر ───────────────────────────── */

function seedAdmin(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) AS count FROM admin_users").get() as { count: number };
  if (row.count > 0) return;

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "مدير النظام";
  if (!email || !password) return;

  db.prepare(
    `INSERT INTO admin_users (email, email_bidx, name, password_hash, role, password_changed_at)
     VALUES (?, ?, ?, ?, 'super_admin', ?)`,
  ).run(encField(email, "admin_users.email"), blindIndex(email), name, hashPassword(password), new Date().toISOString());
}

function seedReferenceData(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;

  if (count("privacy_notices") === 0) {
    const ins = db.prepare(
      "INSERT INTO privacy_notices (locale, version, title, body, effective_date, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)",
    );
    for (const n of PRIVACY_NOTICES_SEED) ins.run(n.locale, n.version, n.title, n.body, n.effective_date, now, now);
  }

  if (count("data_inventory") === 0) {
    const ins = db.prepare(
      `INSERT INTO data_inventory (name, category, classification, legal_nature, purpose, source, data_subject, department, storage_location, recipients, retention, cross_border, cross_border_details, legal_basis, security_measures, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const r of DATA_INVENTORY_SEED) {
      ins.run(
        r.name, r.category, r.classification, r.legal_nature, r.purpose, r.source, r.data_subject, r.department, r.storage_location,
        r.recipients, r.retention, r.cross_border, r.cross_border_details, r.legal_basis, r.security_measures, r.notes, now,
      );
    }
  }

  if (count("ropa_records") === 0) {
    const ins = db.prepare(
      `INSERT INTO ropa_records (activity, purpose, data_subjects, data_categories, recipients, retention, cross_border, cross_border_details, legal_basis, security_measures, dpia_required, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const r of ROPA_SEED) {
      ins.run(r.activity, r.purpose, r.data_subjects, r.data_categories, r.recipients, r.retention, r.cross_border, r.cross_border_details, r.legal_basis, r.security_measures, r.dpia_required, now);
    }
  }

  if (count("dpia_records") === 0) {
    const ins = db.prepare(
      `INSERT INTO dpia_records (title, processing_type, purpose, data_used, data_sources, subject_categories, recipients, geographic_scope, risks, impact, mitigations, residual_risk, status, reviewed_by, review_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const r of DPIA_SEED) {
      ins.run(r.title, r.processing_type, r.purpose, r.data_used, r.data_sources, r.subject_categories, r.recipients, r.geographic_scope, r.risks, r.impact, r.mitigations, r.residual_risk, r.status, r.reviewed_by, r.review_date, now, now);
    }
  }

  if (count("transfer_records") === 0) {
    const ins = db.prepare(
      `INSERT INTO transfer_records (provider, company, service_type, data_center_country, data_types, purpose, recipient, legal_basis, safeguards, risk_assessment, status, review_date, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const r of TRANSFER_SEED) {
      ins.run(r.provider, r.company, r.service_type, r.data_center_country, r.data_types, r.purpose, r.recipient, r.legal_basis, r.safeguards, r.risk_assessment, r.status, r.review_date, r.notes, now);
    }
  }

  if (count("retention_rules") === 0) {
    const ins = db.prepare("INSERT INTO retention_rules (category, description, retention_months, action, basis, auto_apply, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const r of RETENTION_SEED) {
      ins.run(r.category, r.description, r.retention_months, r.action, r.basis, r.auto_apply, now);
    }
  }
}

function createDb(): DatabaseSync {
  // Fail Closed في الإنتاج عند غياب مفاتيح التشفير/السرية
  if (process.env.NODE_ENV === "production") {
    const errors = getProductionSecretErrors();
    if (errors.length > 0) {
      throw new Error(`Security configuration error: ${errors.join("; ")}`);
    }
  }

  fs.mkdirSync(getUploadDir(), { recursive: true });
  fs.mkdirSync(getBackupDir(), { recursive: true });
  // تقييد الصلاحيات قدر الإمكان (يعمل على أنظمة POSIX؛ يُتجاهل على ويندوز)
  try {
    fs.chmodSync(getDataDir(), 0o700);
    fs.chmodSync(getUploadDir(), 0o700);
    fs.chmodSync(getBackupDir(), 0o700);
  } catch {
    /* ignore */
  }

  // تحميل كسول لـ node:sqlite حتى لا يفشل استيراد الوحدة على بيئات لا تدعمه
  // (مثل Node 20 أو بعض بيئات Serverless) — الفشل يظهر فقط عند محاولة استخدام قاعدة البيانات.
  const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  const sqliteMod = typeof getBuiltin === "function" ? (getBuiltin.call(process, "node:sqlite") as typeof import("node:sqlite") | undefined) : undefined;
  if (!sqliteMod?.DatabaseSync) {
    throw new Error("SQLITE_RUNTIME_UNAVAILABLE: node:sqlite requires Node.js 22.5+ (or 22.13+ without flag)");
  }
  const db = new sqliteMod.DatabaseSync(path.join(getDataDir(), "app.db"));
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA secure_delete = ON;");
  db.exec(BASE_SCHEMA);

  // ضمان وجود الأعمدة المطلوبة حتى لو فشل الترحيل V2 (مثلاً عند فقدان مفتاح التشفير)
  addColumn(db, "quote_requests", "privacy_notice_version", "TEXT");
  addColumn(db, "quote_requests", "marketing_consent", "INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "quote_requests", "consent_at", "TEXT");
  addColumn(db, "quote_requests", "anonymized_at", "TEXT");
  addColumn(db, "contact_messages", "privacy_notice_version", "TEXT");
  addColumn(db, "contact_messages", "marketing_consent", "INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "contact_messages", "consent_at", "TEXT");
  addColumn(db, "contact_messages", "anonymized_at", "TEXT");

  const version = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (version < 2) migrateV2(db);
  const versionAfter2 = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (versionAfter2 < 3) migrateV3(db);
  const versionAfter3 = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (versionAfter3 < 4) migrateV4(db);

  seedAdmin(db);
  seedReferenceData(db);
  return db;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__amDb) globalForDb.__amDb = createDb();
  return globalForDb.__amDb;
}

/** إغلاق الاتحاد (للاختبارات/السكربتات) */
export function closeDb(): void {
  if (globalForDb.__amDb) {
    try {
      globalForDb.__amDb.close();
    } catch {
      /* ignore */
    }
    globalForDb.__amDb = undefined;
  }
}

/* ───────────────────────────── عروض الأسعار ───────────────────────────── */

const QUOTE_TEXT_FIELDS = ["name", "company", "phone", "email", "description", "attachment_name"] as const;

function decryptQuote(row: QuoteRow): QuoteRow {
  return {
    ...row,
    name: decField(row.name, "quote_requests.name") ?? "",
    company: decField(row.company, "quote_requests.company"),
    phone: decField(row.phone, "quote_requests.phone") ?? "",
    email: decField(row.email, "quote_requests.email"),
    description: decField(row.description, "quote_requests.description") ?? "",
    attachment_name: decField(row.attachment_name, "quote_requests.attachment_name"),
    admin_notes: decField(row.admin_notes, "quote_requests.admin_notes"),
  };
}

function decryptMessage(row: MessageRow): MessageRow {
  return {
    ...row,
    name: decField(row.name, "contact_messages.name") ?? "",
    phone: decField(row.phone, "contact_messages.phone") ?? "",
    email: decField(row.email, "contact_messages.email"),
    subject: decField(row.subject, "contact_messages.subject"),
    message: decField(row.message, "contact_messages.message") ?? "",
  };
}

export function createQuote(input: QuoteInput): { id: number; ref: string } {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db
      .prepare(
        `INSERT INTO quote_requests
          (sector, service, description, finish, usage, dimensions, quantity, city, timeline, budget,
           name, company, phone, email, preferred_contact, attachment, attachment_name, privacy_notice_version, marketing_consent, consent_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.sector,
        input.service,
        encField(input.description, "quote_requests.description"),
        input.finish || null,
        input.usage || null,
        input.dimensions || null,
        input.quantity || null,
        input.city || null,
        input.timeline || null,
        input.budget || null,
        encField(input.name, "quote_requests.name"),
        input.company ? encField(input.company, "quote_requests.company") : null,
        encField(input.phone, "quote_requests.phone"),
        input.email ? encField(input.email, "quote_requests.email") : null,
        input.preferred_contact || "phone",
        input.attachment?.uuid || null,
        input.attachment?.originalName ? encField(input.attachment.originalName, "quote_requests.attachment_name") : null,
        input.privacy_notice_version || null,
        input.marketing_consent ? 1 : 0,
        input.privacy_notice_version ? now : null,
        now,
        now,
      );
    const id = Number(result.lastInsertRowid);
    const year = new Date().getFullYear();
    const ref = `AM-${year}-${String(id).padStart(4, "0")}`;
    db.prepare("UPDATE quote_requests SET ref = ? WHERE id = ?").run(ref, id);
    if (input.attachment) {
      db.prepare(
        `INSERT INTO attachments (uuid, quote_id, storage_key, original_name_enc, mime, size, sha256, key_id, scan_result, scan_notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        input.attachment.uuid,
        id,
        input.attachment.storageKey,
        encField(input.attachment.originalName, "quote_requests.attachment_name"),
        input.attachment.mime,
        input.attachment.size,
        input.attachment.sha256,
        input.attachment.keyId,
        input.attachment.scanResult,
        input.attachment.scanNotes || null,
        now,
      );
    }
    db.exec("COMMIT");
    return { id, ref };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listQuotes(filters: { status?: QuoteStatus; sector?: QuoteSector } = {}): QuoteRow[] {
  const db = getDb();
  const where: string[] = ["q.anonymized_at IS NULL"];
  const params: string[] = [];
  if (filters.status) {
    where.push("q.status = ?");
    params.push(filters.status);
  }
  if (filters.sector) {
    where.push("q.sector = ?");
    params.push(filters.sector);
  }
  const sql = `SELECT q.*, a.mime AS attachment_mime, a.size AS attachment_size
    FROM quote_requests q
    LEFT JOIN attachments a ON a.quote_id = q.id AND a.deleted_at IS NULL
    ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY q.id DESC LIMIT 300`;
  const rows = db.prepare(sql).all(...params) as unknown as QuoteRow[];
  return rows.map(decryptQuote);
}

export function getQuote(id: number): QuoteRow | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT q.*, a.mime AS attachment_mime, a.size AS attachment_size
       FROM quote_requests q
       LEFT JOIN attachments a ON a.quote_id = q.id AND a.deleted_at IS NULL
       WHERE q.id = ?`,
    )
    .get(id) as unknown as QuoteRow | undefined;
  return row ? decryptQuote(row) : null;
}

export function updateQuoteStatus(id: number, status: QuoteStatus, notes: string): boolean {
  const db = getDb();
  const result = db
    .prepare("UPDATE quote_requests SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?")
    .run(status, notes ? encField(notes, "quote_requests.admin_notes") : null, new Date().toISOString(), id);
  return Number(result.changes) > 0;
}

export function getAttachmentByQuoteId(quoteId: number): AttachmentMetaRow | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM attachments WHERE quote_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1").get(quoteId) as
    | unknown as AttachmentMetaRow
    | undefined;
  return row ?? null;
}

export function markAttachmentDeleted(id: number): void {
  const db = getDb();
  db.prepare("UPDATE attachments SET deleted_at = ? WHERE id = ?").run(new Date().toISOString(), id);
}

export interface QuoteStats {
  total: number;
  newCount: number;
  review: number;
  quoted: number;
  closed: number;
  metal: number;
  advertising: number;
  messages: number;
  unreadMessages: number;
}

export function getStats(): QuoteStats {
  const db = getDb();
  const q = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS newCount,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'quoted' THEN 1 ELSE 0 END) AS quoted,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed,
        SUM(CASE WHEN sector = 'metal' THEN 1 ELSE 0 END) AS metal,
        SUM(CASE WHEN sector = 'advertising' THEN 1 ELSE 0 END) AS advertising
       FROM quote_requests WHERE anonymized_at IS NULL`,
    )
    .get() as Record<string, number | null>;
  const m = db
    .prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS unread FROM contact_messages WHERE anonymized_at IS NULL`,
    )
    .get() as Record<string, number | null>;
  return {
    total: Number(q.total ?? 0),
    newCount: Number(q.newCount ?? 0),
    review: Number(q.review ?? 0),
    quoted: Number(q.quoted ?? 0),
    closed: Number(q.closed ?? 0),
    metal: Number(q.metal ?? 0),
    advertising: Number(q.advertising ?? 0),
    messages: Number(m.total ?? 0),
    unreadMessages: Number(m.unread ?? 0),
  };
}

/* ───────────────────────────── رسائل التواصل ───────────────────────────── */

export function createMessage(input: MessageInput): number {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO contact_messages (name, phone, email, subject, message, privacy_notice_version, marketing_consent, consent_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      encField(input.name, "contact_messages.name"),
      encField(input.phone, "contact_messages.phone"),
      input.email ? encField(input.email, "contact_messages.email") : null,
      input.subject ? encField(input.subject, "contact_messages.subject") : null,
      encField(input.message, "contact_messages.message"),
      input.privacy_notice_version || null,
      input.marketing_consent ? 1 : 0,
      input.privacy_notice_version ? new Date().toISOString() : null,
      new Date().toISOString(),
    );
  return Number(result.lastInsertRowid);
}

export function listMessages(): MessageRow[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM contact_messages WHERE anonymized_at IS NULL ORDER BY id DESC LIMIT 300").all() as unknown as MessageRow[];
  return rows.map(decryptMessage);
}

export function setMessageStatus(id: number, status: MessageStatus): boolean {
  const db = getDb();
  const result = db.prepare("UPDATE contact_messages SET status = ? WHERE id = ?").run(status, id);
  return Number(result.changes) > 0;
}

/* ───────────────────────────── مستخدمو لوحة التحكم ───────────────────────────── */

function decryptAdminUser(row: AdminUserRecord): AdminUserRecord {
  return {
    ...row,
    email: decField(row.email, "admin_users.email") ?? "",
    role: (row.role || "super_admin") as Role,
  };
}

export function getAdminAuthByEmail(email: string): AdminUserRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM admin_users WHERE email_bidx = ?").get(blindIndex(email)) as unknown as AdminUserRecord | undefined;
  return row ? decryptAdminUser(row) : null;
}

export function getAdminAuthById(id: number): AdminUserRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM admin_users WHERE id = ?").get(id) as unknown as AdminUserRecord | undefined;
  return row ? decryptAdminUser(row) : null;
}

export function listAdminUsers(): SafeAdminUser[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM admin_users ORDER BY id ASC").all() as unknown as AdminUserRecord[];
  return rows.map((raw) => {
    const row = decryptAdminUser(raw);
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      is_active: row.is_active,
      last_login_at: row.last_login_at,
      password_changed_at: row.password_changed_at,
      mfa_enabled: row.mfa_enabled,
      locked_until: row.locked_until,
      created_at: row.created_at,
    };
  });
}

export function createAdminUser(input: { email: string; name: string; role: Role; passwordHash: string; isActive?: boolean; mustChangePassword?: boolean }): number {
  const db = getDb();
  const now = new Date().toISOString();
  const email = input.email.trim().toLowerCase();
  const result = db
    .prepare(
      `INSERT INTO admin_users (email, email_bidx, name, password_hash, role, is_active, password_changed_at, must_change_password, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      encField(email, "admin_users.email"),
      blindIndex(email),
      input.name.trim(),
      input.passwordHash,
      input.role,
      input.isActive === false ? 0 : 1,
      now,
      input.mustChangePassword ? 1 : 0,
      now,
    );
  return Number(result.lastInsertRowid);
}

export function countActiveSuperAdmins(excludeId?: number): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS c FROM admin_users WHERE role = 'super_admin' AND is_active = 1 AND id != ?")
    .get(excludeId ?? -1) as { c: number };
  return Number(row.c ?? 0);
}

export function setUserRole(id: number, role: Role): void {
  getDb().prepare("UPDATE admin_users SET role = ? WHERE id = ?").run(role, id);
}

export function setUserActive(id: number, active: boolean): void {
  getDb().prepare("UPDATE admin_users SET is_active = ? WHERE id = ?").run(active ? 1 : 0, id);
}

export function setUserPasswordById(id: number, passwordHash: string, mustChange = false): void {
  getDb()
    .prepare(
      "UPDATE admin_users SET password_hash = ?, password_changed_at = ?, must_change_password = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?",
    )
    .run(passwordHash, new Date().toISOString(), mustChange ? 1 : 0, id);
}

export function setMustChangePassword(id: number, flag: boolean): void {
  getDb().prepare("UPDATE admin_users SET must_change_password = ? WHERE id = ?").run(flag ? 1 : 0, id);
}

export function upgradePasswordHash(id: number, passwordHash: string): void {
  getDb().prepare("UPDATE admin_users SET password_hash = ? WHERE id = ?").run(passwordHash, id);
}

export function recordLoginSuccess(id: number, upgradedHash?: string): void {
  const db = getDb();
  const now = new Date().toISOString();
  if (upgradedHash) {
    db.prepare("UPDATE admin_users SET password_hash = ?, failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?").run(upgradedHash, now, id);
  } else {
    db.prepare("UPDATE admin_users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?").run(now, id);
  }
}

export function registerLoginFailure(id: number, maxAttempts = 5, lockMinutes = 15): { locked: boolean; attempts: number; lockedUntil: string | null } {
  const db = getDb();
  const row = db.prepare("SELECT failed_attempts, locked_until FROM admin_users WHERE id = ?").get(id) as
    | { failed_attempts: number; locked_until: string | null }
    | undefined;
  if (!row) return { locked: false, attempts: 0, lockedUntil: null };
  let attempts = Number(row.failed_attempts ?? 0);
  if (row.locked_until && Date.parse(row.locked_until) <= Date.now()) attempts = 0;
  attempts += 1;
  let lockedUntil: string | null = null;
  if (attempts >= maxAttempts) {
    lockedUntil = new Date(Date.now() + lockMinutes * 60_000).toISOString();
    attempts = 0;
  }
  db.prepare("UPDATE admin_users SET failed_attempts = ?, locked_until = ? WHERE id = ?").run(attempts, lockedUntil, id);
  return { locked: Boolean(lockedUntil), attempts, lockedUntil };
}

export function setMfaSecretEnc(id: number, secretEnc: string | null): void {
  getDb().prepare("UPDATE admin_users SET mfa_secret_enc = ?, mfa_enabled = 0, mfa_recovery_hashes = NULL WHERE id = ?").run(secretEnc, id);
}

export function enableMfa(id: number, recoveryHashesJson: string): void {
  getDb().prepare("UPDATE admin_users SET mfa_enabled = 1, mfa_recovery_hashes = ? WHERE id = ?").run(recoveryHashesJson, id);
}

export function disableMfa(id: number): void {
  getDb().prepare("UPDATE admin_users SET mfa_enabled = 0, mfa_secret_enc = NULL, mfa_recovery_hashes = NULL, mfa_last_used_step = NULL WHERE id = ?").run(id);
}

export function setMfaRecoveryHashes(id: number, recoveryHashesJson: string): void {
  getDb().prepare("UPDATE admin_users SET mfa_recovery_hashes = ? WHERE id = ?").run(recoveryHashesJson, id);
}

export function setMfaLastUsedStep(id: number, step: number): void {
  getDb().prepare("UPDATE admin_users SET mfa_last_used_step = ? WHERE id = ?").run(step, id);
}

/* ───────────────────────────── الجلسات ───────────────────────────── */

export interface AuthSessionRow {
  id: number;
  token_hash: string;
  user_id: number;
  created_at: string;
  last_seen_at: string;
  idle_expires_at: string;
  expires_at: string;
  ip: string | null;
  user_agent: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
}

export function createAuthSessionRow(input: {
  tokenHash: string;
  userId: number;
  now: string;
  idleExpiresAt: string;
  expiresAt: string;
  ip: string | null;
  userAgent: string | null;
}): number {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO auth_sessions (token_hash, user_id, created_at, last_seen_at, idle_expires_at, expires_at, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(input.tokenHash, input.userId, input.now, input.now, input.idleExpiresAt, input.expiresAt, input.ip, input.userAgent);
  return Number(result.lastInsertRowid);
}

export function getAuthSessionByTokenHash(tokenHash: string): AuthSessionRow | null {
  const row = getDb().prepare("SELECT * FROM auth_sessions WHERE token_hash = ?").get(tokenHash) as unknown as AuthSessionRow | undefined;
  return row ?? null;
}

export function touchAuthSession(id: number, now: string, idleExpiresAt: string): void {
  getDb().prepare("UPDATE auth_sessions SET last_seen_at = ?, idle_expires_at = ? WHERE id = ?").run(now, idleExpiresAt, id);
}

export function revokeAuthSessionByTokenHash(tokenHash: string, reason: string): boolean {
  const result = getDb()
    .prepare("UPDATE auth_sessions SET revoked_at = ?, revoked_reason = ? WHERE token_hash = ? AND revoked_at IS NULL")
    .run(new Date().toISOString(), reason, tokenHash);
  return Number(result.changes) > 0;
}

export function revokeAuthSessionById(id: number, reason: string): boolean {
  const result = getDb()
    .prepare("UPDATE auth_sessions SET revoked_at = ?, revoked_reason = ? WHERE id = ? AND revoked_at IS NULL")
    .run(new Date().toISOString(), reason, id);
  return Number(result.changes) > 0;
}

export function revokeOtherUserSessions(userId: number, keepTokenHash: string | null, reason: string): number {
  const db = getDb();
  const now = new Date().toISOString();
  const result = keepTokenHash
    ? db
        .prepare("UPDATE auth_sessions SET revoked_at = ?, revoked_reason = ? WHERE user_id = ? AND revoked_at IS NULL AND token_hash != ?")
        .run(now, reason, userId, keepTokenHash)
    : db.prepare("UPDATE auth_sessions SET revoked_at = ?, revoked_reason = ? WHERE user_id = ? AND revoked_at IS NULL").run(now, reason, userId);
  return Number(result.changes);
}

export function listActiveSessionsForUser(userId: number): AuthSessionRow[] {
  const now = new Date().toISOString();
  return getDb()
    .prepare("SELECT * FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? AND idle_expires_at > ? ORDER BY last_seen_at DESC")
    .all(userId, now, now) as unknown as AuthSessionRow[];
}

export function listAuthSessionById(id: number): AuthSessionRow | null {
  return (getDb().prepare("SELECT * FROM auth_sessions WHERE id = ?").get(id) as unknown as AuthSessionRow | undefined) ?? null;
}

/* ───────────────────────────── محاولات الدخول وإعادة التعيين ───────────────────────────── */

export function recordLoginAttemptRow(emailBidx: string | null, ip: string | null, success: boolean): void {
  getDb().prepare("INSERT INTO login_attempts (email_bidx, ip, success, ts) VALUES (?, ?, ?, ?)").run(emailBidx, ip, success ? 1 : 0, new Date().toISOString());
}

export function recentLoginAttempts(limit = 20): { id: number; ip: string | null; success: number; ts: string }[] {
  return getDb().prepare("SELECT id, ip, success, ts FROM login_attempts ORDER BY id DESC LIMIT ?").all(limit) as unknown as {
    id: number;
    ip: string | null;
    success: number;
    ts: string;
  }[];
}

export function createPasswordResetRow(userId: number, tokenHash: string, createdBy: number | null, ttlMinutes = 30): void {
  const db = getDb();
  const now = new Date();
  db.prepare("UPDATE password_resets SET revoked_at = ? WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL").run(now.toISOString(), userId);
  db.prepare("INSERT INTO password_resets (user_id, token_hash, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(
    userId,
    tokenHash,
    createdBy,
    now.toISOString(),
    new Date(now.getTime() + ttlMinutes * 60_000).toISOString(),
  );
}

export interface PasswordResetRow {
  id: number;
  user_id: number;
  token_hash: string;
  created_by: number | null;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
}

export function getPasswordResetByHash(tokenHash: string): PasswordResetRow | null {
  const row = getDb().prepare("SELECT * FROM password_resets WHERE token_hash = ?").get(tokenHash) as unknown as PasswordResetRow | undefined;
  return row ?? null;
}

export function consumePasswordReset(id: number): void {
  getDb().prepare("UPDATE password_resets SET used_at = ? WHERE id = ?").run(new Date().toISOString(), id);
}
