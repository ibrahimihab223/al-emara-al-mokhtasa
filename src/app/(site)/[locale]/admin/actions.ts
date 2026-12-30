"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  MFA_COOKIE,
  clearAuthCookies,
  consumeMfaChallenge,
  createMfaChallenge,
  createSessionForUser,
  destroyCurrentSession,
  getMfaChallenge,
  getSession,
  metaFromHeaders,
  registerMfaChallengeFailure,
  setSessionCookie,
} from "@/lib/auth";
import {
  getAdminAuthByEmail,
  recordLoginAttemptRow,
  recordLoginSuccess,
  registerLoginFailure,
  setMfaLastUsedStep,
  setMessageStatus,
  updateQuoteStatus,
  upgradePasswordHash,
  type MessageStatus,
  type QuoteStatus,
} from "@/lib/db";
import { blindIndex } from "@/lib/crypto";
import { hashPassword, needsRehash, verifyDummyPassword, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import { hasPermission, type Role } from "@/lib/rbac";
import { raiseAlert, raiseAlertOnce, writeAudit } from "@/lib/audit";
import { consumeRecoveryCode, verifySecondFactor } from "@/lib/mfa";

export interface LoginState {
  error?: string;
  mfaRequired?: boolean;
  mfaExpired?: boolean;
  email?: string;
}

const QUOTE_STATUSES: QuoteStatus[] = ["new", "review", "quoted", "closed"];

function safeLocale(value: FormDataEntryValue | null): "ar" | "en" {
  return value === "en" ? "en" : "ar";
}

function safeNext(value: FormDataEntryValue | null, locale: "ar" | "en"): string {
  const raw = String(value ?? "");
  if (!raw.startsWith(`/${locale}/admin`)) return "";
  if (raw.includes("//") || raw.includes("\\") || raw.includes("..")) return "";
  return raw;
}

const GENERIC_LOGIN_ERROR = "بيانات الدخول غير صحيحة. تحقق من البريد وكلمة المرور.";

async function finalizeLogin(
  user: { id: number; email: string; name: string; role: Role; must_change_password?: number; mfa_enabled?: number },
  meta: { ip: string; userAgent: string },
  locale: "ar" | "en",
  next: string,
): Promise<never> {
  const { token } = createSessionForUser(user, meta);
  await setSessionCookie(token);
  const store = await cookies();
  store.delete(MFA_COOKIE);
  recordLoginSuccess(user.id);
  writeAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "auth.login",
    entityType: "admin_user",
    entityId: user.id,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { mfa: Boolean(user.mfa_enabled) },
  });
  const target = user.must_change_password ? `/${locale}/admin/account?must=1` : next || `/${locale}/admin`;
  redirect(target);
}

export async function loginAction(prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  try {
    return await loginActionInner(prev, formData);
  } catch (error) {
    console.error("[login] unavailable:", error instanceof Error ? error.message : error);
    return { error: "تعذر تسجيل الدخول حاليًا. حاول مرة أخرى بعد قليل." };
  }
}

async function loginActionInner(_prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  const locale = safeLocale(formData.get("locale"));
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"), locale);
  const meta = await metaFromHeaders();

  if (!email || !password) {
    return { error: "أدخل البريد الإلكتروني وكلمة المرور." };
  }
  if (password.length > 256 || email.length > 200) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const ipLimit = rateLimit(`login:ip:${meta.ip}`, 15, 10 * 60_000);
  if (!ipLimit.ok) {
    writeAudit({ action: "auth.login", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "rate_limited" });
    raiseAlertOnce("login_rate_limited", "medium", "تجاوز حد محاولات تسجيل الدخول (عنوان IP)", { ip: meta.ip });
    return { error: `محاولات تسجيل دخول كثيرة. حاول مرة أخرى بعد ${Math.max(1, Math.ceil(ipLimit.retryAfterSec / 60))} دقيقة.` };
  }
  const emailBidx = blindIndex(email);
  const emailLimit = rateLimit(`login:account:${emailBidx}`, 10, 10 * 60_000);
  if (!emailLimit.ok) {
    writeAudit({ action: "auth.login", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "rate_limited_account" });
    raiseAlertOnce("login_rate_limited_account", "medium", "تجاوز حد محاولات الدخول لحساب معين", { ip: meta.ip });
    return { error: "محاولات تسجيل دخول كثيرة. حاول مرة أخرى بعد قليل." };
  }

  const user = getAdminAuthByEmail(email);
  // نقارن دائمًا بتكلفة متساوية لتقليل فروق التوقيت بين وجود الحساب وعدمه
  const valid = user ? verifyPassword(password, user.password_hash) : (verifyDummyPassword(password), false);
  const nowLocked = Boolean(user?.locked_until && Date.parse(user.locked_until) > Date.now());

  if (!user || !valid || !user.is_active || nowLocked) {
    recordLoginAttemptRow(user ? emailBidx : null, meta.ip, false);
    writeAudit({
      actorId: user?.id ?? null,
      actorRole: user?.role ?? null,
      action: nowLocked ? "auth.login_blocked" : "auth.login",
      result: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      reason: !user ? "unknown_account" : !user.is_active ? "inactive_account" : nowLocked ? "account_locked" : "bad_credentials",
    });
    if (user && !valid && user.is_active && !nowLocked) {
      const failure = registerLoginFailure(user.id, 5, 15);
      if (failure.locked) {
        writeAudit({
          actorId: user.id,
          actorRole: user.role,
          action: "auth.lockout",
          entityType: "admin_user",
          entityId: user.id,
          result: "success",
          ip: meta.ip,
          userAgent: meta.userAgent,
          reason: "max_failed_attempts",
          metadata: { lockMinutes: 15 },
        });
        raiseAlert("account_locked", "medium", "قفل حساب إداري مؤقتًا لمدة 15 دقيقة بعد 5 محاولات فاشلة", {
          userId: user.id,
          ip: meta.ip,
        });
      }
    }
    return { error: GENERIC_LOGIN_ERROR };
  }

  // بيانات صحيحة — ترقية التجزئة عند الحاجة (دون تغيير تاريخ تغيير كلمة المرور)
  if (needsRehash(user.password_hash)) upgradePasswordHash(user.id, hashPassword(password));
  recordLoginAttemptRow(emailBidx, meta.ip, true);

  if (user.mfa_enabled) {
    const { token, cookieOptions } = createMfaChallenge(user.id);
    const store = await cookies();
    store.set(MFA_COOKIE, token, cookieOptions);
    writeAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "auth.mfa_challenge",
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { mfaRequired: true, email };
  }

  await finalizeLogin(user, meta, locale, next);
  return {};
}

export async function verifyMfaAction(prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  try {
    return await verifyMfaActionInner(prev, formData);
  } catch (error) {
    console.error("[mfa] unavailable:", error instanceof Error ? error.message : error);
    return { error: "تعذر التحقق حاليًا. حاول مرة أخرى بعد قليل." };
  }
}

async function verifyMfaActionInner(_prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  const locale = safeLocale(formData.get("locale"));
  const next = safeNext(formData.get("next"), locale);
  const code = String(formData.get("code") ?? "").trim().slice(0, 40);
  const meta = await metaFromHeaders();
  const pending = await getMfaChallenge();
  if (!pending) {
    return { error: "انتهت صلاحية خطوة التحقق. أعد تسجيل الدخول.", mfaExpired: true };
  }
  const { challenge, user } = pending;
  if (!code) return { error: "أدخل رمز التحقق أو رمز الاسترداد.", mfaRequired: true, email: user.email };

  const limit = rateLimit(`mfa:ip:${meta.ip}`, 12, 10 * 60_000);
  const userLimit = rateLimit(`mfa:user:${user.id}`, 8, 10 * 60_000);
  if (!limit.ok || !userLimit.ok) {
    writeAudit({ actorId: user.id, actorRole: user.role, action: "auth.mfa", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "rate_limited" });
    return { error: "محاولات تحقق كثيرة. حاول مرة أخرى لاحقًا.", mfaRequired: true, email: user.email };
  }

  const result = verifySecondFactor(user, code);
  if (!result.ok) {
    const attempts = registerMfaChallengeFailure(challenge.id);
    writeAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "auth.mfa",
      result: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      reason: "bad_code",
      metadata: { attempts },
    });
    if (attempts >= 5) {
      const store = await cookies();
      store.delete(MFA_COOKIE);
      raiseAlert("mfa_failed", "high", "فشل التحقق بخطوتين 5 مرات متتالية — أُبطلت المحاولة", { userId: user.id, ip: meta.ip });
      return { error: "تم إلغاء المحاولة بعد 5 أخطاء. أعد تسجيل الدخول.", mfaExpired: true };
    }
    return { error: "رمز التحقق غير صحيح. حاول مرة أخرى.", mfaRequired: true, email: user.email };
  }

  if (result.method === "totp" && result.step !== undefined) setMfaLastUsedStep(user.id, result.step);
  if (result.method === "recovery" && result.recoveryIndex !== undefined) consumeRecoveryCode(user, result.recoveryIndex);
  consumeMfaChallenge(challenge.id);
  writeAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "auth.mfa",
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { method: result.method, remainingRecovery: result.method === "recovery" ? "used" : undefined },
  });
  await finalizeLogin(user, meta, locale, next);
  return {};
}

export async function logoutAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const meta = await metaFromHeaders();
  const session = await destroyCurrentSession("logout");
  if (session) {
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "auth.logout",
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
  }
  await clearAuthCookies();
  redirect(`/${locale}/admin/login`);
}

export async function updateQuoteAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 4000);

  if (!hasPermission(session.role, "quotes:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "quote.update", entityType: "quote", entityId: Number.isInteger(id) ? id : null, result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }

  if (Number.isInteger(id) && id > 0 && (QUOTE_STATUSES as string[]).includes(status)) {
    const changed = updateQuoteStatus(id, status as QuoteStatus, notes);
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "quote.update",
      entityType: "quote",
      entityId: id,
      result: changed ? "success" : "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { status, notesChanged: Boolean(notes) },
    });
    revalidatePath(`/${locale}/admin`, "layout");
    redirect(`/${locale}/admin/quotes/${id}?saved=1`);
  }
  redirect(`/${locale}/admin`);
}

export async function markMessageAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  const id = Number(formData.get("id"));
  const status: MessageStatus = formData.get("status") === "new" ? "new" : "read";

  if (!hasPermission(session.role, "messages:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "message.status", entityType: "message", entityId: Number.isInteger(id) ? id : null, result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }

  if (Number.isInteger(id) && id > 0) {
    const changed = setMessageStatus(id, status);
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "message.status",
      entityType: "message",
      entityId: id,
      result: changed ? "success" : "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { status },
    });
    revalidatePath(`/${locale}/admin`, "layout");
  }
  redirect(`/${locale}/admin?tab=messages`);
}
