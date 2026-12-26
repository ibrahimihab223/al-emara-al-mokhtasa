import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink, LogOut, ShieldCheck, UserCog, Settings, FileText, Folder } from "lucide-react";
import { logoutAction } from "@/app/(site)/[locale]/admin/actions";
import { LogoMark } from "@/components/site/Logo";
import { hasPermission, ROLE_LABELS_AR, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export type AdminNavKey = "quotes" | "messages" | "account" | "users" | "audit" | "security" | "privacy" | "mail" | "settings" | "content" | "projects" | "none";

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    new: { label: "جديد", cls: "border-gold/35 bg-gold/15 text-gold-300" },
    review: { label: "قيد المراجعة", cls: "border-sky-400/30 bg-sky-500/15 text-sky-300" },
    quoted: { label: "تم التسعير", cls: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300" },
    closed: { label: "مغلق", cls: "border-white/15 bg-white/[0.06] text-ivory/55" },
    read: { label: "مقروءة", cls: "border-white/15 bg-white/[0.06] text-ivory/55" },
    unread: { label: "غير مقروءة", cls: "border-gold/35 bg-gold/15 text-gold-300" },
  };
  const item = map[status] ?? map.new;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold", item.cls)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {item.label}
    </span>
  );
}

export function sectorLabel(sector: string): string {
  return sector === "metal" ? "التشطيبات المعمارية" : "الدعاية والإعلان";
}

export function AdminShell({
  locale,
  userName,
  role = "super_admin",
  active,
  unread = 0,
  newCount = 0,
  openAlerts = 0,
  children,
}: {
  locale: string;
  userName: string;
  role?: Role;
  active: AdminNavKey;
  unread?: number;
  newCount?: number;
  openAlerts?: number;
  children: ReactNode;
}) {
  const base = `/${locale}/admin`;
  const items: { key: AdminNavKey; href: string; label: string; icon?: React.ElementType; badge?: number; show: boolean }[] = [
    { key: "quotes", href: base, label: "الطلبات", badge: newCount, show: hasPermission(role, "quotes:view") },
    { key: "messages", href: `${base}?tab=messages`, label: "الرسائل", badge: unread, show: hasPermission(role, "messages:view") },
    { key: "security", href: `${base}/security`, label: "الأمان والنسخ", badge: openAlerts, show: hasPermission(role, "security:view") },
    { key: "audit", href: `${base}/audit`, label: "التدقيق", show: hasPermission(role, "audit:view") },
    { key: "users", href: `${base}/users`, label: "المستخدمون", show: hasPermission(role, "users:manage") },
    { key: "mail", href: `${base}/mail`, label: "البريد الرسمي", show: hasPermission(role, "users:manage") },
    { key: "privacy", href: `${base}/privacy`, label: "الخصوصية (PDPL)", show: hasPermission(role, "privacy:view") },
    { key: "settings", href: `${base}/settings`, label: "إعدادات الموقع", icon: Settings, show: hasPermission(role, "users:manage") },
    { key: "content", href: `${base}/content`, label: "محتوى الصفحات", icon: FileText, show: hasPermission(role, "users:manage") },
    { key: "projects", href: `${base}/projects`, label: "المشاريع", icon: Folder, show: hasPermission(role, "users:manage") },
    { key: "account", href: `${base}/account`, label: "حسابي", show: true },
  ];

  const navLink = (item: (typeof items)[number], compact = false) => (
    <Link
      key={item.key}
      href={item.href}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold transition-colors",
        compact ? "px-3 py-1.5 text-xs" : "px-3.5 py-2 text-[13px]",
        active === item.key ? "bg-gold text-ink" : "text-ivory/65 hover:bg-white/[0.06] hover:text-ivory",
      )}
    >
      {item.icon ? <item.icon className="h-4 w-4" /> : null}
      {item.label}
      {item.badge ? (
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
            active === item.key ? "bg-ink text-gold" : item.key === "security" ? "bg-red-500/25 text-red-200" : "bg-gold/20 text-gold-300",
          )}
        >
          {item.badge}
        </span>
      ) : null}
    </Link>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0c0d0f]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] w-full max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href={hasPermission(role, "quotes:view") ? base : `${base}/account`} className="flex shrink-0 items-center gap-3">
            <LogoMark className="h-9 w-9" />
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-extrabold text-ivory">لوحة التحكم</span>
              <span className="block text-[10px] font-semibold text-ivory/40">مؤسسة العمارة المختصة</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 overflow-x-auto lg:flex">{items.filter((i) => i.show).map((i) => navLink(i))}</nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/${locale}`}
              className="hidden items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-xs font-semibold text-ivory/70 transition hover:border-gold hover:text-gold md:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              الموقع
            </Link>
            <Link
              href={`${base}/account`}
              className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-ivory/75 transition hover:border-gold/50 sm:inline-flex"
              title="إعدادات الحساب والأمان"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-gold" />
              <span>{userName}</span>
              <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] text-ivory/60">{ROLE_LABELS_AR[role]}</span>
            </Link>
            <form action={logoutAction}>
              <input type="hidden" name="locale" value={locale} />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-xs font-semibold text-ivory/70 transition hover:border-red-400/50 hover:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                خروج
              </button>
            </form>
          </div>
        </div>

        {/* تنقل الشاشات المتوسطة والصغيرة */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-white/[0.06] px-4 py-2 lg:hidden">
          {items.filter((i) => i.show).map((i) => navLink(i, true))}
          <span className="ms-auto inline-flex shrink-0 items-center gap-1 text-[11px] text-ivory/40 sm:hidden">
            <UserCog className="h-3 w-3" />
            {ROLE_LABELS_AR[role]}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-6 lg:py-10">{children}</main>
    </div>
  );
}
