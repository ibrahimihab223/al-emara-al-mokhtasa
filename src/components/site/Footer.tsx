"use client";

import Link from "next/link";
import { Phone, MapPin, Mail, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { useI18n } from "@/components/providers";
import { localePath } from "@/lib/i18n";
import { SITE, telLink } from "@/lib/site";

export function Footer() {
  const { locale, dict } = useI18n();
  const year = new Date().getFullYear();

  const metalLinks = [
    { label: dict.footer.metalLinks[0], href: "/metal-coating#powder" },
    { label: dict.footer.metalLinks[1], href: "/metal-coating#wood" },
    { label: dict.footer.metalLinks[2], href: "/metal-coating#tones" },
    { label: dict.footer.metalLinks[3], href: "/metal-coating#applications" },
    { label: dict.footer.metalLinks[4], href: "/metal-coating#process" },
  ];
  const advLinks = [
    { label: dict.footer.advLinks[0], href: "/advertising#booths" },
    { label: dict.footer.advLinks[1], href: "/advertising#signage" },
    { label: dict.footer.advLinks[2], href: "/advertising#printing" },
    { label: dict.footer.advLinks[3], href: "/advertising#awards" },
    { label: dict.footer.advLinks[4], href: "/advertising#identity" },
  ];
  const quickLinks = [
    { label: dict.nav.home, href: "/" },
    { label: dict.nav.metal, href: "/metal-coating" },
    { label: dict.nav.advertising, href: "/advertising" },
    { label: dict.nav.projects, href: "/projects" },
    { label: dict.nav.about, href: "/about" },
    { label: dict.nav.quote, href: "/quote" },
    { label: dict.nav.contact, href: "/contact" },
  ];

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-ink">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      <div className="pointer-events-none absolute -bottom-10 start-1/2 -translate-x-1/2 select-none whitespace-nowrap font-display text-[18vw] font-extrabold leading-none text-white/[0.025] rtl:translate-x-1/2">
        {dict.brand.name}
      </div>

      <div className="wrap relative pb-10 pt-16 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          {/* الهوية */}
          <div className="lg:col-span-4">
            <Logo />
            <p className="mt-5 max-w-sm text-[15px] leading-8 text-ivory/60">{dict.footer.blurb}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="chip border-gold/25 bg-gold/10 text-gold-300">Dammam</span>
              <span className="chip border-white/10 bg-white/[0.04] text-ivory/65">{dict.footer.madeIn}</span>
            </div>
          </div>

          {/* روابط سريعة */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-sm font-bold text-ivory">{dict.footer.quickTitle}</h3>
            <ul className="mt-5 space-y-3">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={localePath(locale, link.href)}
                    className="text-sm text-ivory/60 transition-colors hover:text-gold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* قطاعاتنا */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-bold text-ivory">{dict.footer.sectorsTitle}</h3>
            <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 lg:gap-5">
              <ul className="space-y-2.5">
                {metalLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={localePath(locale, link.href)}
                      className="text-sm text-ivory/60 transition-colors hover:text-gold"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="space-y-2.5">
                {advLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={localePath(locale, link.href)}
                      className="text-sm text-ivory/60 transition-colors hover:text-gold"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* تواصل */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-bold text-ivory">{dict.footer.contactTitle}</h3>
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
                <p className="text-xs font-semibold text-gold-300">{dict.footer.metalDept}</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  <a
                    href={telLink(SITE.metal.primary.intl)}
                    dir="ltr"
                    className="inline-flex items-center gap-2 text-start font-display text-lg font-bold text-ivory transition hover:text-gold"
                  >
                    <Phone className="h-4 w-4 text-gold" />
                    {SITE.metal.primary.display}
                  </a>
                  {SITE.metal.extra.map((p) => (
                    <a
                      key={p.intl}
                      href={telLink(p.intl)}
                      dir="ltr"
                      className="inline-flex items-center gap-2 text-start text-sm text-ivory/60 transition hover:text-gold"
                    >
                      <Phone className="h-3.5 w-3.5 text-ivory/35" />
                      {p.display}
                    </a>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
                <p className="text-xs font-semibold text-gold-300">{dict.footer.advDept}</p>
                <a
                  href={telLink(SITE.advertising.primary.intl)}
                  dir="ltr"
                  className="mt-2 inline-flex items-center gap-2 text-start font-display text-lg font-bold text-ivory transition hover:text-gold"
                >
                  <Phone className="h-4 w-4 text-gold" />
                  {SITE.advertising.primary.display}
                </a>
              </div>

              <ul className="space-y-2.5 pt-1 text-sm text-ivory/65">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{locale === "ar" ? "الدمام، المملكة العربية السعودية" : "Dammam, Saudi Arabia"}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <a href={`mailto:${SITE.email}`} className="transition hover:text-gold" dir="ltr">
                    {SITE.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-ivory/40 sm:flex-row">
          <p>
            © {year} {dict.brand.full} — {dict.footer.rights}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href={localePath(locale, "/privacy")} className="inline-flex items-center gap-1 transition hover:text-gold">
              {locale === "ar" ? "إشعار الخصوصية" : "Privacy Notice"}
            </Link>
            <Link href={localePath(locale, "/privacy/request")} className="inline-flex items-center gap-1 transition hover:text-gold">
              {locale === "ar" ? "طلبات البيانات الشخصية" : "Data Requests"}
            </Link>
            <Link href={localePath(locale, "/quote")} className="inline-flex items-center gap-1 transition hover:text-gold">
              {dict.nav.quote}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link href={localePath(locale, "/admin")} className="transition hover:text-gold">
              {dict.footer.admin}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
