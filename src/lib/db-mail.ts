import { blindIndex, decField, encField } from "./crypto";
import { getDb } from "./db";

export type MailboxType = "person" | "role" | "shared";
export type MailboxStatus = "planned" | "active" | "suspended";
export type EmailLogStatus = "queued" | "sent" | "failed" | "skipped";

export interface MailboxRow {
  id: number;
  person_name: string;
  email_enc: string;
  email_bidx: string;
  department: string | null;
  role_title: string | null;
  mailbox_type: MailboxType;
  provider: string | null;
  status: MailboxStatus;
  admin_user_id: number | null;
  notes_enc: string | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface SafeMailbox {
  id: number;
  personName: string;
  email: string;
  department: string | null;
  roleTitle: string | null;
  mailboxType: MailboxType;
  provider: string | null;
  status: MailboxStatus;
  adminUserId: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailLogRow {
  id: number;
  to_email_enc: string;
  to_email_bidx: string | null;
  mailbox_id: number | null;
  template_key: string | null;
  subject_enc: string | null;
  status: EmailLogStatus;
  error: string | null;
  provider_message_id: string | null;
  meta_json: string | null;
  created_by: number | null;
  created_at: string;
}

export interface SafeEmailLog {
  id: number;
  toEmail: string;
  mailboxId: number | null;
  templateKey: string | null;
  subject: string | null;
  status: EmailLogStatus;
  error: string | null;
  providerMessageId: string | null;
  createdAt: string;
}

function decryptMailbox(row: MailboxRow): SafeMailbox {
  return {
    id: row.id,
    personName: row.person_name,
    email: decField(row.email_enc, "official_mailboxes.email") ?? "",
    department: row.department,
    roleTitle: row.role_title,
    mailboxType: row.mailbox_type,
    provider: row.provider,
    status: row.status,
    adminUserId: row.admin_user_id,
    notes: decField(row.notes_enc, "official_mailboxes.notes"),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function decryptEmailLog(row: EmailLogRow): SafeEmailLog {
  return {
    id: row.id,
    toEmail: decField(row.to_email_enc, "email_logs.to_email") ?? "",
    mailboxId: row.mailbox_id,
    templateKey: row.template_key,
    subject: decField(row.subject_enc, "email_logs.subject"),
    status: row.status,
    error: row.error,
    providerMessageId: row.provider_message_id,
    createdAt: row.created_at,
  };
}

export function listMailboxes(): SafeMailbox[] {
  const rows = getDb()
    .prepare("SELECT * FROM official_mailboxes ORDER BY status ASC, department ASC, person_name ASC, id DESC")
    .all() as unknown as MailboxRow[];
  return rows.map(decryptMailbox);
}

export function getMailbox(id: number): SafeMailbox | null {
  const row = getDb().prepare("SELECT * FROM official_mailboxes WHERE id = ?").get(id) as unknown as MailboxRow | undefined;
  return row ? decryptMailbox(row) : null;
}

export function createMailbox(input: {
  personName: string;
  email: string;
  department?: string | null;
  roleTitle?: string | null;
  mailboxType: MailboxType;
  provider?: string | null;
  status: MailboxStatus;
  adminUserId?: number | null;
  notes?: string | null;
  createdBy?: number | null;
}): { id: number } {
  const db = getDb();
  const now = new Date().toISOString();
  const email = input.email.trim().toLowerCase();
  const bidx = blindIndex(email);
  const exists = db.prepare("SELECT id FROM official_mailboxes WHERE email_bidx = ?").get(bidx) as { id: number } | undefined;
  if (exists) throw new Error("EMAIL_EXISTS");
  const result = db
    .prepare(
      `INSERT INTO official_mailboxes (person_name, email_enc, email_bidx, department, role_title, mailbox_type, provider, status, admin_user_id, notes_enc, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.personName.trim().slice(0, 120),
      encField(email, "official_mailboxes.email"),
      bidx,
      input.department?.trim() || null,
      input.roleTitle?.trim() || null,
      input.mailboxType,
      input.provider?.trim() || null,
      input.status,
      input.adminUserId ?? null,
      input.notes?.trim() ? encField(input.notes.trim().slice(0, 500), "official_mailboxes.notes") : null,
      input.createdBy ?? null,
      now,
      now,
    );
  return { id: Number(result.lastInsertRowid) };
}

export function updateMailbox(id: number, input: {
  personName: string;
  email: string;
  department?: string | null;
  roleTitle?: string | null;
  mailboxType: MailboxType;
  provider?: string | null;
  status: MailboxStatus;
  adminUserId?: number | null;
  notes?: string | null;
}): void {
  const db = getDb();
  const now = new Date().toISOString();
  const email = input.email.trim().toLowerCase();
  const bidx = blindIndex(email);
  const exists = db.prepare("SELECT id FROM official_mailboxes WHERE email_bidx = ? AND id != ?").get(bidx, id) as { id: number } | undefined;
  if (exists) throw new Error("EMAIL_EXISTS");
  db.prepare(
    `UPDATE official_mailboxes
     SET person_name = ?, email_enc = ?, email_bidx = ?, department = ?, role_title = ?, mailbox_type = ?, provider = ?, status = ?, admin_user_id = ?, notes_enc = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    input.personName.trim().slice(0, 120),
    encField(email, "official_mailboxes.email"),
    bidx,
    input.department?.trim() || null,
    input.roleTitle?.trim() || null,
    input.mailboxType,
    input.provider?.trim() || null,
    input.status,
    input.adminUserId ?? null,
    input.notes?.trim() ? encField(input.notes.trim().slice(0, 500), "official_mailboxes.notes") : null,
    now,
    id,
  );
}

export function deleteMailbox(id: number): void {
  getDb().prepare("DELETE FROM official_mailboxes WHERE id = ?").run(id);
}

export function listEmailLogs(limit = 100): SafeEmailLog[] {
  const rows = getDb()
    .prepare("SELECT * FROM email_logs ORDER BY id DESC LIMIT ?")
    .all(Math.max(1, Math.min(500, limit))) as unknown as EmailLogRow[];
  return rows.map(decryptEmailLog);
}

export function createEmailLog(input: {
  toEmail: string;
  mailboxId?: number | null;
  templateKey?: string | null;
  subject?: string | null;
  status: EmailLogStatus;
  error?: string | null;
  providerMessageId?: string | null;
  meta?: Record<string, unknown> | null;
  createdBy?: number | null;
}): number {
  const now = new Date().toISOString();
  const to = input.toEmail.trim().toLowerCase();
  const result = getDb()
    .prepare(
      `INSERT INTO email_logs (to_email_enc, to_email_bidx, mailbox_id, template_key, subject_enc, status, error, provider_message_id, meta_json, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      encField(to, "email_logs.to_email"),
      blindIndex(to),
      input.mailboxId ?? null,
      input.templateKey ?? null,
      input.subject ? encField(input.subject, "email_logs.subject") : null,
      input.status,
      input.error ?? null,
      input.providerMessageId ?? null,
      input.meta ? JSON.stringify(input.meta) : null,
      input.createdBy ?? null,
      now,
    );
  return Number(result.lastInsertRowid);
}

export function updateEmailLogStatus(id: number, patch: { status: EmailLogStatus; error?: string | null; providerMessageId?: string | null }): void {
  getDb()
    .prepare("UPDATE email_logs SET status = ?, error = COALESCE(?, error), provider_message_id = COALESCE(?, provider_message_id) WHERE id = ?")
    .run(patch.status, patch.error ?? null, patch.providerMessageId ?? null, id);
}
