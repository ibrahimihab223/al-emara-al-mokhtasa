import crypto from "node:crypto";

/**
 * طبقة التشفير المركزية للمنصة:
 *  - تشفير الحقول الحساسة (AES-256-GCM) مع AAD مربوط بالجدول/العمود.
 *  - تشفير الملفات والنسخ الاحتياطية (AES-256-GCM) بمفتاح لكل ملف + ترويسة تحمل معرف المفتاح.
 *  - فهرس أعمى (HMAC-SHA256) للبحث عن البريد دون تخزينه صريحًا.
 *  - توقيع سلسلة سجل التدقيق (HMAC-SHA256).
 *
 * المفاتيح تُقرأ من متغيرات البيئة فقط، ولا تُكتب أبدًا داخل قاعدة البيانات أو الكود.
 * في الإنتاج: التشغيل يفشل إذا لم تكن المفاتيح الإلزامية موفرة (Fail Closed).
 * في التطوير/الاختبار فقط: تُشتق مفاتيح مؤقتة من قيمة ثابتة (غير آمنة للإنتاج).
 */

const DEV_FALLBACK_SEED = "al-emara-dev-only-insecure-keys-v1";
const FIELD_PREFIX = "enc:";
const FILE_MAGIC = Buffer.from("AMENC1", "ascii");

export interface Keyring {
  activeId: string;
  keys: Map<string, Buffer>;
}

const keyringCache = new Map<string, Keyring>();

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function decodeKey(raw: string): Buffer {
  const trimmed = raw.trim();
  const buf = Buffer.from(trimmed, "base64");
  if (buf.length !== 32) {
    throw new Error("Encryption keys must be 32 bytes encoded in base64.");
  }
  return buf;
}

function deriveDevKey(label: string): Buffer {
  return crypto.scryptSync(DEV_FALLBACK_SEED, `am-dev:${label}`, 32);
}

function loadKeyring(keysEnv: string, singleEnv: string, devLabel: string, requiredInProd: boolean): Keyring {
  const rawKeys = process.env[keysEnv]?.trim() ?? "";
  const rawSingle = process.env[singleEnv]?.trim() ?? "";
  const cacheKey = `${keysEnv}=${rawKeys}|${singleEnv}=${rawSingle}|${process.env.NODE_ENV ?? ""}`;
  const cached = keyringCache.get(cacheKey);
  if (cached) return cached;

  const keys = new Map<string, Buffer>();
  let activeId = "";
  if (rawKeys) {
    for (const part of rawKeys.split(",")) {
      const idx = part.indexOf(":");
      if (idx <= 0) throw new Error(`${keysEnv} must be in the format kid:base64, ...`);
      const kid = part.slice(0, idx).trim();
      if (!/^[a-z0-9_-]{1,24}$/i.test(kid)) throw new Error(`Invalid key id in ${keysEnv}`);
      if (keys.has(kid)) throw new Error(`Duplicate key id ${kid} in ${keysEnv}`);
      keys.set(kid, decodeKey(part.slice(idx + 1)));
      if (!activeId) activeId = kid;
    }
  } else if (rawSingle) {
    keys.set("v1", decodeKey(rawSingle));
    activeId = "v1";
  } else {
    if (isProduction() && requiredInProd) {
      throw new Error(`${keysEnv} (or ${singleEnv}) must be set in production.`);
    }
    keys.set("dev1", deriveDevKey(devLabel));
    activeId = "dev1";
  }

  const ring: Keyring = { activeId, keys };
  keyringCache.set(cacheKey, ring);
  return ring;
}

export function getDataKeyring(): Keyring {
  return loadKeyring("DATA_ENCRYPTION_KEYS", "DATA_ENCRYPTION_KEY", "data", true);
}

export function getBackupKeyring(): Keyring {
  return loadKeyring("BACKUP_ENCRYPTION_KEYS", "BACKUP_ENCRYPTION_KEY", "backup", true);
}

function getBlindIndexKey(): Buffer {
  const raw = process.env.BLIND_INDEX_KEY?.trim();
  if (raw) return decodeKey(raw);
  if (isProduction()) throw new Error("BLIND_INDEX_KEY must be set in production.");
  return deriveDevKey("blind-index");
}

function getAuditKey(): Buffer {
  const raw = process.env.AUDIT_LOG_KEY?.trim();
  if (raw) return decodeKey(raw);
  if (isProduction()) throw new Error("AUDIT_LOG_KEY must be set in production.");
  return deriveDevKey("audit-log");
}

/** يعيد قائمة الأسرار الناقصة/الضعيفة في الإنتاج (للاستخدام في فحص الجاهزية) */
export function getProductionSecretErrors(): string[] {
  const errors: string[] = [];
  const check = (env: string, single: string) => {
    const value = process.env[env]?.trim() || process.env[single]?.trim();
    if (!value) {
      errors.push(`${env} is not set`);
      return;
    }
    try {
      const parts = process.env[env]?.trim() ? process.env[env]!.split(",") : [process.env[single]!.trim()];
      for (const p of parts) {
        const b64 = p.includes(":") ? p.slice(p.indexOf(":") + 1) : p;
        decodeKey(b64);
      }
    } catch {
      errors.push(`${env} is not a valid 32-byte base64 key`);
    }
  };
  check("DATA_ENCRYPTION_KEYS", "DATA_ENCRYPTION_KEY");
  check("BACKUP_ENCRYPTION_KEYS", "BACKUP_ENCRYPTION_KEY");
  try {
    getBlindIndexKey();
  } catch {
    errors.push("BLIND_INDEX_KEY is not set or invalid");
  }
  try {
    getAuditKey();
  } catch {
    errors.push("AUDIT_LOG_KEY is not set or invalid");
  }
  return errors;
}

/* ───────────────────────────── تشفير الحقول ───────────────────────────── */

export function isEncryptedField(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(FIELD_PREFIX);
}

export function encField<T extends string | null | undefined>(plain: T, aad: string): T {
  if (plain === null || plain === undefined) return plain;
  const text = String(plain);
  if (text === "") return plain;
  if (isEncryptedField(text)) return plain; // لا نعيد تشفير قيمة مشفرة
  const ring = getDataKeyring();
  const key = ring.keys.get(ring.activeId)!;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(`field:${aad}`, "utf8"));
  const ct = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${FIELD_PREFIX}${ring.activeId}:${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}` as T;
}

export function decField(value: string | null | undefined, aad: string): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value);
  if (text === "" || !isEncryptedField(text)) return text; // توافق مع بيانات قديمة غير مشفرة
  const body = text.slice(FIELD_PREFIX.length);
  const colon = body.indexOf(":");
  if (colon <= 0) throw new Error("Malformed encrypted field");
  const kid = body.slice(0, colon);
  const parts = body.slice(colon + 1).split(".");
  if (parts.length !== 3) throw new Error("Malformed encrypted field");
  const key = getDataKeyring().keys.get(kid);
  if (!key) throw new Error(`Unknown encryption key id: ${kid}`);
  const [ivB64, tagB64, ctB64] = parts;
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(`field:${aad}`, "utf8"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const plain = Buffer.concat([decipher.update(Buffer.from(ctB64, "base64url")), decipher.final()]);
  return plain.toString("utf8");
}

/** معرف المفتاح المستخدم حاليًا في حقل مشفر (أو null) */
export function fieldKeyId(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith(FIELD_PREFIX)) return null;
  const body = value.slice(FIELD_PREFIX.length);
  const colon = body.indexOf(":");
  return colon > 0 ? body.slice(0, colon) : null;
}

/* ───────────────────────────── تشفير الملفات/البيانات الثنائية ───────────────────────────── */

export function encryptBuffer(plain: Buffer, aad: string, ring: Keyring = getDataKeyring()): Buffer {
  const key = ring.keys.get(ring.activeId)!;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  const kid = Buffer.from(ring.activeId, "utf8");
  return Buffer.concat([FILE_MAGIC, Buffer.from([kid.length]), kid, iv, tag, ct]);
}

/** يقرأ معرف المفتاح من ترويسة ملف مشفر، أو null إذا كان الملف غير مشفر (قديم) */
export function bufferKeyId(data: Buffer): string | null {
  if (data.length < FILE_MAGIC.length + 1 + 12 + 16) return null;
  if (!data.subarray(0, FILE_MAGIC.length).equals(FILE_MAGIC)) return null;
  const kidLen = data[FILE_MAGIC.length];
  if (kidLen < 1 || kidLen > 24) return null;
  return data.subarray(FILE_MAGIC.length + 1, FILE_MAGIC.length + 1 + kidLen).toString("utf8");
}

export function decryptBuffer(data: Buffer, aad: string, opts: { allowLegacyPlain?: boolean; ring?: Keyring } = {}): Buffer {
  if (!data.subarray(0, FILE_MAGIC.length).equals(FILE_MAGIC)) {
    if (opts.allowLegacyPlain) return data;
    throw new Error("Encrypted payload expected");
  }
  if (data.length < FILE_MAGIC.length + 1 + 12 + 16) throw new Error("Malformed encrypted payload");
  const kidLen = data[FILE_MAGIC.length];
  const kidStart = FILE_MAGIC.length + 1;
  const kidEnd = kidStart + kidLen;
  const kid = data.subarray(kidStart, kidEnd).toString("utf8");
  const ring = opts.ring ?? getDataKeyring();
  const key = ring.keys.get(kid);
  if (!key) throw new Error(`Unknown encryption key id: ${kid}`);
  const iv = data.subarray(kidEnd, kidEnd + 12);
  const tag = data.subarray(kidEnd + 12, kidEnd + 28);
  const ct = data.subarray(kidEnd + 28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}

/** إعادة تشفير مخزن مؤقت (ملف/نسخة) بالمفتاح النشط دون تغيير المحتوى */
export function reencryptBuffer(data: Buffer, aad: string, ring: Keyring = getDataKeyring()): Buffer {
  const plain = decryptBuffer(data, aad, { allowLegacyPlain: true, ring });
  return encryptBuffer(plain, aad, ring);
}

/* ───────────────────────────── تجزئات ورموز ───────────────────────────── */

/** فهرس أعمى للبحث المتساوي (مثل البريد الإلكتروني) — HMAC-SHA256 */
export function blindIndex(value: string): string {
  return crypto.createHmac("sha256", getBlindIndexKey()).update(value.trim().toLowerCase(), "utf8").digest("hex");
}

/** توقيع سجل التدقيق (HMAC-SHA256) */
export function auditHmac(data: string): string {
  return crypto.createHmac("sha256", getAuditKey()).update(data, "utf8").digest("base64url");
}

/** بصمة SHA-256 للنصوص/الرموز (للجلسات، رموز إعادة التعيين، رموز إلغاء الاشتراك) */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
