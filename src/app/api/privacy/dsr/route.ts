import { NextResponse } from "next/server";
import { dsrSchema } from "@/lib/validation";
import { exceedsContentLength, isSameOriginRequest, requestMeta } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { createDsr } from "@/lib/db-privacy";
import { raiseAlertOnce, writeAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DSR_BYTES = 16 * 1024;

/**
 * استقبال طلبات أصحاب البيانات (PDPL DSR):
 *  - تحقق من الأصل (CSRF)، حد للمعدل، تحقق من المدخلات.
 *  - إنشاء طلب بمرجع DSR-YYYY-NNNN وأجل 30 يومًا، مع تشفير البيانات.
 *  - إشعار فريق الخصوصية عبر تنبيه، دون إرسال بريد تلقائي (لا مزود بريد بعد).
 */
export async function POST(request: Request) {
  const meta = requestMeta(request);
  if (!isSameOriginRequest(request)) {
    writeAudit({ action: "dsr.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "cross_origin" });
    return NextResponse.json({ ok: false, error: "forbidden_origin" }, { status: 403 });
  }
  if (exceedsContentLength(request, MAX_DSR_BYTES)) {
    return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
  }
  const limit = rateLimit(`dsr:${meta.ip}`, 5, 30 * 60_000);
  if (!limit.ok) {
    writeAudit({ action: "dsr.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "rate_limited" });
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }

  let raw: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > MAX_DSR_BYTES) return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (typeof raw.website === "string" && raw.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const parsed = dsrSchema.safeParse({
    request_type: raw.request_type,
    name: raw.name,
    contact: raw.contact,
    details: raw.details,
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "generic");
      if (!fields[key]) fields[key] = issue.message;
    }
    return NextResponse.json({ ok: false, error: "validation", fields }, { status: 422 });
  }

  try {
    const created = createDsr({
      requestType: parsed.data.request_type,
      name: parsed.data.name,
      contact: parsed.data.contact,
      details: parsed.data.details,
    });
    writeAudit({
      action: "dsr.create",
      entityType: "dsr",
      entityId: created.id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { type: parsed.data.request_type, ref: created.ref },
    });
    raiseAlertOnce("dsr_received", "medium", `طلب صاحب بيانات جديد ${created.ref} — يلزم التحقق من الهوية والرد خلال 30 يومًا`, { dsrId: created.id }, 1);
    return NextResponse.json({ ok: true, ref: created.ref, dueAt: created.dueAt });
  } catch {
    console.error("[dsr] create failed: db_error");
    writeAudit({ action: "dsr.create", result: "error", ip: meta.ip, userAgent: meta.userAgent, reason: "storage_error" });
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
