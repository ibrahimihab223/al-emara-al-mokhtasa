import crypto from "node:crypto";

/**
 * TOTP (RFC 6238) — تطبيق محلي بلا اعتماد خارجي:
 * HMAC-SHA1، 6 أرقام، خطوة 30 ثانية، نافذة سماح ±1 خطوة.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const idx = ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function totpCode(secretBase32: string, step: number): string {
  const key = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = crypto.createHmac("sha1", key).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) | ((digest[offset + 1] & 0xff) << 16) | ((digest[offset + 2] & 0xff) << 8) | (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function currentTotpStep(now = Date.now()): number {
  return Math.floor(now / 30_000);
}

/** يتحقق من رمز TOTP ويعيد رقم الخطوة الزمنية عند النجاح (لمنع إعادة الاستخدام) */
export function verifyTotp(secretBase32: string, code: string, opts: { window?: number; now?: number } = {}): { ok: boolean; step?: number } {
  const clean = String(code ?? "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return { ok: false };
  const win = opts.window ?? 1;
  const current = currentTotpStep(opts.now ?? Date.now());
  for (let offset = -win; offset <= win; offset += 1) {
    const step = current + offset;
    if (step < 0) continue;
    const expected = totpCode(secretBase32, step);
    const a = Buffer.from(clean);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return { ok: true, step };
  }
  return { ok: false };
}

export function totpAuthUri(opts: { secret: string; email: string; issuer?: string }): string {
  const issuer = opts.issuer ?? "Al Emara Al Mokhtasa";
  const label = encodeURIComponent(`${issuer}:${opts.email}`);
  const params = new URLSearchParams({ secret: opts.secret, issuer, algorithm: "SHA1", digits: "6", period: "30" });
  return `otpauth://totp/${label}?${params.toString()}`;
}
