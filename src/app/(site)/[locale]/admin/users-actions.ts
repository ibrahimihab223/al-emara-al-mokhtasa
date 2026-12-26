"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, metaFromHeaders } from "@/lib/auth";
import {
  countActiveSuperAdmins,
  createAdminUser,
  createPasswordResetRow,
  getAdminAuthByEmail,
  getAdminAuthById,
  getDb,
  revokeOtherUserSessions,
  setUserActive,
  setUserRole,
} from "@/lib/db";
import { hashToken, randomToken } from "@/lib/crypto";
import { generateTempPassword, hashPassword, validatePasswordPolicy } from "@/lib/password";
import { hasPermission, isRole } from "@/lib/rbac";
import { raiseAlert, writeAudit } from "@/lib/audit";
import { fieldBool, fieldInt, fieldStr, safeLocale } from "@/lib/admin-guard";
import { buildInviteEmail, buildPasswordResetEmail, getMailFromAddress, isSmtpConfigured, sendSystemMail } from "@/lib/mail";

function absoluteUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface CreateUserState {
  ok?: boolean;
  error?: string;
  createdEmail?: string;
  tempPassword?: string;
  emailStatus?: string;
}

export async function createUserAction(_prev: CreateUserState | undefined, formData: FormData): Promise<CreateUserState> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة. أعد تسجيل الدخول." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "user.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية إدارة المستخدمين." };
  }

  const email = fieldStr(formData, "email", 200).toLowerCase();
  const name = fieldStr(formData, "name", 120);
  const roleRaw = fieldStr(formData, "role", 40);
  const autoPass = fieldBool(formData, "auto_password");
  const rawPassword = String(formData.get("password") ?? "");
  const mustChange = autoPass || fieldBool(formData, "must_change");
  const sendInvite = fieldBool(formData, "send_invite");

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "أدخل بريدًا إلكترونيًا صحيحًا." };
  if (name.length < 2) return { error: "أدخل اسمًا صحيحًا (حرفين على الأقل)." };
  if (!isRole(roleRaw)) return { error: "الدور المختار غير صالح." };
  if (getAdminAuthByEmail(email)) return { error: "يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل." };

  const password = autoPass || !rawPassword ? generateTempPassword() : rawPassword;
  if (!autoPass && rawPassword) {
    const policy = validatePasswordPolicy(password, { email, name });
    if (!policy.ok) return { error: policy.error };
  }

  try {
    const id = createAdminUser({
      email,
      name,
      role: roleRaw,
      passwordHash: hashPassword(password),
      isActive: true,
      mustChangePassword: mustChange,
    });
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "user.create",
      entityType: "admin_user",
      entityId: id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { role: roleRaw, mustChange, inviteSent: sendInvite },
    });

    let emailStatus: string | undefined;
    if (sendInvite) {
      const token = randomToken(32);
      createPasswordResetRow(id, hashToken(token), session.id, 30);
      const resetPath = absoluteUrl(`/${locale}/admin/reset-password?token=${encodeURIComponent(token)}`);
      const loginPath = absoluteUrl(`/${locale}/admin/login`);
      const mail = buildInviteEmail({ name, email, tempPassword: autoPass || !rawPassword ? password : undefined, resetPath, loginPath, locale });
      const result = await sendSystemMail({
        to: email,
        subject: mail.subject,
        text: mail.text,
        templateKey: "invite_user",
        createdBy: session.id,
        meta: { userId: id, role: roleRaw },
      });
      if (result.ok) emailStatus = `تم إرسال دعوة الدخول إلى ${email}.`;
      else if (result.skipped) emailStatus = `تم إنشاء الحساب، لكن لم يُرسل البريد لأن SMTP غير مُعد (المرسل: ${getMailFromAddress()}).`;
      else emailStatus = `تم إنشاء الحساب، لكن فشل إرسال البريد: ${result.error || "خطأ غير معروف"}.`;
      writeAudit({
        actorId: session.id,
        actorRole: session.role,
        action: "user.invite_email",
        entityType: "admin_user",
        entityId: id,
        result: result.ok ? "success" : "failure",
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { skipped: Boolean(result.skipped) },
      });
    }

    revalidatePath(`/${locale}/admin/users`);
    return { ok: true, createdEmail: email, tempPassword: autoPass || !rawPassword ? password : "(كلمة المرور المحددة)", emailStatus };
  } catch {
    return { error: "تعذر إنشاء المستخدم." };
  }
}

export async function updateUserRoleAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "user.role_change", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }

  const id = fieldInt(formData, "id");
  const role = fieldStr(formData, "role", 40);
  if (!id || !isRole(role)) redirect(`/${locale}/admin/users?err=invalid`);

  const target = getAdminAuthById(id);
  if (!target) redirect(`/${locale}/admin/users?err=not_found`);
  if (target.role === "super_admin" && role !== "super_admin" && countActiveSuperAdmins(id) === 0) {
    redirect(`/${locale}/admin/users?err=last_super_admin`);
  }

  setUserRole(id, role);
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "user.role_change",
    entityType: "admin_user",
    entityId: id,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { fromRole: target.role, toRole: role },
  });
  raiseAlert("role_changed", "medium", `تعديل دور مستخدم إداري (مُعرّف ${id}) إلى ${role}`, { targetId: id, actorId: session.id });
  revalidatePath(`/${locale}/admin/users`);
  redirect(`/${locale}/admin/users?saved=role`);
}

export async function toggleUserActiveAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "user.toggle_active", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }

  const id = fieldInt(formData, "id");
  const active = fieldStr(formData, "active", 5) === "1";
  if (!id) redirect(`/${locale}/admin/users?err=invalid`);
  if (id === session.id && !active) redirect(`/${locale}/admin/users?err=self_disable`);

  const target = getAdminAuthById(id);
  if (!target) redirect(`/${locale}/admin/users?err=not_found`);
  if (!active && target.role === "super_admin" && countActiveSuperAdmins(id) === 0) {
    redirect(`/${locale}/admin/users?err=last_super_admin`);
  }

  setUserActive(id, active);
  let revoked = 0;
  if (!active) {
    revoked = revokeOtherUserSessions(id, null, "account_disabled");
  }
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: active ? "user.enable" : "user.disable",
    entityType: "admin_user",
    entityId: id,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { revokedSessions: revoked },
  });
  revalidatePath(`/${locale}/admin/users`);
  redirect(`/${locale}/admin/users?saved=${active ? "enabled" : "disabled"}`);
}

export async function unlockUserAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "user.unlock", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }
  const id = fieldInt(formData, "id");
  if (!id) redirect(`/${locale}/admin/users?err=invalid`);
  getDb().prepare("UPDATE admin_users SET failed_attempts = 0, locked_until = NULL WHERE id = ?").run(id);
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "user.unlock",
    entityType: "admin_user",
    entityId: id,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  revalidatePath(`/${locale}/admin/users`);
  redirect(`/${locale}/admin/users?saved=unlocked`);
}

export interface ResetLinkState {
  ok?: boolean;
  error?: string;
  userId?: number;
  resetPath?: string;
  emailStatus?: string;
}

export async function createResetLinkAction(_prev: ResetLinkState | undefined, formData: FormData): Promise<ResetLinkState> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "users:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "user.reset_link", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية إدارة المستخدمين." };
  }
  const id = fieldInt(formData, "id");
  if (!id) return { error: "مُعرّف المستخدم غير صالح." };
  const target = getAdminAuthById(id);
  if (!target || !target.is_active) return { error: "الحساب غير نشط أو غير موجود." };
  const sendEmail = fieldBool(formData, "send_email");

  const token = randomToken(32);
  createPasswordResetRow(id, hashToken(token), session.id, 30);
  const resetPath = `/${locale}/admin/reset-password?token=${encodeURIComponent(token)}`;
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "user.reset_link",
    entityType: "admin_user",
    entityId: id,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { ttlMinutes: 30, sendEmail },
  });

  let emailStatus: string | undefined;
  if (sendEmail) {
    const mail = buildPasswordResetEmail({ name: target.name, resetPath: absoluteUrl(resetPath), locale });
    const result = await sendSystemMail({
      to: target.email,
      subject: mail.subject,
      text: mail.text,
      templateKey: "password_reset",
      createdBy: session.id,
      meta: { userId: id },
    });
    if (result.ok) emailStatus = `تم إرسال رابط إعادة التعيين إلى بريد المستخدم.`;
    else if (result.skipped) emailStatus = `تم إنشاء الرابط، لكن لم يُرسل البريد لأن SMTP غير مُعد.`;
    else emailStatus = `تم إنشاء الرابط، لكن فشل إرسال البريد.`;
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "user.reset_email",
      entityType: "admin_user",
      entityId: id,
      result: result.ok ? "success" : "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { skipped: Boolean(result.skipped) },
    });
  }

  return {
    ok: true,
    userId: id,
    resetPath,
    emailStatus,
  };
}
