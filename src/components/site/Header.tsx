"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, LogIn, Menu, UserPlus, X, Phone } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { useI18n } from "@/components/providers";
import { localePath, otherLocale, switchLocalePath } from "@/lib/i18n";
import { SITE, telLink } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { Dictionary } from "@/lib/dictionary";

type NavKey = "home" | "metal" | "advertising" | "projects" | "about" | "contact";

const NAV_ITEMS: { key: NavKey; href: string }[] = [
  { key: "home", href: "/" },
  { key: "metal", href: "/metal-coating" },
  { key: "advertising", href: "/advertising" },
  { key: "projects", href: "/projects" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
];

export function Header() {
  const { locale, dict } = useI18n();
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const isAr = locale === "ar";
  // الصفحة الرئيسية تعرض زر "اطلب عرض سعر" مرة واحدة فقط داخل الواجهة الرئيسية
  const showQuoteCta = pathname !== localePath(locale, "/");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled((prev) => {
        const next = window.scrollY > 24;
        return prev === next ? prev : next;
      });
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) => {
    const target = localePath(locale, href);
    if (href === "/") return pathname === target;
    return pathname === target || pathname.startsWith(`${target}/`);
  };

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-500",
          scrolled || open
            ? "border-b border-white/10 bg-ink/95 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.8)]"
            : "border-b border-transparent bg-transparent",
        )}
      >
        <div className="wrap-wide flex h-[78px] items-center justify-between gap-4">
          <Logo />

          <nav aria-label={isAr ? "التنقل الرئيسي" : "Main navigation"} className="hidden items-center gap-0.5 xl:flex">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.key}
                  href={localePath(locale, item.href)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors xl:px-4",
                    active ? "text-gold" : "text-ivory/70 hover:text-ivory",
                  )}
                >
                  {dict.nav[item.key]}
                  {active && <span className="absolute inset-x-4 -bottom-[3px] h-[2px] rounded-full bg-gold" />}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <a
              href={switchLocalePath(pathname, otherLocale(locale))}
              hrefLang={otherLocale(locale)}
              aria-label={dict.common.langSwitchAria}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-xs font-bold text-ivory/85 transition hover:border-gold hover:text-gold"
            >
              <Globe className="h-3.5 w-3.5" />
              {dict.common.langSwitch}
            </a>
            <Link
              href={localePath(locale, "/admin/login")}
              aria-label={isAr ? "تسجيل الدخول للوحة التحكم" : "Admin login"}
              title={isAr ? "تسجيل الدخول" : "Admin login"}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-white/15 text-ivory/70 transition hover:border-gold hover:text-gold sm:inline-flex"
            >
              <LogIn className="h-4 w-4" />
            </Link>
            <Link
              href={localePath(locale, "/register")}
              aria-label={isAr ? "إنشاء حساب جديد" : "Create account"}
              title={isAr ? "تسجيل جديد" : "Register"}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-white/15 text-ivory/70 transition hover:border-gold hover:text-gold sm:inline-flex"
            >
              <UserPlus className="h-4 w-4" />
            </Link>
            {showQuoteCta && (
              <Link href={localePath(locale, "/quote")} className="btn-gold btn-sm hidden sm:inline-flex">
                {dict.common.quote}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={dict.nav.menuOpen}
              aria-expanded={open}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-ivory transition hover:border-gold hover:text-gold xl:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* قائمة الجوال */}
      <div
        className={cn(
          "fixed inset-0 z-[70] flex flex-col bg-ink transition-all duration-300 xl:hidden",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-hidden={!open}
      >
        <div className="wrap-wide flex h-[78px] shrink-0 items-center justify-between border-b border-white/10">
          <Logo />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={dict.nav.menuClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-ivory transition hover:border-gold hover:text-gold"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="wrap flex flex-1 flex-col justify-center gap-1 overflow-y-auto py-6">
          {NAV_ITEMS.map((item, index) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.key}
                href={localePath(locale, item.href)}
                onClick={() => setOpen(false)}
                className={cn(
                  "group flex items-center justify-between border-b border-white/[0.07] py-4 font-display text-2xl font-bold transition-colors sm:text-3xl",
                  active ? "text-gold" : "text-ivory hover:text-gold",
                )}
              >
                <span>{dict.nav[item.key]}</span>
                <span className="font-body text-xs font-semibold tracking-widest text-white/30" dir="ltr">
                  0{index + 1}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="wrap shrink-0 space-y-3 border-t border-white/10 py-6">
          {showQuoteCta && (
            <Link
              href={localePath(locale, "/quote")}
              onClick={() => setOpen(false)}
              className="btn-gold w-full"
            >
              {dict.common.quote}
            </Link>
          )}
          <a href={telLink(SITE.metal.primary.intl)} className="btn-outline-light w-full" dir="ltr">
            <Phone className="h-4 w-4" />
            {SITE.metal.primary.display}
          </a>
          <Link
            href={localePath(locale, "/admin/login")}
            onClick={() => setOpen(false)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2.5 text-xs font-semibold text-ivory/55 transition hover:border-gold/40 hover:text-gold"
          >
            <LogIn className="h-3.5 w-3.5" />
            {isAr ? "تسجيل الدخول للوحة التحكم" : "Admin login"}
          </Link>
          <Link
            href={localePath(locale, "/register")}
            onClick={() => setOpen(false)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2.5 text-xs font-semibold text-ivory/55 transition hover:border-gold/40 hover:text-gold"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {isAr ? "إنشاء حساب جديد" : "Create account"}
          </Link>
        </div>
      </div>
    </>
  );
}

export function HeaderSpacer() {
  return <div className="h-[78px]" aria-hidden="true" />;
}

export type { Dictionary };
