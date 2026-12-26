"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, metaFromHeaders } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { fieldInt, fieldStr, safeLocale } from "@/lib/admin-guard";
import { createMailbox, deleteMailbox, updateMailbox, listMailboxes } from "@/lib/db-mail";
import { getAdminAuthById } from "@/lib/db";
import { hasPermission } from "@/lib/rbac";
import { sendSystemMail, buildInviteEmail, buildPasswordResetEmail } from "@/lib/mail";
import { hashPassword } from "@/lib/password";
import { setUserPasswordById, setMustChangePassword } from "@/lib/db";
import { createPasswordResetRow, getAdminAuthByEmail, consumePasswordReset } from "@/lib/db";
import { hashToken, randomToken } from "@/lib/crypto";
import { localePath } from "@/lib/i18n";

function cleanEmail(v: string): string {
  return v.trim().toLowerCase();
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export async function createMailboxAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "mailbox.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }

  const personName = fieldStr(formData, "person_name", 120);
  const email = cleanEmail(fieldStr(formData, "email", 200));
  const department = fieldStr(formData, "department", 120) || null;
  const roleTitle = fieldStr(formData, "role_title", 120) || null;
  const mailboxType = (fieldStr(formData, "mailbox_type", 20) || "person") as "person" | "role" | "shared";
  const provider = fieldStr(formData, "provider", 120) || null;
  const status = (fieldStr(formData, "status", 20) || "planned") as "planned" | "active" | "suspended";
  const adminUserIdRaw = fieldInt(formData, "admin_user_id");
  const notes = fieldStr(formData, "notes", 500) || null;

  if (personName.length < 2) redirect(`/${locale}/admin/mail?err=name`);
  if (!isValidEmail(email)) redirect(`/${locale}/admin/mail?err=email`);
  if (!["person", "role", "shared"].includes(mailboxType)) redirect(`/${locale}/admin/mail?err=type`);
  if (!["planned", "active", "suspended"].includes(status)) redirect(`/${locale}/admin/mail?err=status`);

  let adminUserId: number | null = null;
  if (adminUserIdRaw) {
    const u = getAdminAuthById(adminUserIdRaw);
    if (u) adminUserId = u.id;
  }

  try {
    const created = createMailbox({ personName, email, department, roleTitle, mailboxType, provider, status, adminUserId, notes, createdBy: session.id });
    writeAudit({ actorId: session.id, actorRole: session.role, action: "mailbox.create", entityType: "official_mailbox", entityId: created.id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { mailboxType, status, department } });
    revalidatePath(`/${locale}/admin/mail`);
    redirect(`/${locale}/admin/mail?saved=created`);
  } catch (e) {
    if (e instanceof Error && e.message === "EMAIL_EXISTS") redirect(`/${locale}/admin/mail?err=exists`);
    redirect(`/${locale}/admin/mail?err=server`);
  }
}

export async function updateMailboxAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "mailbox.update", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }

  const id = fieldInt(formData, "id");
  const personName = fieldStr(formData, "person_name", 120);
  const email = cleanEmail(fieldStr(formData, "email", 200));
  const department = fieldStr(formData, "department", 120) || null;
  const roleTitle = fieldStr(formData, "role_title", 120) || null;
  const mailboxType = (fieldStr(formData, "mailbox_type", 20) || "person") as "person" | "role" | "shared";
  const provider = fieldStr(formData, "provider", 120) || null;
  const status = (fieldStr(formData, "status", 20) || "planned") as "planned" | "active" | "suspended";
  const adminUserIdRaw = fieldInt(formData, "admin_user_id");
  const notes = fieldStr(formData, "notes", 500) || null;
  if (!id) redirect(`/${locale}/admin/mail?err=id`);
  if (personName.length < 2 || !isValidEmail(email)) redirect(`/${locale}/admin/mail?err=input`);

  let adminUserId: number | null = null;
  if (adminUserIdRaw) {
    const u = getAdminAuthById(adminUserIdRaw);
    if (u) adminUserId = u.id;
  }

  try {
    updateMailbox(id, { personName, email, department, roleTitle, mailboxType, provider, status, adminUserId, notes });
    writeAudit({ actorId: session.id, actorRole: session.role, action: "mailbox.update", entityType: "official_mailbox", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { status, mailboxType } });
    revalidatePath(`/${locale}/admin/mail`);
    redirect(`/${locale}/admin/mail?saved=updated`);
  } catch (e) {
    if (e instanceof Error && e.message === "EMAIL_EXISTS") redirect(`/${locale}/admin/mail?err=exists`);
    redirect(`/${locale}/admin/mail?err=server`);
  }
}

export async function deleteMailboxAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "mailbox.delete", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }
  const id = fieldInt(formData, "id");
  if (!id) redirect(`/${locale}/admin/mail?err=id`);
  deleteMailbox(id);
  writeAudit({ actorId: session.id, actorRole: session.role, action: "mailbox.delete", entityType: "official_mailbox", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  revalidatePath(`/${locale}/admin/mail`);
  redirect(`/${locale}/admin/mail?saved=deleted`);
}

/* ───────────────────────────── اختبار SMTP ───────────────────────────── */

export async function sendTestEmailAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    redirect(`/${locale}/admin/no-access`);
  }
  const to = fieldStr(formData, "to", 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    redirect(`/${locale}/admin/mail?err=email`);
  }
  const result = await sendSystemMail({
    to,
    subject: "اختبار إعدادات البريد — مؤسسة العمارة المختصة",
    text: "هذه رسالة اختبار لتأكيد أن إعدادات SMTP تعمل بشكل صحيح. إذا وصلك هذه الرسالة، فقد تم تفعيل الإرسال بنجاح.\n\n— مؤسسة العمارة المختصة (الدمام)",
    templateKey: "manual",
    mailboxId: null,
    createdBy: session.id,
    meta: { test: true, to },
  });
  if (result.skipped) {
    redirect(`/${locale}/admin/mail?err=smtp`);
  }
  if (!result.ok) {
    redirect(`/${locale}/admin/mail?err=send`);
  }
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "mail.test",
    entityType: "email_log",
    entityId: result.logId,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { to },
  });
  revalidatePath(`/${locale}/admin/mail`);
  redirect(`/${locale}/admin/mail?saved=test`);
}

/* ───────────────────────────── إرسال دعوة موظف/مدير ───────────────────────────── */

interface InviteResult {
  ok: boolean;
  skipped?: boolean;
  logId?: number;
  error?: string;
}

export async function sendInviteAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    redirect(`/${locale}/admin/no-access`);
  }

  const mailboxId = fieldInt(formData, "mailbox_id");
  const name = fieldStr(formData, "name", 120);
  const email = fieldStr(formData, "email", 200).trim().toLowerCase();
  const tempPassword = fieldStr(formData, "temp_password", 200) || undefined;
  const resetOnly = fieldStr(formData, "reset_only", 10) === "1";

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    redirect(`/${locale}/admin/mail?err=input`);
  }

  const resetPath = resetOnly
    ? `${localePath(locale, "/admin/reset-password")}?email=${encodeURIComponent(email)}`
    : undefined;

  let result: InviteResult = { ok: false, skipped: true, error: "not_sent" };

  if (resetOnly) {
    // إنشاء رابط إعادة تعيين لمرة واحدة
    const user = getAdminAuthByEmail(email);
    if (!user) {
      redirect(`/${locale}/admin/mail?err=noaccount`);
    }
    const token = randomToken(32);
    const tokenHash = hashToken(token);
    createPasswordResetRow(user.id, tokenHash, session.id);
    const fullResetPath = `${localePath(locale, "/admin/reset-password")}?token=${encodeURIComponent(token)}`;
    const emailInput = buildPasswordResetEmail({ name, resetPath: fullResetPath, locale });
    result = await sendSystemMail({
      to: email,
      subject: emailInput.subject,
      text: emailInput.text,
      templateKey: "password_reset",
      mailboxId,
      createdBy: session.id,
      meta: { type: "password_reset", userId: user.id },
    });
  } else {
    const loginPath = localePath(locale, "/admin/login");
    const emailInput = buildInviteEmail({ name, email, tempPassword, resetPath, loginPath, locale });
    result = await sendSystemMail({
      to: email,
      subject: emailInput.subject,
      text: emailInput.text,
      templateKey: "invite_user",
      mailboxId,
      createdBy: session.id,
      meta: { type: "invite", tempPassword: Boolean(tempPassword) },
    });
  }

  const auditResult = result.skipped ? "failure" : result.ok ? "success" : "failure";
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "mail.invite",
    entityType: "email_log",
    entityId: result.logId ?? null,
    result: auditResult,
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { email, template: result.skipped ? "skipped-smtp" : resetOnly ? "password_reset" : "invite" },
  });

  revalidatePath(`/${locale}/admin/mail`);
  if (result.skipped) redirect(`/${locale}/admin/mail?err=smtp`);
  if (!result.ok) redirect(`/${locale}/admin/mail?err=send`);
  redirect(`/${locale}/admin/mail?saved=invite`);
}
