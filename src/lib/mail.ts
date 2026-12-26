import "server-only";
import nodemailer from "nodemailer";
import { createEmailLog, updateEmailLogStatus, listMailboxes } from "./db-mail";

export type MailTemplateKey =
  | "invite_user"
  | "password_reset"
  | "password_changed"
  | "security_alert"
  | "quote_notification"
  | "contact_notification"
  | "manual";

export interface SendMailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  templateKey?: MailTemplateKey;
  mailboxId?: number | null;
  createdBy?: number | null;
  meta?: Record<string, unknown> | null;
}

function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM?.trim() || process.env.SMTP_USER?.trim() || "";
  const fromName = process.env.MAIL_FROM_NAME?.trim() || "مؤسسة العمارة المختصة";
  return { host, port, secure, user, pass, from, fromName };
}

export function isSmtpConfigured(): boolean {
  const c = smtpConfig();
  return Boolean(c.host && c.from);
}

export function getMailFromAddress(): string {
  const c = smtpConfig();
  return c.from || "غير مُعد (SMTP)";
}

export async function sendSystemMail(input: SendMailInput): Promise<{ ok: boolean; skipped?: boolean; logId: number; error?: string }> {
  const cfg = smtpConfig();
  const to = input.to.trim().toLowerCase();
  const logId = createEmailLog({
    toEmail: to,
    mailboxId: input.mailboxId ?? null,
    templateKey: input.templateKey ?? "manual",
    subject: input.subject,
    status: "queued",
    createdBy: input.createdBy ?? null,
    meta: input.meta ?? null,
  });

  if (!cfg.host || !cfg.from) {
    updateEmailLogStatus(logId, { status: "skipped", error: "SMTP غير مُعد (اضبط SMTP_HOST/MAIL_FROM)" });
    return { ok: false, skipped: true, logId, error: "SMTP غير مُعد" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass || "" } : undefined,
      tls: { minVersion: "TLSv1.2" },
    });
    const info = await transporter.sendMail({
      from: cfg.fromName ? `"${cfg.fromName.replace(/"/g, "")}" <${cfg.from}>` : cfg.from,
      to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      headers: { "Auto-Submitted": "auto-generated" },
    });
    updateEmailLogStatus(logId, { status: "sent", providerMessageId: info.messageId || null });
    return { ok: true, logId };
  } catch (err) {
    const message = err instanceof Error ? err.message : "SMTP_SEND_FAILED";
    // لا نسجل أسرار؛ nodemailer message عادة لا يحتوي كلمة المرور
    updateEmailLogStatus(logId, { status: "failed", error: message.slice(0, 500) });
    return { ok: false, logId, error: "فشل إرسال البريد. تحقق من إعدادات SMTP." };
  }
}

export function buildInviteEmail(input: { name: string; email: string; tempPassword?: string; resetPath?: string; loginPath: string; locale: "ar" | "en" }) {
  const ar = input.locale === "ar";
  const subject = ar ? "دعوة الدخول إلى لوحة مؤسسة العمارة المختصة" : "Invitation to Al Emara Al Mokhtasa admin portal";
  const lines = [
    ar ? `مرحبًا ${input.name}،` : `Hello ${input.name},`,
    "",
    ar ? `تم إنشاء حساب لك في لوحة مؤسسة العمارة المختصة.` : `An account has been created for you in the Al Emara Al Mokhtasa admin portal.`,
    ar ? `البريد: ${input.email}` : `Email: ${input.email}`,
    input.tempPassword ? (ar ? `كلمة المرور المؤقتة: ${input.tempPassword}` : `Temporary password: ${input.tempPassword}`) : "",
    input.resetPath ? (ar ? `رابط تعيين كلمة المرور (30 دقيقة، لمرة واحدة): ${input.resetPath}` : `Password setup link (30 min, one-time): ${input.resetPath}`) : "",
    ar ? `صفحة الدخول: ${input.loginPath}` : `Login page: ${input.loginPath}`,
    "",
    ar ? "إذا لم تكن تتوقع هذه الرسالة فتجاهلها وأبلغ مدير النظام." : "If you did not expect this message, ignore it and inform the system administrator.",
  ].filter(Boolean);
  return { subject, text: lines.join("\n") };
}

export function buildPasswordResetEmail(input: { name: string; resetPath: string; locale: "ar" | "en" }) {
  const ar = input.locale === "ar";
  const subject = ar ? "إعادة تعيين كلمة المرور — مؤسسة العمارة المختصة" : "Password reset — Al Emara Al Mokhtasa";
  const text = [
    ar ? `مرحبًا ${input.name}،` : `Hello ${input.name},`,
    "",
    ar ? "تم طلب/إصدار رابط لإعادة تعيين كلمة المرور." : "A password reset link was issued.",
    ar ? `الرابط (30 دقيقة، لمرة واحدة): ${input.resetPath}` : `Link (30 min, one-time): ${input.resetPath}`,
    "",
    ar ? "إذا لم تطلب ذلك، تجاهل الرسالة وسيظل حسابك آمنًا." : "If you did not request this, ignore this message and your account remains secure.",
  ].join("\n");
  return { subject, text };
}

/* ──────────────────────── إشعارات الطلبات الواردة للمديرين ──────────────────────── */

export interface QuoteNotificationInput {
  name: string;
  ref: string;
  sector: string;
  service: string;
  phone: string;
  email?: string | null;
  city?: string | null;
  adminUrl: string;
  locale: "ar" | "en";
}

export function buildQuoteNotificationEmail(input: QuoteNotificationInput) {
  const ar = input.locale === "ar";
  const subject = ar
    ? `طلب عرض سعر جديد — ${input.ref}`
    : `New quote request — ${input.ref}`;
  const lines = [
    ar ? `مرحبًا،` : `Hello,`,
    "",
    ar ? `وصل طلب عرض سعر جديد من العميل "${input.name}".` : `A new quote request has been received from customer "${input.name}".`,
    ar ? `رقم المرجع: ${input.ref}` : `Reference: ${input.ref}`,
    ar ? `القطاع: ${input.sector}` : `Sector: ${input.sector}`,
    ar ? `الخدمة: ${input.service}` : `Service: ${input.service}`,
    ar ? `الهاتف: ${input.phone}` : `Phone: ${input.phone}`,
    input.email ? (ar ? `البريد الإلكتروني: ${input.email}` : `Email: ${input.email}`) : "",
    input.city ? (ar ? `المدينة: ${input.city}` : `City: ${input.city}`) : "",
    "",
    ar ? `لعرض التفاصيل والموافقة على الطلب، افتح لوحة التحكم:` : `To review details and approve, open the admin portal:`,
    ar ? input.adminUrl : input.adminUrl,
    "",
    ar ? "— مؤسسة العمارة المختصة (الدمام)" : "— Al Emara Al Mokhtasa (Dammam)",
  ].filter(Boolean);
  return { subject, text: lines.join("\n") };
}

export interface ContactNotificationInput {
  name: string;
  phone: string;
  email?: string | null;
  subject: string;
  message: string;
  adminUrl: string;
  locale: "ar" | "en";
}

export function buildContactNotificationEmail(input: ContactNotificationInput) {
  const ar = input.locale === "ar";
  const subject = ar
    ? `رسالة تواصل جديدة — ${input.name}`
    : `New contact message — ${input.name}`;
  const lines = [
    ar ? `مرحبًا،` : `Hello,`,
    "",
    ar ? `وصل رسالة تواصل جديدة من "${input.name}".` : `A new contact message has been received from "${input.name}".`,
    ar ? `الموضوع: ${input.subject}` : `Subject: ${input.subject}`,
    ar ? `الهاتف: ${input.phone}` : `Phone: ${input.phone}`,
    input.email ? (ar ? `البريد الإلكتروني: ${input.email}` : `Email: ${input.email}`) : "",
    "",
    ar ? "نص الرسالة:" : "Message:",
    input.message,
    "",
    ar ? `للرد والاطلاع على التفاصيل، افتح لوحة التحكم:` : `To reply and review details, open the admin portal:`,
    ar ? input.adminUrl : input.adminUrl,
    "",
    ar ? "— مؤسسة العمارة المختصة (الدمام)" : "— Al Emara Al Mokhtasa (Dammam)",
  ].filter(Boolean);
  return { subject, text: lines.join("\n") };
}

/* ──────────────────────── إشعارات تلقائية للمديرين عند وصول طلبات جديدة ──────────────────────── */

export function getActiveMailboxEmails(): string[] {
  try {
    return listMailboxes()
      .filter((m) => m.status === "active")
      .map((m) => m.email)
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function notifyManagersOnNewQuote(input: {
  name: string;
  ref: string;
  sector: string;
  service: string;
  phone: string;
  email?: string | null;
  city?: string | null;
  adminUrl: string;
  locale: "ar" | "en";
}): Promise<void> {
  const emails = getActiveMailboxEmails();
  const from = process.env.MAIL_FROM?.trim() || "";
  if (!emails.length || !from) return;
  const emailInput = buildQuoteNotificationEmail(input);
  await Promise.allSettled(
    emails.map((to) =>
      sendSystemMail({
        to,
        subject: emailInput.subject,
        text: emailInput.text,
        templateKey: "quote_notification",
        createdBy: null,
        meta: { type: "quote_notification", ref: input.ref },
      }),
    ),
  );
}

export async function notifyManagersOnNewContact(input: {
  name: string;
  phone: string;
  email?: string | null;
  subject: string;
  message: string;
  adminUrl: string;
  locale: "ar" | "en";
}): Promise<void> {
  const emails = getActiveMailboxEmails();
  const from = process.env.MAIL_FROM?.trim() || "";
  if (!emails.length || !from) return;
  const emailInput = buildContactNotificationEmail(input);
  await Promise.allSettled(
    emails.map((to) =>
      sendSystemMail({
        to,
        subject: emailInput.subject,
        text: emailInput.text,
        templateKey: "contact_notification",
        createdBy: null,
        meta: { type: "contact_notification", name: input.name },
      }),
    ),
  );
}
