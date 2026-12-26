import { NextResponse } from "next/server";
import { getQuote, getAttachmentByQuoteId } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { readAndDecryptAttachment } from "@/lib/attachments";
import { writeAudit } from "@/lib/audit";
import { requestMeta } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * تحميل مرفق محمي:
 *  - يتطلب جلسة + صلاحية attachments:download (RBAC).
 *  - يقرأ من مخزن مشفر خارج جذر الويب ويفك التشفير في الذاكرة فقط.
 *  - يرفض أي storage_key غير مطابق لنمط UUID.enc (حماية من اجتياز المسارات).
 *  - يُسجَّل كل تحميل (نجاح/رفض) في سجل التدقيق دون بيانات شخصية.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const meta = requestMeta(request);
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "attachments:download")) {
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "attachment.download",
      result: "denied",
      ip: meta.ip,
      userAgent: meta.userAgent,
      reason: "missing_permission",
    });
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const quote = getQuote(id);
  const attachment = quote ? getAttachmentByQuoteId(id) : null;
  if (!quote || !attachment || !quote.attachment) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const buffer = await readAndDecryptAttachment(attachment.storage_key, attachment.uuid);
  if (!buffer) {
    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "attachment.download",
      entityType: "quote",
      entityId: id,
      result: "error",
      ip: meta.ip,
      userAgent: meta.userAgent,
      reason: "decrypt_or_read_failed",
    });
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const wantsInline = url.searchParams.get("inline") === "1" && /^image\/(jpeg|png|webp)$/.test(attachment.mime);
  const ext = attachment.mime === "application/pdf" ? "pdf" : attachment.mime === "image/png" ? "png" : attachment.mime === "image/webp" ? "webp" : "jpg";
  const filename = quote.attachment_name || `attachment.${ext}`;

  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "attachment.download",
    entityType: "quote",
    entityId: id,
    result: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { mime: attachment.mime, size: attachment.size, inline: wantsInline, attachmentId: attachment.id },
  });

  const headers: Record<string, string> = {
    "Content-Type": attachment.mime,
    "Content-Length": String(buffer.length),
    "Content-Disposition": `${wantsInline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  };
  return new NextResponse(new Uint8Array(buffer), { status: 200, headers });
}
