import crypto from "node:crypto";

/**
 * كلمات المرور: scrypt (ذاكرة-مكثفة) مع ملح عشوائي لكل كلمة مرور.
 * الصيغة الحالية: scrypt$N$r$p$saltHex$hashHex
 * الصيغة القديمة المدعومة للتحقق: scrypt$saltHex$hashHex (N=16384)
 * كلمات المرور لا تُشفَّر عكسيًا ولا تُسجَّل أبدًا.
 */

const CURRENT_N = 32768;
const CURRENT_R = 8;
const CURRENT_P = 1;
const KEY_LEN = 64;
const MAXMEM = 128 * 1024 * 1024;

function scryptDerive(password: string, salt: Buffer, keyLen: number, N: number, r: number, p: number): Buffer {
  return crypto.scryptSync(password, salt, keyLen, { N, r, p, maxmem: MAXMEM });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = scryptDerive(password, salt, KEY_LEN, CURRENT_N, CURRENT_R, CURRENT_P);
  return `scrypt$${CURRENT_N}$${CURRENT_R}$${CURRENT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const parts = stored.split("$");
    let N = 16384;
    let r = 8;
    let p = 1;
    let saltHex: string;
    let hashHex: string;
    if (parts.length === 3 && parts[0] === "scrypt") {
      // الصيغة القديمة
      saltHex = parts[1];
      hashHex = parts[2];
    } else if (parts.length === 6 && parts[0] === "scrypt") {
      N = Number(parts[1]);
      r = Number(parts[2]);
      p = Number(parts[3]);
      saltHex = parts[4];
      hashHex = parts[5];
      if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || N < 16384 || N > 1 << 20) return false;
    } else {
      return false;
    }
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    if (salt.length === 0 || expected.length < 16) return false;
    const derived = scryptDerive(password, salt, expected.length, N, r, p);
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** هل تحتاج التجزئة إلى ترقية للمعاملات الحالية؟ */
export function needsRehash(stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return true;
  return Number(parts[1]) < CURRENT_N || Number(parts[2]) < CURRENT_R || Number(parts[3]) < CURRENT_P;
}

let dummyHash: string | null = null;

/**
 * تحقق وهمي بنفس تكلفة التحقق الحقيقي — يُستخدم عندما لا يوجد الحساب
 * لتقليل فروق التوقيت التي تكشف وجود البريد الإلكتروني.
 */
export function verifyDummyPassword(password: string): void {
  if (!dummyHash) dummyHash = hashPassword("am-dummy-password-not-a-real-account");
  verifyPassword(password, dummyHash);
}

export interface PasswordPolicyContext {
  email?: string;
  name?: string;
}

const COMMON_PASSWORDS = [
  "password",
  "passw0rd",
  "123456",
  "123456789",
  "1234567890",
  "qwerty",
  "qwerty123",
  "111111",
  "iloveyou",
  "welcome",
  "admin",
  "administrator",
  "letmein",
  "abc123",
  "al-emara",
  "alemara",
  "elamara",
  "العمارة",
  "المختصة",
];

/** سياسة كلمة مرور قوية (الطول + تنوع الفئات + منع البيانات الشخصية/الشائعة) */
export function validatePasswordPolicy(password: string, context: PasswordPolicyContext = {}): { ok: true } | { ok: false; error: string } {
  if (typeof password !== "string" || password.length < 12) {
    return { ok: false, error: "كلمة المرور يجب ألا تقل عن 12 حرفًا." };
  }
  if (password.length > 128) {
    return { ok: false, error: "كلمة المرور طويلة جدًا (الحد 128 حرفًا)." };
  }
  const lower = password.toLowerCase();
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const classes = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (classes < 3) {
    return { ok: false, error: "استخدم 3 فئات على الأقل: حروف صغيرة، كبيرة، أرقام، رموز." };
  }
  if (/(.)\1{3,}/.test(password)) {
    return { ok: false, error: "تجنب تكرار نفس الحرف 4 مرات متتالية." };
  }
  if (COMMON_PASSWORDS.some((common) => lower.includes(common))) {
    return { ok: false, error: "كلمة المرور تحتوي على كلمة شائعة أو اسم المؤسسة — اختر كلمة أقوى." };
  }
  if (context.email) {
    const local = context.email.split("@")[0]?.toLowerCase() ?? "";
    if (local.length >= 3 && lower.includes(local)) {
      return { ok: false, error: "لا تستخدم البريد الإلكتروني داخل كلمة المرور." };
    }
  }
  if (context.name) {
    const tokens = context.name
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    if (tokens.some((t) => lower.includes(t))) {
      return { ok: false, error: "لا تستخدم اسمك داخل كلمة المرور." };
    }
  }
  const sequential = ["0123456789", "123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop"];
  if (sequential.some((seq) => lower.includes(seq))) {
    return { ok: false, error: "تجنب التسلسلات الشائعة مثل 123456789 أو abcdef." };
  }
  return { ok: true };
}

/** توليد كلمة مرور مؤقتة قوية (للإداريين عند إنشاء مستخدم) */
export function generateTempPassword(): string {
  const chunk = () => crypto.randomBytes(4).toString("base64url");
  return `Am-${chunk()}-${chunk()}-7!`;
}

/** توليد رمز استرداد عالي الإنتروبيا */
export function generateRecoveryCode(): string {
  const raw = crypto.randomBytes(5).toString("hex").toUpperCase();
  return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
}
