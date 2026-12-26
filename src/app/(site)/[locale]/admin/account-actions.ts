"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  clearAuthCookies,
  getSession,
  metaFromHeaders,
} from "@/lib/auth";
import {
  disableMfa,
  enableMfa,
  getAdminAuthById,
  getAdminAuthByEmail,
  getPasswordResetByHash,
  consumePasswordReset,
  createPasswordResetRow,
  listAuthSessionById,
  revokeAuthSessionById,
  revokeOtherUserSessions,
  setMfaLastUsedStep,
  setMfaSecretEnc,
  setMustChangePassword,
  setUserPasswordById,
} from "@/lib/db";
import { decField, encField, hashToken } from "@/lib/crypto";
import { hashPassword, validatePasswordPolicy, verifyPassword } from "@/lib/password";
import { generateTotpSecret, verifyTotp } from "@/lib/totp";
import { generateRecoveryCodes, verifySecondFactor } from "@/lib/mfa";
import { rateLimit } from "@/lib/rate-limit";
import { raiseAlert, raiseAlertOnce, writeAudit } from "@/lib/audit";
import { fieldStr, safeLocale } from "@/lib/admin-guard";

/* ───────────────────────────── تغيير كلمة المرور ───────────────────────────── */

export interface ChangePasswordState {
  ok?: boolean;
  error?: string;
}

export async function changePasswordAction(_prev: ChangePasswordState | undefined, formData: FormData): Promise<ChangePasswordState> {
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة. أعد تسجيل الدخول." };
  const meta = await metaFromHeaders();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const user = getAdminAuthById(session.id);
  if (!user) return { error: "الحساب غير متاح." };
  const limit = rateLimit(`pwchange:${session.id}`, 8, 15 * 60_000);
  if (!limit.ok) return { error: "محاولات كثيرة. حاول لاحقًا." };

  if (!verifyPassword(current, user.password_hash)) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "auth.password_change", result: "failure", ip: meta.ip, userAgent: meta.userAgent, reason: "wrong_current_password" });
    return { error: "كلمة المرور الحالية غير صحيحة." };
  }
  if (next !== confirm) return { error: "تأكيد كلمة المرور الجديدة غير مطابق." };
  if (verifyPassword(next, user.password_hash)) return { error: "اختر كلمة مرور جديدة مختلفة عن الحالية." };
  const policy = validatePasswordPolicy(next, { email: user.email, name: user.name });
  if (!policy.ok) return { error: policy.error };

  setUserPasswordById(user.id, hashPassword(next), false);
  setMustChangePassword(user.id, false);
  revokeOtherUserSessions(user.id, session.tokenHash, "password_changed");
  writeAudit({ actorId: session.id, actorRole: session.role, action: "auth.password_change", entityType: "admin_user", entityId: user.id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  raiseAlertOnce("password_changed", "low", "تم تغيير كلمة مرور حساب إداري وإبطال جلساته الأخرى", { userId: user.id }, 5);
  revalidatePath(`/${safeLocale(formData.get("locale"))}/admin`, "layout");
  return { ok: true };
}

/* ───────────────────────────── إدارة الجلسات ───────────────────────────── */

export async function revokeSessionAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  const id = Number(formData.get("id"));
  if (Number.isInteger(id) && id > 0) {
    const row = listAuthSessionById(id);
    if (row && row.user_id === session.id && !row.revoked_at) {
      revokeAuthSessionById(id, "user_revoked");
      writeAudit({ actorId: session.id, actorRole: session.role, action: "session.revoke", entityType: "session", entityId: id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
      if (row.token_hash === session.tokenHash) {
        await clearAuthCookies();
        redirect(`/${locale}/admin/login`);
      }
    }
  }
  redirect(`/${locale}/admin/account?sessions=1`);
}

export async function revokeOtherSessionsAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  const count = revokeOtherUserSessions(session.id, session.tokenHash, "user_revoked_others");
  writeAudit({ actorId: session.id, actorRole: session.role, action: "session.revoke_others", result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { revoked: count } });
  redirect(`/${locale}/admin/account?sessions=1`);
}

/* ───────────────────────────── المصادقة الثنائية MFA ───────────────────────────── */

export async function startMfaSetupAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  const user = getAdminAuthById(session.id);
  if (!user) redirect(`/${locale}/admin/login`);
  if (user.mfa_enabled) redirect(`/${locale}/admin/account`);

  const secret = generateTotpSecret();
  setMfaSecretEnc(user.id, encField(secret, "admin_users.mfa_secret_enc"));
  writeAudit({ actorId: session.id, actorRole: session.role, action: "mfa.setup_started", entityType: "admin_user", entityId: user.id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  redirect(`/${locale}/admin/account?mfa=setup`);
}

export async function cancelMfaSetupAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const user = getAdminAuthById(session.id);
  if (user && !user.mfa_enabled) setMfaSecretEnc(user.id, null);
  redirect(`/${locale}/admin/account`);
}

export interface EnableMfaState {
  error?: string;
  recoveryCodes?: string[];
}

export async function enableMfaAction(_prev: EnableMfaState | undefined, formData: FormData): Promise<EnableMfaState> {
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  const user = getAdminAuthById(session.id);
  if (!user || user.mfa_enabled) return { error: "طلب غير صالح." };
  const code = fieldStr(formData, "code", 20).replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "أدخل رمزًا من 6 أرقام من تطبيق المصادقة." };
  const limit = rateLimit(`mfa:setup:${user.id}`, 8, 10 * 60_000);
  if (!limit.ok) return { error: "محاولات كثيرة. حاول لاحقًا." };
  if (!user.mfa_secret_enc) return { error: "لم يبدأ إعداد المصادقة الثنائية. أعد المحاولة." };
  const secret = decField(user.mfa_secret_enc, "admin_users.mfa_secret_enc");
  if (!secret) return { error: "تعذّر قراءة إعداد المصادقة." };
  const verified = verifyTotp(secret, code);
  if (!verified.ok) {
    writeAudit({ actorId: user.id, actorRole: user.role, action: "mfa.enable", result: "failure", ip: meta.ip, userAgent: meta.userAgent, reason: "bad_code" });
    return { error: "الرمز غير صحيح. تأكد من ضبط وقت الهاتف وحاول مرة أخرى." };
  }
  const { codes, hashesJson } = generateRecoveryCodes(10);
  enableMfa(user.id, hashesJson);
  if (verified.step !== undefined) setMfaLastUsedStep(user.id, verified.step);
  writeAudit({ actorId: user.id, actorRole: user.role, action: "mfa.enable", entityType: "admin_user", entityId: user.id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  raiseAlertOnce("mfa_enabled", "low", "تم تفعيل المصادقة الثنائية لحساب إداري", { userId: user.id }, 5);
  return { recoveryCodes: codes };
}

export interface DisableMfaState {
  ok?: boolean;
  error?: string;
}

export async function disableMfaAction(_prev: DisableMfaState | undefined, formData: FormData): Promise<DisableMfaState> {
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  const user = getAdminAuthById(session.id);
  if (!user || !user.mfa_enabled) return { error: "المصادقة الثنائية غير مفعلة." };
  const password = String(formData.get("password") ?? "");
  const code = fieldStr(formData, "code", 40);
  const limit = rateLimit(`mfa:disable:${user.id}`, 5, 15 * 60_000);
  if (!limit.ok) return { error: "محاولات كثيرة. حاول لاحقًا." };
  if (!verifyPassword(password, user.password_hash)) return { error: "كلمة المرور غير صحيحة." };
  const second = verifySecondFactor(user, code);
  if (!second.ok) return { error: "رمز التحقق غير صحيح." };
  disableMfa(user.id);
  revokeOtherUserSessions(user.id, session.tokenHash, "mfa_disabled");
  writeAudit({ actorId: user.id, actorRole: user.role, action: "mfa.disable", entityType: "admin_user", entityId: user.id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
  raiseAlert("mfa_disabled", "high", "تم تعطيل المصادقة الثنائية لحساب إداري", { userId: user.id });
  return { ok: true };
}

/* ───────────────────────────── نسيت كلمة المرور ───────────────────────────── */

export interface ForgotState {
  message?: string;
  error?: string;
}

const GENERIC_FORGOT = "إذا كان البريد مسجلًا لحساب نشط، فقد أُنبّه مدير النظام لإنشاء رابط إعادة تعيين وإبلاغك عبر قناة موثوقة. لا نكشف وجود الحسابات.";

export async function forgotPasswordAction(_prev: ForgotState | undefined, formData: FormData): Promise<ForgotState> {
  const meta = await metaFromHeaders();
  const email = fieldStr(formData, "email", 200).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "أدخل بريدًا إلكترونيًا صحيحًا." };
  const limit = rateLimit(`forgot:${meta.ip}`, 5, 30 * 60_000);
  if (!limit.ok) return { error: "طلبات كثيرة. حاول لاحقًا." };

  const user = getAdminAuthByEmail(email);
  if (user && user.is_active) {
    writeAudit({ actorId: user.id, actorRole: user.role, action: "auth.reset_requested", entityType: "admin_user", entityId: user.id, result: "success", ip: meta.ip, userAgent: meta.userAgent });
    raiseAlertOnce("password_reset_requested", "medium", `طلب إعادة تعيين كلمة مرور لحساب إداري — أنشئ رابطًا من صفحة المستخدمين (مُعرّف الحساب ${user.id})`, { userId: user.id }, 10);
  } else {
    writeAudit({ action: "auth.reset_requested", result: "failure", ip: meta.ip, userAgent: meta.userAgent, reason: "unknown_or_inactive" });
  }
  return { message: GENERIC_FORGOT };
}

/* ───────────────────────────── إعادة تعيين كلمة المرور برمز ───────────────────────────── */

export interface ResetState {
  ok?: boolean;
  error?: string;
}

export async function resetPasswordAction(_prev: ResetState | undefined, formData: FormData): Promise<ResetState> {
  const locale = safeLocale(formData.get("locale"));
  const meta = await metaFromHeaders();
  const token = fieldStr(formData, "token", 200);
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const limit = rateLimit(`reset:${meta.ip}`, 10, 15 * 60_000);
  if (!limit.ok) return { error: "محاولات كثيرة. حاول لاحقًا." };
  if (!token) return { error: "رابط إعادة التعيين غير صالح." };
  if (password !== confirm) return { error: "تأكيد كلمة المرور غير مطابق." };
  const row = getPasswordResetByHash(hashToken(token));
  if (!row || row.used_at || row.revoked_at || Date.parse(row.expires_at) <= Date.now()) {
    writeAudit({ action: "auth.password_reset", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "invalid_or_expired_token" });
    return { error: "رابط إعادة التعيين غير صالح أو منتهي الصلاحية. اطلب رابطًا جديدًا." };
  }
  const user = getAdminAuthById(row.user_id);
  if (!user || !user.is_active) return { error: "الحساب غير متاح." };
  const policy = validatePasswordPolicy(password, { email: user.email, name: user.name });
  if (!policy.ok) return { error: policy.error };
  if (verifyPassword(password, user.password_hash)) return { error: "اختر كلمة مرور جديدة مختلفة عن السابقة." };

  setUserPasswordById(user.id, hashPassword(password), false);
  consumePasswordReset(row.id);
  revokeOtherUserSessions(user.id, null, "password_reset");
  writeAudit({ actorId: user.id, actorRole: user.role, action: "auth.password_reset", entityType: "admin_user", entityId: user.id, result: "success", ip: meta.ip, userAgent: meta.userAgent, metadata: { initiatedBy: row.created_by ?? null } });
  raiseAlertOnce("password_reset_completed", "medium", "تمت إعادة تعيين كلمة مرور حساب إداري عبر رابط لمرة واحدة", { userId: user.id }, 5);
  redirect(`/${locale}/admin/login?reset=1`);
  return { ok: true };
}
