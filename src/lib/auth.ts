import { cookies, headers } from "next/headers";
import { hashToken, randomToken } from "./crypto";
import {
  createAuthSessionRow,
  getAdminAuthById,
  getAuthSessionByTokenHash,
  revokeAuthSessionByTokenHash,
  touchAuthSession,
  type AdminUserRecord,
} from "./db";
import { hasPermission, type Permission, type Role, isRole } from "./rbac";
import { clientIpFromHeaders, userAgentFromHeaders } from "./security";
import { getDb } from "./db";

export const SESSION_COOKIE = "am_session";
export const MFA_COOKIE = "am_mfa";
export const SESSION_IDLE_MINUTES = 30;
export const SESSION_ABSOLUTE_HOURS = 12;
export const MFA_CHALLENGE_TTL_MINUTES = 5;

const SESSION_COOKIE_MAX_AGE = SESSION_ABSOLUTE_HOURS * 60 * 60;
const IDLE_TOUCH_THRESHOLD_MS = 60_000;

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  sessionId: number;
  tokenHash: string;
}

export interface SessionMeta {
  ip: string;
  userAgent: string;
}

function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

function baseCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd(),
    path: "/",
    maxAge,
  };
}

export const sessionCookieOptions = baseCookieOptions(SESSION_COOKIE_MAX_AGE);

/** إنشاء جلسة خادم جديدة (تُخزن بصمة SHA-256 للرمز فقط) وإرجاع الرمز الخام للكوكيز */
export function createSessionForUser(user: { id: number; email: string; name: string; role: Role; must_change_password?: number; mfa_enabled?: number }, meta: SessionMeta): { token: string; sessionId: number } {
  const token = randomToken(32);
  const tokenHash = hashToken(token);
  const now = new Date();
  const idle = new Date(now.getTime() + SESSION_IDLE_MINUTES * 60_000);
  const expires = new Date(now.getTime() + SESSION_ABSOLUTE_HOURS * 60 * 60_000);
  const sessionId = createAuthSessionRow({
    tokenHash,
    userId: user.id,
    now: now.toISOString(),
    idleExpiresAt: idle.toISOString(),
    expiresAt: expires.toISOString(),
    ip: meta.ip || null,
    userAgent: meta.userAgent || null,
  });
  return { token, sessionId };
}

/** حل رمز الجلسة إلى مستخدم نشط مع فحص الإبطال والمهل الزمنية وتحديث آخر نشاط */
export function resolveSessionToken(token: string | undefined | null): SessionUser | null {
  try {
    return resolveSessionTokenUnsafe(token);
  } catch {
    // قاعدة البيانات/الأسرار غير متاحة (Serverless) — نفشل مغلقًا: لا جلسة
    return null;
  }
}

function resolveSessionTokenUnsafe(token: string | undefined | null): SessionUser | null {
  if (!token || token.length < 20) return null;
  const tokenHash = hashToken(token);
  const row = getAuthSessionByTokenHash(tokenHash);
  if (!row) return null;
  const now = new Date();
  const nowMs = now.getTime();
  if (row.revoked_at) return null;
  if (Date.parse(row.expires_at) <= nowMs || Date.parse(row.idle_expires_at) <= nowMs) return null;

  const user = getAdminAuthById(row.user_id);
  if (!user || !user.is_active) {
    // المستخدم معطل/محذوف: إبطال الجلسة فورًا
    revokeAuthSessionByTokenHash(tokenHash, "user_inactive");
    return null;
  }
  if (!isRole(user.role)) return null;

  if (nowMs - Date.parse(row.last_seen_at) > IDLE_TOUCH_THRESHOLD_MS) {
    const nextIdle = Math.min(nowMs + SESSION_IDLE_MINUTES * 60_000, Date.parse(row.expires_at));
    touchAuthSession(row.id, now.toISOString(), new Date(nextIdle).toISOString());
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    mustChangePassword: Boolean(user.must_change_password),
    mfaEnabled: Boolean(user.mfa_enabled),
    sessionId: row.id,
    tokenHash,
  };
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return resolveSessionToken(store.get(SESSION_COOKIE)?.value);
}

export function sessionCan(session: SessionUser | null | undefined, permission: Permission): boolean {
  if (!session) return false;
  return hasPermission(session.role, permission);
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions);
}

export async function clearAuthCookies(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(MFA_COOKIE);
}

export async function destroyCurrentSession(reason: string): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const session = resolveSessionToken(token);
  if (session) revokeAuthSessionByTokenHash(session.tokenHash, reason);
  return session;
}

export async function metaFromHeaders(): Promise<SessionMeta> {
  const h = await headers();
  return { ip: clientIpFromHeaders(h), userAgent: userAgentFromHeaders(h) };
}

/* ───────────────────────────── تحدي MFA بعد كلمة المرور ───────────────────────────── */

export interface MfaChallengeRow {
  id: number;
  token_hash: string;
  user_id: number;
  attempts: number;
  created_at: string;
  expires_at: string;
  consumed_at: string | null;
}

export function createMfaChallenge(userId: number): { token: string; cookieOptions: ReturnType<typeof baseCookieOptions> } {
  const token = randomToken(32);
  const now = new Date();
  const expires = new Date(now.getTime() + MFA_CHALLENGE_TTL_MINUTES * 60_000);
  getDb()
    .prepare("INSERT INTO mfa_challenges (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(hashToken(token), userId, now.toISOString(), expires.toISOString());
  return { token, cookieOptions: baseCookieOptions(MFA_CHALLENGE_TTL_MINUTES * 60) };
}

export async function getMfaChallenge(): Promise<{ challenge: MfaChallengeRow; user: AdminUserRecord } | null> {
  const store = await cookies();
  const token = store.get(MFA_COOKIE)?.value;
  if (!token) return null;
  const row = getDb().prepare("SELECT * FROM mfa_challenges WHERE token_hash = ?").get(hashToken(token)) as unknown as MfaChallengeRow | undefined;
  if (!row || row.consumed_at) return null;
  if (Date.parse(row.expires_at) <= Date.now()) return null;
  const user = getAdminAuthById(row.user_id);
  if (!user || !user.is_active) return null;
  return { challenge: row, user };
}

export async function getMfaChallengeFromToken(token: string | undefined): Promise<{ challenge: MfaChallengeRow; user: AdminUserRecord } | null> {
  if (!token) return null;
  const row = getDb().prepare("SELECT * FROM mfa_challenges WHERE token_hash = ?").get(hashToken(token)) as unknown as MfaChallengeRow | undefined;
  if (!row || row.consumed_at || Date.parse(row.expires_at) <= Date.now()) return null;
  const user = getAdminAuthById(row.user_id);
  if (!user || !user.is_active) return null;
  return { challenge: row, user };
}

export function registerMfaChallengeFailure(challengeId: number): number {
  const db = getDb();
  db.prepare("UPDATE mfa_challenges SET attempts = attempts + 1 WHERE id = ?").run(challengeId);
  const row = db.prepare("SELECT attempts FROM mfa_challenges WHERE id = ?").get(challengeId) as { attempts: number } | undefined;
  const attempts = Number(row?.attempts ?? 0);
  if (attempts >= 5) db.prepare("UPDATE mfa_challenges SET consumed_at = ? WHERE id = ?").run(new Date().toISOString(), challengeId);
  return attempts;
}

export function consumeMfaChallenge(challengeId: number): void {
  getDb().prepare("UPDATE mfa_challenges SET consumed_at = ? WHERE id = ?").run(new Date().toISOString(), challengeId);
}

/** تنظيف الجلسات/التحديات منتهية الصلاحية (يُستدعى دوريًا) */
export function cleanupExpiredSecurityRows(): void {
  const db = getDb();
  const now = Date.now();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  db.prepare("DELETE FROM mfa_challenges WHERE expires_at < ? OR consumed_at < ?").run(new Date(now).toISOString(), dayAgo);
  db.prepare("DELETE FROM rate_limits WHERE window_start < ?").run(now - 24 * 60 * 60 * 1000);
}
