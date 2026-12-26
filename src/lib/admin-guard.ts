import { redirect } from "next/navigation";
import { getSession, type SessionUser } from "./auth";
import { hasPermission, type Permission } from "./rbac";

/** حارس صفحات لوحة التحكم: جلسة + تغيير إلزامي لكلمة المرور + صلاحية (RBAC) */
export async function requirePage(
  locale: string,
  permission: Permission | null,
  opts: { next?: string; allowMustChange?: boolean } = {},
): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    const next = opts.next ?? `/${locale}/admin`;
    redirect(`/${locale}/admin/login?next=${encodeURIComponent(next)}`);
  }
  if (session.mustChangePassword && !opts.allowMustChange) {
    redirect(`/${locale}/admin/account?must=1`);
  }
  if (permission && !hasPermission(session.role, permission)) {
    redirect(`/${locale}/admin/no-access`);
  }
  return session;
}

export function safeLocale(value: FormDataEntryValue | null | undefined): "ar" | "en" {
  return value === "en" ? "en" : "ar";
}

export function fieldStr(formData: FormData, key: string, max = 2000): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function fieldBool(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "1" || value === "on" || value === "true";
}

export function fieldInt(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || !raw.trim()) return null;
  const n = Number(raw);
  return Number.isInteger(n) ? n : null;
}

export function safeAdminNext(value: string, locale: "ar" | "en", fallback: string): string {
  if (!value.startsWith(`/${locale}/admin`)) return fallback;
  if (value.includes("//") || value.includes("\\") || value.includes("..")) return fallback;
  return value;
}
