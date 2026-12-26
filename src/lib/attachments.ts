import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { bufferKeyId, decryptBuffer, encryptBuffer, getDataKeyring, sha256Hex } from "./crypto";
import { getUploadDir } from "./db";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "./validation";

/**
 * إدارة المرفقات الآمنة:
 *  - فحص النوع (قائمة بيضاء) والتوقيع الثنائي (magic bytes).
 *  - فحص محتوى أساسي: توقيع EICAR، ومنع المحتوى النشط داخل PDF (JavaScript/Launch/EmbeddedFile...).
 *  - فحص ClamAV اختياري عبر TCP (CLAMAV_HOST / CLAMAV_PORT) — يفشل مغلقًا إذا كان مضبوطًا وغير متاح.
 *  - تشفير AES-256-GCM بمفتاح البيانات قبل الكتابة على القرص باسم <uuid>.enc.
 *  - القراءة وفك التشفير عبر مسار محمي فقط.
 */

const EICAR_MARKER = "EICAR-STANDARD-ANTIVIRUS-TEST-FILE";

const PDF_ACTIVE_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\/JavaScript\b/i, label: "JavaScript" },
  { pattern: /\/JS\b/, label: "JS" },
  { pattern: /\/Launch\b/i, label: "Launch" },
  { pattern: /\/EmbeddedFile\b/i, label: "EmbeddedFile" },
  { pattern: /\/OpenAction\b/i, label: "OpenAction" },
  { pattern: /\/AA\b/, label: "AdditionalActions" },
  { pattern: /\/RichMedia\b/i, label: "RichMedia" },
  { pattern: /\/XFA\b/i, label: "XFA" },
  { pattern: /\/SubmitForm\b/i, label: "SubmitForm" },
  { pattern: /\/GoToR\b/i, label: "GoToR" },
  { pattern: /\/ImportData\b/i, label: "ImportData" },
];

export function extFromMime(mime: string): string | null {
  return ALLOWED_UPLOAD_TYPES[mime] ?? null;
}

/** التحقق من التوقيع الثنائي للملف (magic bytes) لمنع رفع ملفات متنكرة */
export function matchesSignature(buffer: Buffer, ext: string): boolean {
  switch (ext) {
    case "pdf":
      return buffer.length > 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    case "jpg":
      return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "png":
      return buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    case "webp":
      return buffer.length > 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
    default:
      return false;
  }
}

export interface ScanResult {
  ok: boolean;
  result: "clean" | "basic-clean" | "clamav-clean" | "infected" | "rejected" | "scan-unavailable";
  notes: string | null;
}

function basicContentScan(buffer: Buffer, ext: string): ScanResult | null {
  const asText = buffer.toString("latin1");
  if (asText.includes(EICAR_MARKER)) {
    return { ok: false, result: "infected", notes: "eicar_test_signature" };
  }
  if (ext === "pdf") {
    for (const { pattern, label } of PDF_ACTIVE_PATTERNS) {
      if (pattern.test(asText)) {
        return { ok: false, result: "rejected", notes: `pdf_active_content:${label}` };
      }
    }
  }
  return null;
}

/** فحص ClamAV عبر بروتوكول INSTREAM — يُستخدم فقط عند ضبط CLAMAV_HOST */
function clamavInstream(buffer: Buffer, host: string, port: number, timeoutMs = 8000): Promise<{ ok: boolean; detail: string }> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean, detail: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, detail });
    };
    const socket = net.createConnection({ host, port });
    socket.setTimeout(timeoutMs, () => done(false, "clamav_timeout"));
    socket.on("error", (err) => done(false, `clamav_error:${(err as NodeJS.ErrnoException).code ?? "unknown"}`));
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      const chunkSize = 64 * 1024;
      for (let offset = 0; offset < buffer.length; offset += chunkSize) {
        const chunk = buffer.subarray(offset, Math.min(offset + chunkSize, buffer.length));
        const len = Buffer.alloc(4);
        len.writeUInt32BE(chunk.length, 0);
        socket.write(len);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
    let response = "";
    socket.on("data", (data) => {
      response += data.toString("utf8");
      if (response.includes("\0") || response.includes("FOUND") || response.includes("OK")) {
        if (response.includes("FOUND")) done(false, `clamav_found:${response.replace(/\0/g, "").trim().slice(0, 120)}`);
        else if (response.includes("OK")) done(true, "clamav_ok");
        else if (response.includes("ERROR")) done(false, `clamav_error:${response.replace(/\0/g, "").trim().slice(0, 120)}`);
      }
    });
    socket.on("end", () => done(false, "clamav_closed"));
  });
}

export async function scanAttachment(buffer: Buffer, ext: string): Promise<ScanResult> {
  const basic = basicContentScan(buffer, ext);
  if (basic) return basic;

  const host = process.env.CLAMAV_HOST?.trim();
  if (host) {
    const port = Number(process.env.CLAMAV_PORT || 3310);
    const result = await clamavInstream(buffer, host, Number.isFinite(port) ? port : 3310);
    if (!result.ok) {
      if (result.detail.startsWith("clamav_found")) return { ok: false, result: "infected", notes: result.detail };
      return { ok: false, result: "scan-unavailable", notes: result.detail.slice(0, 160) };
    }
    return { ok: true, result: "clamav-clean", notes: result.detail };
  }
  return { ok: true, result: "basic-clean", notes: "basic_checks_only_no_av_engine" };
}

export interface StoredAttachment {
  uuid: string;
  storageKey: string;
  originalName: string;
  mime: string;
  size: number;
  sha256: string;
  keyId: string;
  scanResult: string;
  scanNotes: string | null;
}

/** فحص ملف مرفوع ثم تشفيره وكتابته على القرص. يعيد نتيجة الفحص أو خطأً برمز آمن. */
export async function processAndStoreUpload(
  file: { name?: string; type: string; buffer: Buffer },
): Promise<{ ok: true; stored: StoredAttachment } | { ok: false; code: "file_type" | "file_size" | "infected" | "scan_unavailable" | "storage"; alert?: { type: string; severity: "low" | "medium" | "high" | "critical"; summary: string; details: Record<string, unknown> } }> {
  if (file.buffer.length === 0 || file.buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, code: "file_size" };
  }
  const ext = extFromMime(file.type);
  if (!ext) {
    return {
      ok: false,
      code: "file_type",
      alert: { type: "upload_rejected", severity: "low", summary: "محاولة رفع نوع ملف غير مسموح", details: { mime: file.type.slice(0, 80), size: file.buffer.length } },
    };
  }
  if (!matchesSignature(file.buffer, ext)) {
    return {
      ok: false,
      code: "file_type",
      alert: { type: "upload_rejected", severity: "medium", summary: "ملف مرفوع لا يطابق توقيعه الثنائي النوع المعلن", details: { mime: file.type.slice(0, 80), ext } },
    };
  }
  const scan = await scanAttachment(file.buffer, ext);
  if (!scan.ok) {
    return {
      ok: false,
      code: scan.result === "infected" ? "infected" : scan.result === "scan-unavailable" ? "scan_unavailable" : "file_type",
      alert: {
        type: scan.result === "infected" ? "malware_detected" : scan.result === "scan-unavailable" ? "av_unavailable" : "upload_rejected",
        severity: scan.result === "infected" ? "high" : "medium",
        summary: scan.result === "infected" ? "ملف مرفوع يحتوي توقيع برمجية خبيثة (EICAR/ClamAV)" : scan.result === "scan-unavailable" ? "ماسح الملفات ClamAV غير متاح — تم رفض الملف" : "ملف PDF يحتوي محتوى نشطًا وتم رفضه",
        details: { notes: (scan.notes ?? "").slice(0, 120), ext },
      },
    };
  }

  const uuid = crypto.randomUUID();
  const ring = getDataKeyring();
  const enc = encryptBuffer(file.buffer, `attachment:${uuid}`, ring);
  const storageKey = `${uuid}.enc`;
  try {
    const dir = getUploadDir();
    fs.mkdirSync(dir, { recursive: true });
    await fsp.writeFile(path.join(dir, storageKey), enc, { mode: 0o600 });
  } catch {
    return { ok: false, code: "storage" };
  }
  const originalName = (file.name || `attachment.${ext}`).replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 140);
  return {
    ok: true,
    stored: {
      uuid,
      storageKey,
      originalName,
      mime: file.type,
      size: file.buffer.length,
      sha256: sha256Hex(file.buffer),
      keyId: bufferKeyId(enc) ?? ring.activeId,
      scanResult: scan.result,
      scanNotes: scan.notes,
    },
  };
}

export function removeStoredAttachment(storageKey: string): void {
  const safe = path.basename(storageKey);
  if (!/^[a-f0-9-]{36}\.enc$/i.test(safe)) return;
  try {
    fs.unlinkSync(path.join(getUploadDir(), safe));
  } catch {
    /* ignore */
  }
}

/** قراءة ملف مرفق مشفر وفك تشفيره (يتحقق من صيغة اسم الملف لمنع اجتياز المسارات) */
export async function readAndDecryptAttachment(storageKey: string, uuid: string): Promise<Buffer | null> {
  const safeKey = path.basename(storageKey);
  if (!/^[a-f0-9-]{36}\.enc$/i.test(safeKey)) return null;
  if (!/^[a-f0-9-]{36}$/i.test(uuid)) return null;
  const filePath = path.join(getUploadDir(), safeKey);
  try {
    const encrypted = await fsp.readFile(filePath);
    return decryptBuffer(encrypted, `attachment:${uuid}`, { allowLegacyPlain: false });
  } catch {
    return null;
  }
}
