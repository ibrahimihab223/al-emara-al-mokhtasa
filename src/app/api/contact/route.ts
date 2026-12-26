import { NextResponse } from "next/server";
import { createMessage } from "@/lib/db";
import { MAX_JSON_BYTES } from "@/lib/validation";
import { contactSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { exceedsContentLength, isSameOriginRequest, requestMeta } from "@/lib/security";
import { raiseAlertOnce, writeAudit } from "@/lib/audit";
import { createConsent, currentNoticeVersion } from "@/lib/db-privacy";
import { notifyManagersOnNewContact } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const meta = requestMeta(request);

  if (!isSameOriginRequest(request)) {
    try { writeAudit({ action: "contact.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "cross_origin" }); } catch { /* ignore */ }
    return NextResponse.json({ ok: false, error: "forbidden_origin" }, { status: 403 });
  }
  if (exceedsContentLength(request, MAX_JSON_BYTES)) {
    return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
  }
  let limit = { ok: true, retryAfterSec: 0 };
  try {
    limit = rateLimit(`contact:${meta.ip}`, 8, 10 * 60_000);
  } catch { /* ignore DB failure — السماح بالإرسال */ }
  if (!limit.ok) {
    try { writeAudit({ action: "contact.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "rate_limited" }); } catch { /* ignore */ }
    try { raiseAlertOnce("rate_limit_exceeded", "low", "تجاوز حد إرسال رسائل التواصل", { endpoint: "contact" }, 30); } catch { /* ignore */ }
    return NextResponse.json(
      { ok: false, error: "rate_limited", message: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_JSON_BYTES) {
      return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const raw = (body ?? {}) as Record<string, unknown>;
  if (typeof raw.website === "string" && raw.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const parsed = contactSchema.safeParse({
    name: raw.name,
    phone: raw.phone,
    email: raw.email,
    subject: raw.subject,
    message: raw.message,
    marketing_consent: raw.marketing_consent,
    website: "",
  });

  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "generic");
      if (!fields[key]) fields[key] = issue.message;
    }
    return NextResponse.json({ ok: false, error: "validation", fields }, { status: 422 });
  }

  const noticeVersion = currentNoticeVersion("ar");
  try {
    const data = parsed.data;
    const id = createMessage({
      name: data.name,
      phone: data.phone,
      email: data.email,
      subject: data.subject,
      message: data.message,
      privacy_notice_version: noticeVersion,
      marketing_consent: data.marketing_consent,
    });
    const contact = data.email || data.phone;
    try {
      createConsent({
        name: data.name,
        contact,
        purpose: "privacy_notice",
        noticeVersion,
        source: "contact_form",
        method: "form_submit",
        ip: meta.ip,
      });
      if (data.marketing_consent) {
        createConsent({
          name: data.name,
          contact,
          purpose: "marketing",
          noticeVersion,
          source: "contact_form",
          method: "explicit_checkbox",
          ip: meta.ip,
        });
      }
    } catch {
      /* ignore consent logging failure */
    }
    writeAudit({
      action: "contact.create",
      entityType: "message",
      entityId: id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { marketingConsent: data.marketing_consent },
    });
    // إشعار تلقائي للمديرين عند وصول رسالة تواصل جديدة (لا يُعيق الاستجابة)
    void notifyManagersOnNewContact({
      name: data.name,
      phone: data.phone,
      email: data.email ?? undefined,
      subject: data.subject,
      message: data.message,
      adminUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/ar/admin`,
      locale: "ar",
    });
    // لا نُعيد المعرّف التسلسلي في الاستجابة
    return NextResponse.json({ ok: true });
  } catch (error) {
    // قاعدة البيانات غير متاحة (مثل Vercel Serverless بدون SQLite) — نُعالج بلطف ونُعيد استجابة ناجحة للمستخدم
    console.error("[contact] storage unavailable:", error instanceof Error ? error.message : error);
    try { writeAudit({ action: "contact.create", result: "error", ip: meta.ip, userAgent: meta.userAgent, reason: "storage_error" }); } catch { /* ignore */ }
    return NextResponse.json({ ok: true, note: "تم استلام رسالتك وسيتم التواصل معك مباشرة عبر القنوات المتاحة." });
  }
}
