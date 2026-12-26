import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, MapPin } from "lucide-react";
import { InnerHero, DirArrow, SectionHead, CtaBand } from "@/components/site/ui";
import { Reveal } from "@/components/reveal";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { SITE, telLink } from "@/lib/site";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${dict.about.hero.eyebrow} | ${dict.brand.full}`,
    description: dict.about.hero.desc,
    path: "/about",
  });
}

export default async function AboutPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);
  const t = dict.about;
  const isAr = locale === "ar";

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        accent={t.hero.accent}
        desc={t.hero.desc}
        image="/images/facade-hero.jpg"
        badges={isAr ? ["الدمام، السعودية", "قطاعان متكاملان", "معيار جودة واحد"] : ["Dammam, Saudi Arabia", "Two integrated sectors", "One quality standard"]}
      />

      {/* القصة */}
      <section className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
        <div className="wrap">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
            <Reveal className="lg:col-span-5">
              <div className="relative">
                <div className="relative h-[420px] overflow-hidden rounded-[32px] sm:h-[520px]">
                  <Image
                    src="/images/coating-line.jpg"
                    alt={isAr ? "خط الطلاء بالبودرة في المصنع" : "Powder coating line at the factory"}
                    fill
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" aria-hidden="true" />
                </div>
                <div className="absolute -bottom-8 end-5 hidden w-64 rounded-3xl border border-ink/[0.08] bg-white p-5 shadow-lift sm:block">
                  <p className="font-serif text-3xl italic leading-none text-gold-600" dir="ltr">
                    01 / 02
                  </p>
                  <p className="mt-2 font-display text-sm font-bold text-ink">{dict.brand.tagline}</p>
                  <p className="mt-1 text-xs leading-6 text-ink/55">{dict.footer.location}</p>
                </div>
                <div className="absolute -start-3 -top-3 hidden h-28 w-28 rounded-tl-[28px] border-s-2 border-t-2 border-gold sm:block" aria-hidden="true" />
              </div>
            </Reveal>

            <div className="lg:col-span-7">
              <SectionHead eyebrow={t.story.eyebrow} title={t.story.title} accent={t.story.accent} />
              <div className="mt-7 space-y-5 text-[15px] leading-9 text-ink/65 sm:text-base">
                <p>{t.story.p1}</p>
                <p>{t.story.p2}</p>
                <p>{t.story.p3}</p>
              </div>

              <div className="mt-9 grid gap-4 sm:grid-cols-2">
                <div className="rounded-3xl bg-ink p-6 text-ivory">
                  <p className="text-xs font-bold tracking-wide text-gold-300">{t.visionTitle}</p>
                  <p className="mt-3 text-[15px] leading-8 text-ivory/80">{t.vision}</p>
                </div>
                <div className="rounded-3xl border border-ink/10 bg-white p-6">
                  <p className="text-xs font-bold tracking-wide text-gold-700">{t.missionTitle}</p>
                  <p className="mt-3 text-[15px] leading-8 text-ink/70">{t.mission}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* القيم */}
      <section className="relative overflow-hidden bg-ink py-20 text-ivory lg:py-28">
        <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="wrap relative">
          <SectionHead eyebrow={t.valuesAccent} title={t.valuesTitle} accent={t.valuesAccent} tone="dark" />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {t.values.map((value, index) => (
              <Reveal key={value.title} delay={index * 90} className="h-full">
                <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-6 transition-all duration-500 hover:-translate-y-1 hover:border-gold/40 hover:bg-white/[0.05] sm:p-7">
                  <span className="font-serif text-[44px] italic leading-none text-gold/90" dir="ltr">
                    0{index + 1}
                  </span>
                  <h3 className="mt-5 font-display text-lg font-bold text-ivory sm:text-xl">{value.title}</h3>
                  <p className="mt-2.5 text-sm leading-8 text-ivory/60">{value.desc}</p>
                  <span className="mt-auto block h-px w-10 bg-gold pt-0 transition-all duration-500 group-hover:w-20" aria-hidden="true" />
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* القطاعان */}
      <section className="relative overflow-hidden bg-bone py-20 text-ink lg:py-28">
        <div className="wrap">
          <SectionHead eyebrow={t.sectorsAccent} title={t.sectorsTitle} accent={t.sectorsAccent} align="center" />
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            {[
              {
                num: "01",
                href: "/metal-coating",
                image: "/images/tubes-stack.jpg",
                title: dict.home.sectors.metal.title,
                sub: dict.home.sectors.metal.sub,
                desc: dict.home.sectors.metal.desc,
                points: dict.home.sectors.metal.points,
                cta: dict.home.sectors.metal.cta,
                alt: isAr ? "قطاعات ألومنيوم مطلية" : "Coated aluminium profiles",
              },
              {
                num: "02",
                href: "/advertising",
                image: "/images/ad-booth.jpg",
                title: dict.home.sectors.adv.title,
                sub: dict.home.sectors.adv.sub,
                desc: dict.home.sectors.adv.desc,
                points: dict.home.sectors.adv.points,
                cta: dict.home.sectors.adv.cta,
                alt: isAr ? "جناح معرض" : "Exhibition stand",
              },
            ].map((card, index) => (
              <Reveal key={card.num} delay={index * 110} className="h-full">
                <article className="group flex h-full flex-col overflow-hidden rounded-[30px] border border-ink/[0.08] bg-white shadow-[0_30px_80px_-60px_rgba(9,9,10,0.45)] transition-all duration-500 hover:-translate-y-1 hover:border-gold/50 hover:shadow-card">
                  <div className="relative h-56 overflow-hidden sm:h-64">
                    <Image src={card.image} alt={card.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover transition-transform duration-[1500ms] group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" aria-hidden="true" />
                    <span className="absolute bottom-4 start-5 font-serif text-[46px] italic leading-none text-gold-300" dir="ltr">
                      {card.num}
                    </span>
                    <span className="absolute end-5 top-5 chip border-white/20 bg-ink/50 text-[11px] text-ivory/90 backdrop-blur-md">{card.sub}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-6 sm:p-8">
                    <h3 className="font-display text-2xl font-extrabold text-ink sm:text-[28px]">{card.title}</h3>
                    <p className="mt-3 text-[15px] leading-8 text-ink/60">{card.desc}</p>
                    <ul className="mt-5 space-y-2.5">
                      {card.points.map((point) => (
                        <li key={point} className="flex items-center gap-2.5 text-sm text-ink/80">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/25 text-gold-700">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                          {point}
                        </li>
                      ))}
                    </ul>
                    <Link href={localePath(locale, card.href)} className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-gold-700 transition-colors hover:text-ink">
                      {card.cta}
                      <DirArrow locale={locale} />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* الموقع */}
      <section className="relative overflow-hidden bg-ink py-20 text-ivory lg:py-24">
        <div className="gold-line absolute inset-x-0 top-0 h-px" aria-hidden="true" />
        <div className="wrap">
          <div className="grid items-center gap-10 rounded-[32px] border border-white/10 bg-white/[0.03] p-7 sm:p-10 lg:grid-cols-12 lg:p-12">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-ink">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-gold-300">{t.locationTitle}</p>
                  <h2 className="font-display text-2xl font-extrabold text-ivory sm:text-3xl">{dict.footer.location}</h2>
                </div>
              </div>
              <p className="mt-5 max-w-2xl text-[15px] leading-9 text-ivory/65">{t.locationDesc}</p>
              <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-gold mt-7">
                {t.locationCta}
                <DirArrow locale={locale} />
              </a>
            </div>
            <div className="lg:col-span-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-ink/50 p-4">
                  <p className="text-[11px] font-semibold text-ivory/40">{dict.footer.metalDept}</p>
                  <p className="mt-1 font-display text-lg font-bold text-ivory" dir="ltr">{SITE.metal.primary.display}</p>
                  <a href={telLink(SITE.metal.primary.intl)} className="flex items-center justify-between gap-3 rounded-2xl bg-ivory/70 px-4 py-3 transition hover:bg-gold/15" dir="ltr">
                    <span className="font-display text-lg font-extrabold tracking-wide text-ink">{SITE.metal.primary.display}</span>
                    <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold text-gold">{dict.contactPage.callLabel}</span>
                  </a>
                </div>
                <div className="rounded-2xl border border-white/10 bg-ink/50 p-4">
                  <p className="text-[11px] font-semibold text-ivory/40">{dict.footer.advDept}</p>
                  <p className="mt-1 font-display text-lg font-bold text-ivory" dir="ltr">{SITE.advertising.primary.display}</p>
                  <a href={telLink(SITE.advertising.primary.intl)} className="flex items-center justify-between gap-3 rounded-2xl bg-ivory/70 px-4 py-3 transition hover:bg-gold/15" dir="ltr">
                    <span className="font-display text-lg font-extrabold tracking-wide text-ink">{SITE.advertising.primary.display}</span>
                    <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold text-gold">{dict.contactPage.callLabel}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CtaBand locale={locale} content={dict.home.cta} />
    </>
  );
}
