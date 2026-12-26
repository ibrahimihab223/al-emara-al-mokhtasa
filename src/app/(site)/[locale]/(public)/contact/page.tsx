import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { InnerHero, DirArrow } from "@/components/site/ui";
import { ContactForm } from "@/components/site/ContactForm";
import { Reveal } from "@/components/reveal";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { SITE, telLink, waLink } from "@/lib/site";
import { getPublishedNotice } from "@/lib/db-privacy";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${dict.contactPage.hero.eyebrow} | ${dict.brand.full}`,
    description: dict.contactPage.hero.desc,
    path: "/contact",
  });
}

export default async function ContactPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);
  const t = dict.contactPage;
  const isAr = locale === "ar";
  const noticeVersion = getPublishedNotice(locale)?.version ?? getPublishedNotice("ar")?.version ?? "1.0";

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        accent={t.hero.accent}
        desc={t.hero.desc}
        image="/images/facade-hero.jpg"
      />

      <section className="relative overflow-hidden bg-bone py-16 text-ink lg:py-24">
        <div className="pointer-events-none absolute -end-24 top-24 h-96 w-96 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
        <div className="wrap relative grid gap-8 lg:grid-cols-12 lg:gap-10">
          {/* بيانات التواصل */}
          <div className="space-y-4 lg:col-span-5">
            {/* قطاع التشطيبات */}
            <Reveal>
              <div className="rounded-[26px] border border-ink/[0.08] bg-white p-5 shadow-[0_20px_60px_-55px_rgba(9,9,10,0.45)] sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-gold">
                      <Phone className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-ink sm:text-[17px]">{t.metalTitle}</h2>
                      <p className="text-xs text-ink/45">{t.callLabel}</p>
                    </div>
                  </div>
                  <Link href={localePath(locale, "/metal-coating")} className="mt-1 text-ink/35 transition hover:text-gold-700" aria-label={dict.nav.metal}>
                    <DirArrow locale={locale} />
                  </Link>
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <a href={telLink(SITE.metal.primary.intl)} className="flex items-center justify-between gap-3 rounded-2xl bg-ivory/70 px-4 py-3 transition hover:bg-gold/15" dir="ltr">
                    <span className="font-display text-lg font-extrabold tracking-wide text-ink">{SITE.metal.primary.display}</span>
                    <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold text-gold">{t.callLabel}</span>
                  </a>
                  {SITE.metal.extra.map((p) => (
                    <a key={p.intl} href={telLink(p.intl)} className="flex items-center justify-between gap-3 rounded-2xl border border-ink/[0.07] px-4 py-2.5 text-sm font-semibold text-ink/75 transition hover:border-gold-600/50 hover:text-ink" dir="ltr">
                      <span>{p.display}</span>
                      <Phone className="h-3.5 w-3.5 text-ink/35" />
                    </a>
                  ))}
                </div>
                <a
                  href={waLink(SITE.metal.primary.intl, dict.common.whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#128C4B] transition hover:text-ink"
                >
                  {t.waLabel}
                  <DirArrow locale={locale} />
                </a>
              </div>
            </Reveal>

            {/* قطاع الدعاية */}
            <Reveal delay={80}>
              <div className="rounded-[26px] border border-ink/[0.08] bg-white p-5 shadow-[0_20px_60px_-55px_rgba(9,9,10,0.45)] sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-gold">
                      <Phone className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-ink sm:text-[17px]">{t.advTitle}</h2>
                      <p className="text-xs text-ink/45">{t.callLabel}</p>
                    </div>
                  </div>
                  <Link href={localePath(locale, "/advertising")} className="mt-1 text-ink/35 transition hover:text-gold-700" aria-label={dict.nav.advertising}>
                    <DirArrow locale={locale} />
                  </Link>
                </div>
                <a href={telLink(SITE.advertising.primary.intl)} className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-ivory/70 px-4 py-3 transition hover:bg-gold/15" dir="ltr">
                  <span className="font-display text-lg font-extrabold tracking-wide text-ink">{SITE.advertising.primary.display}</span>
                  <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold text-gold">{t.callLabel}</span>
                </a>
                <a
                  href={waLink(SITE.advertising.primary.intl, dict.common.whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#128C4B] transition hover:text-ink"
                >
                  {t.waLabel}
                  <DirArrow locale={locale} />
                </a>
              </div>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-2">
              <Reveal delay={140}>
                <div className="flex h-full flex-col rounded-[26px] border border-ink/[0.08] bg-white p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold/20 text-gold-700">
                    <Mail className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-[15px] font-bold text-ink">{t.emailTitle}</h3>
                  <a href={`mailto:${SITE.email}`} className="mt-1 break-all text-sm font-semibold text-ink/70 transition hover:text-gold-700" dir="ltr">
                    {SITE.email}
                  </a>
                  <p className="mt-1 text-xs text-ink/45">{t.emailNote}</p>
                </div>
              </Reveal>
              <Reveal delay={200}>
                <div className="flex h-full flex-col rounded-[26px] border border-ink/[0.08] bg-white p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold/20 text-gold-700">
                    <Clock className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-[15px] font-bold text-ink">{t.hoursTitle}</h3>
                  <p className="mt-1 text-sm font-semibold text-ink/70">{t.hoursValue}</p>
                  <p className="mt-1 text-xs text-ink/45">{t.hoursNote}</p>
                </div>
              </Reveal>
            </div>

            <Reveal delay={240}>
              <div className="relative overflow-hidden rounded-[26px] bg-ink p-6 text-ivory">
                <div className="pointer-events-none absolute -end-12 -top-12 h-44 w-44 rounded-full bg-gold/15 blur-2xl" aria-hidden="true" />
                <div className="relative flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold text-ink">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold">{t.locationTitle}</h3>
                    <p className="text-sm text-ivory/60">{t.locationValue}</p>
                  </div>
                </div>
                <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-gold btn-sm relative mt-5">
                  {t.locationCta}
                  <DirArrow locale={locale} />
                </a>
              </div>
            </Reveal>
          </div>

          {/* النموذج */}
          <div className="lg:col-span-7">
            <Reveal delay={100}>
              <ContactForm noticeVersion={noticeVersion} />
            </Reveal>
            <p className="mt-4 text-xs leading-6 text-ink/45">{isAr ? dict.common.illustrative : dict.common.illustrative}</p>
          </div>
        </div>
      </section>
    </>
  );
}
