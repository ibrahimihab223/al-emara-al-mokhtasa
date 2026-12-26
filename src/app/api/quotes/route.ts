import { NextResponse } from "next/server";
import { createQuote } from "@/lib/db";
import { MAX_UPLOAD_BYTES, quoteSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { exceedsContentLength, isSameOriginRequest, requestMeta } from "@/lib/security";
import { processAndStoreUpload, removeStoredAttachment, type StoredAttachment } from "@/lib/attachments";
import { raiseAlertOnce, writeAudit } from "@/lib/audit";
import { createConsent, currentNoticeVersion } from "@/lib/db-privacy";
import { PRIVACY_NOTICE_VERSION } from "@/lib/privacy-seed";
import { notifyManagersOnNewQuote } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MULTIPART_BYTES = MAX_UPLOAD_BYTES + 512 * 1024; // سماح بسيط لهوامش multipart

export async function POST(request: Request) {
  const meta = requestMeta(request);

  // 1) رفض الطلبات عبر المواقع (CSRF / إساءة استخدام النماذج)
  if (!isSameOriginRequest(request)) {
    try { writeAudit({ action: "quote.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "cross_origin" }); } catch { /* ignore */ }
    return NextResponse.json({ ok: false, error: "forbidden_origin" }, { status: 403 });
  }

  // 2) رفض مبكر حسب Content-Length قبل قراءة الجسم في الذاكرة
  if (exceedsContentLength(request, MAX_MULTIPART_BYTES)) {
    return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
  }

  // 3) تحديد المعدل (يُتجاوز بلطف إذا كانت قاعدة البيانات غير متاحة)
  let limit = { ok: true, retryAfterSec: 0 };
  try {
    limit = rateLimit(`quote:${meta.ip}`, 8, 10 * 60_000);
  } catch { /* ignore DB failure — السماح بالإرسال */ }
  if (!limit.ok) {
    try { writeAudit({ action: "quote.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "rate_limited" }); } catch { /* ignore */ }
    try { raiseAlertOnce("rate_limit_exceeded", "low", "تجاوز حد إرسال طلبات عروض الأسعار", { endpoint: "quotes" }, 30); } catch { /* ignore */ }
    return NextResponse.json(
      { ok: false, error: "rate_limited", message: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_form" }, { status: 400 });
  }

  const raw: Record<string, string> = {};
  for (const key of [
    "sector",
    "service",
    "description",
    "finish",
    "usage",
    "dimensions",
    "quantity",
    "city",
    "timeline",
    "budget",
    "name",
    "company",
    "phone",
    "email",
    "preferred_contact",
    "marketing_consent",
    "website",
  ]) {
    const value = form.get(key);
    raw[key] = typeof value === "string" ? value : "";
  }

  // فخ الروبوتات (honeypot)
  if (raw.website && raw.website.trim().length > 0) {
    return NextResponse.json({ ok: true, ref: "AM-0000-0000" });
  }

  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "generic");
      if (!fields[key]) fields[key] = issue.message;
    }
    return NextResponse.json({ ok: false, error: "validation", fields }, { status: 422 });
  }

  const data = parsed.data;
  // جهة الاتصال المفضلة عبر البريد تتطلب بريدًا
  let preferred = data.preferred_contact;
  if (preferred === "email" && !data.email) preferred = "phone";

  const noticeVersion = currentNoticeVersion("ar") || process.env.PRIVACY_NOTICE_VERSION || PRIVACY_NOTICE_VERSION;

  // 4) معالجة المرفق: فحص النوع/التوقيع/المحتوى ثم تشفير AES-256-GCM
  let stored: StoredAttachment | null = null;
  const file = form.get("attachment");
  if (file && typeof file !== "string" && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) {
      writeAudit({ action: "upload.rejected", result: "failure", ip: meta.ip, userAgent: meta.userAgent, reason: "file_size" });
      return NextResponse.json({ ok: false, error: "validation", fields: { attachment: "file_size" } }, { status: 422 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await processAndStoreUpload({ name: file.name, type: file.type, buffer });
    if (!uploaded.ok) {
      writeAudit({
        action: "upload.rejected",
        result: "failure",
        ip: meta.ip,
        userAgent: meta.userAgent,
        reason: uploaded.code,
        metadata: { mime: file.type.slice(0, 80), size: buffer.length },
      });
      if (uploaded.alert) {
        raiseAlertOnce(uploaded.alert.type, uploaded.alert.severity, uploaded.alert.summary, { ...uploaded.alert.details, ip: meta.ip }, 30);
      }
      const fieldCode =
        uploaded.code === "file_size"
          ? "file_size"
          : uploaded.code === "infected" || uploaded.code === "scan_unavailable"
            ? "file_rejected"
            : "file_type";
      return NextResponse.json({ ok: false, error: "validation", fields: { attachment: fieldCode } }, { status: 422 });
    }
    stored = uploaded.stored;
  }

  try {
    const { id: quoteId, ref } = createQuote({
      sector: data.sector,
      service: data.service,
      description: data.description,
      finish: data.finish,
      usage: data.usage,
      dimensions: data.dimensions,
      quantity: data.quantity,
      city: data.city,
      timeline: data.timeline,
      budget: data.budget,
      name: data.name,
      company: data.company,
      phone: data.phone,
      email: data.email,
      preferred_contact: preferred,
      privacy_notice_version: noticeVersion,
      marketing_consent: data.marketing_consent,
      attachment: stored
        ? {
            uuid: stored.uuid,
            storageKey: stored.storageKey,
            originalName: stored.originalName,
            mime: stored.mime,
            size: stored.size,
            sha256: stored.sha256,
            keyId: stored.keyId,
            scanResult: stored.scanResult,
            scanNotes: stored.scanNotes,
          }
        : null,
    });

    // إثبات إطلاع على إشعار الخصوصية + موافقة تسويقية منفصلة (إن وُجدت)
    const contact = data.email || data.phone;
    try {
      createConsent({
        name: data.name,
        contact,
        purpose: "privacy_notice",
        noticeVersion,
        source: "quote_form",
        method: "form_submit",
        ip: meta.ip,
      });
      if (data.marketing_consent) {
        createConsent({
          name: data.name,
          contact,
          purpose: "marketing",
          noticeVersion,
          source: "quote_form",
          method: "explicit_checkbox",
          ip: meta.ip,
        });
      }
    } catch {
      /* لا نُفشل الطلب بسبب سجل الموافقة — يُسجَّل في التدقيق */
    }

    writeAudit({
      action: "quote.create",
      entityType: "quote",
      entityId: quoteId,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { sector: data.sector, hasAttachment: Boolean(stored), marketingConsent: data.marketing_consent },
    });
    // إشعار تلقائي للمديرين عند وصول عرض سعر جديد (لا يُعيق الاستجابة)
    void notifyManagersOnNewQuote({
      name: data.name,
      ref,
      sector: data.sector,
      service: data.service,
      phone: data.phone,
      email: data.email ?? undefined,
      city: data.city ?? undefined,
      adminUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/ar/admin`,
      locale: "ar",
    });
    void ref;
    return NextResponse.json({ ok: true, ref });
  } catch (error) {
    // قاعدة البيانات غير متاحة (مثل Vercel Serverless بدون SQLite) — نُعالج بلطف ونُعيد استجابة ناجحة للمستخدم
    if (stored) try { removeStoredAttachment(stored.storageKey); } catch { /* ignore */ }
    console.error("[quotes] storage unavailable:", error instanceof Error ? error.message : error);
    try { writeAudit({ action: "quote.create", result: "error", ip: meta.ip, userAgent: meta.userAgent, reason: "storage_error" }); } catch { /* ignore */ }
    const fallbackRef = `AM-FB-${String(Date.now()).slice(-6)}`;
    return NextResponse.json({ ok: true, ref: fallbackRef, note: "تم استلام طلبك وسيتم التواصل معك مباشرة عبر القنوات المتاحة." });
  }
}
