import crypto from "node:crypto";
import { decField } from "./crypto";
import { generateRecoveryCode, hashPassword, verifyPassword } from "./password";
import { verifyTotp } from "./totp";
import { setMfaRecoveryHashes, type AdminUserRecord } from "./db";

export interface SecondFactorResult {
  ok: boolean;
  method: "totp" | "recovery" | null;
  step?: number;
  recoveryIndex?: number;
}

/** التحقق من العامل الثاني: رمز TOTP (6 أرقام) أو رمز استرداد (XXXXX-XXXXX) */
export function verifySecondFactor(
  user: Pick<AdminUserRecord, "mfa_secret_enc" | "mfa_recovery_hashes" | "mfa_last_used_step">,
  code: string,
): SecondFactorResult {
  const clean = String(code ?? "").trim();
  const digits = clean.replace(/\s+/g, "");
  if (/^\d{6}$/.test(digits) && user.mfa_secret_enc) {
    try {
      const secret = decField(user.mfa_secret_enc, "admin_users.mfa_secret_enc");
      if (secret) {
        const result = verifyTotp(secret, digits);
        if (result.ok && result.step !== undefined) {
          // منع إعادة استخدام نفس الرمز/الخطوة الزمنية
          if (user.mfa_last_used_step !== null && user.mfa_last_used_step !== undefined && result.step <= user.mfa_last_used_step) {
            return { ok: false, method: null };
          }
          return { ok: true, method: "totp", step: result.step };
        }
      }
    } catch {
      return { ok: false, method: null };
    }
  }
  const normalized = clean.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (normalized.length === 10 && user.mfa_recovery_hashes) {
    try {
      const hashes = JSON.parse(user.mfa_recovery_hashes) as string[];
      if (Array.isArray(hashes)) {
        for (let i = 0; i < hashes.length; i += 1) {
          if (typeof hashes[i] === "string" && verifyPassword(normalized, hashes[i])) {
            return { ok: true, method: "recovery", recoveryIndex: i };
          }
        }
      }
    } catch {
      return { ok: false, method: null };
    }
  }
  return { ok: false, method: null };
}

/** استهلاك رمز استرداد (يُحذف من القائمة بعد الاستخدام) */
export function consumeRecoveryCode(user: Pick<AdminUserRecord, "id" | "mfa_recovery_hashes">, index: number): void {
  if (!user.mfa_recovery_hashes || index < 0) return;
  try {
    const hashes = JSON.parse(user.mfa_recovery_hashes) as string[];
    if (!Array.isArray(hashes) || index >= hashes.length) return;
    hashes.splice(index, 1);
    setMfaRecoveryHashes(user.id, JSON.stringify(hashes));
  } catch {
    /* ignore */
  }
}

/** توليد 10 رموز استرداد أحادية الاستخدام وتخزين تجزئاتها فقط */
export function generateRecoveryCodes(count = 10): { codes: string[]; hashesJson: string } {
  const seen = new Set<string>();
  const codes: string[] = [];
  while (codes.length < count) {
    const code = generateRecoveryCode();
    if (seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  const hashes = codes.map((code) => hashPassword(code.replace(/[^A-Za-z0-9]/g, "").toUpperCase()));
  return { codes, hashesJson: JSON.stringify(hashes) };
}

export function newTotpSecret(): string {
  // 20 بايت عشوائية بترميز base32 (160 بت كما توصي RFC 4226)
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes = crypto.randomBytes(20);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}
