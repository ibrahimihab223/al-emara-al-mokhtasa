import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ArrowUpRight } from "lucide-react";
import { InnerHero, DirArrow, SectionHead, CtaBand } from "@/components/site/ui";
import { ProcessSteps } from "@/components/site/ProcessSteps";
import { Reveal } from "@/components/reveal";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { ServiceIcon } from "@/components/site/ui";
import { SITE, telLink, waLink } from "@/lib/site";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${dict.advertising.hero.title} | ${dict.brand.full}`,
    description: dict.advertising.hero.desc,
    path: "/advertising",
  });
}

const SERVICE_IMAGES: Record<string, { src: string; ar: string; en: string }> = {
  booths: { src: "/images/ad-booth.jpg", ar: "جناح معرض بتصميم عصري وإضاءة متكاملة", en: "Contemporary exhibition stand with integrated lighting" },
  signage: { src: "/images/ad-signage.jpg", ar: "حروف مجسمة مضيئة على واجهة استقبال", en: "Illuminated 3D letters on a reception wall" },
  printing: { src: "/images/ad-wrap.jpg", ar: "استيكر سيارة بألوان الهوية", en: "Branded vehicle wrap in brand colours" },
  awards: { src: "/images/ad-awards.jpg", ar: "دروع أكريليك بتشطيب ذهبي", en: "Acrylic awards with a gold finish" },
  identity: { src: "/images/ad-identity.jpg", ar: "نظام هوية بصرية متكامل", en: "A complete visual identity system" },
};

/** يطابق خيارات الخدمة في نموذج طلب عرض السعر (servicesAdv) لتفعيل التعبئة المسبقة */
const SERVICE_TO_QUOTE: Record<string, { ar: string; en: string }> = {
  booths: { ar: "بوث معرض / جناح", en: "Exhibition booth / stand" },
  signage: { ar: "حروف بارزة أو مضيئة (3D & LED)", en: "3D or illuminated signage" },
  printing: { ar: "طباعة واستيكرات", en: "Printing & wraps" },
  awards: { ar: "دروع وهدايا", en: "Awards & gifts" },
  identity: { ar: "هوية بصرية وتسويق", en: "Brand identity & marketing" },
};

export default async function AdvertisingPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);
  const t = dict.advertising;
  const isAr = locale === "ar";

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        accent={t.hero.accent}
        desc={t.hero.desc}
        image="/images/ad-booth.jpg"
        badges={t.hero.badges}
      >
        <div className="mt-8 flex animate-fade-up flex-col gap-3 sm:flex-row" style={{ animationDelay: "360ms" }}>
          <Link href={localePath(locale, "/quote?sector=advertising")} className="btn-gold px-7 py-4">
            {t.hero.primary}
            <DirArrow locale={locale} />
          </Link>
          <Link href="#services" className="btn-outline-light px-7 py-4">
            {t.hero.secondary}
          </Link>
        </div>
      </InnerHero>

      {/* الركائز */}
      <section className="relative overflow-hidden border-b border-white/[0.07] bg-ink py-12 text-ivory lg:py-16">
        <div className="wrap grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {t.pillars.map((pillar, index) => (
            <Reveal key={pillar.title} delay={index * 80}>
              <div className="flex gap-4">
                <span className="font-serif text-3xl italic leading-none text-gold" dir="ltr">
                  0{index + 1}
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-ivory sm:text-[17px]">{pillar.title}</h2>
                  <p className="mt-1.5 text-[13.5px] leading-7 text-ivory/55">{pillar.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* الخدمات */}
      <section id="services" className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
        <div className="wrap">
          <SectionHead eyebrow={t.servicesIntro.eyebrow} title={t.servicesIntro.title} accent={t.servicesIntro.accent} desc={t.servicesIntro.desc} align="center" />

          <div className="mt-16 space-y-16 lg:mt-20 lg:space-y-24">
            {t.services.map((service, index) => {
              const img = SERVICE_IMAGES[service.id];
              const quoteService = SERVICE_TO_QUOTE[service.id];
              const flipped = index % 2 === 1;
              return (
                <article key={service.id} id={service.id} className="scroll-mt-28">
                  <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-14">
                    <Reveal className={cn("lg:col-span-6", flipped && "lg:order-2")}>
                      <div className="relative">
                        <div className="relative h-[300px] overflow-hidden rounded-[32px] sm:h-[400px] lg:h-[460px]">
                          <Image
                            src={img.src}
                            alt={isAr ? img.ar : img.en}
                            fill
                            sizes="(min-width: 1024px) 50vw, 100vw"
                            className="object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" aria-hidden="true" />
                        </div>
                        <span
                          className={cn(
                            "absolute -top-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gold font-serif text-2xl italic text-ink shadow-glow",
                            isAr ? "start-4" : "start-4",
                          )}
                          dir="ltr"
                        >
                          0{index + 1}
                        </span>
                      </div>
                    </Reveal>

                    <div className={cn("lg:col-span-6", flipped && "lg:order-1")}>
                      <Reveal delay={100}>
                        <div className="flex items-center gap-4">
                          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ink text-gold">
                            <ServiceIcon name={service.icon} className="h-6 w-6" />
                          </span>
                          <div>
                            <h3 className="font-display text-[26px] font-extrabold leading-tight text-ink sm:text-[32px]">{service.title}</h3>
                            <p className="mt-1 font-serif text-xl italic text-gold-700/90" dir="ltr">
                              {service.accent}
                            </p>
                          </div>
                        </div>
                        <p className="mt-6 text-[15px] leading-9 text-ink/65 sm:text-base">{service.desc}</p>
                        <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                          {service.points.map((point) => (
                            <li key={point} className="flex items-start gap-2.5 rounded-2xl border border-ink/[0.07] bg-white px-4 py-3 text-sm leading-6 text-ink/80">
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-700">
                                <Check className="h-3 w-3" strokeWidth={3} />
                              </span>
                              {point}
                            </li>
                          ))}
                        </ul>
                        <div className="mt-7 flex flex-wrap items-center gap-4">
                          <Link
                            href={localePath(
                              locale,
                              `/quote?sector=advertising&service=${encodeURIComponent(
                                quoteService ? (isAr ? quoteService.ar : quoteService.en) : service.title,
                              )}`,
                            )}
                            className="btn-ink btn-sm"
                          >
                            {dict.common.quoteShort}
                            <DirArrow locale={locale} />
                          </Link>
                          <span className="text-xs text-ink/45">
                            {isAr ? "أو تواصل معنا مباشرة عبر واتساب" : "Or reach us directly on WhatsApp"}
                          </span>
                        </div>
                      </Reveal>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* كيف نعمل */}
      <ProcessSteps
        eyebrow={t.process.eyebrow}
        title={t.process.title}
        accent={t.process.accent}
        desc={isAr ? "أربع خطوات واضحة ننتقل بها معك من الفكرة الأولى حتى التسليم النهائي." : "Four clear steps that take you from the first idea to the final handover."}
        steps={t.process.steps}
        tone="dark"
        image={{ src: "/images/ad-booth.jpg", alt: isAr ? "جناح معرض من تنفيذنا" : "An exhibition stand" }}
      />

      {/* شريط تواصل سريع */}
      <section className="bg-bone py-12 text-ink">
        <div className="wrap flex flex-col items-center justify-between gap-5 rounded-[28px] border border-ink/[0.08] bg-white px-6 py-7 shadow-[0_30px_80px_-60px_rgba(9,9,10,0.45)] sm:flex-row sm:px-9">
          <div>
            <p className="font-display text-lg font-extrabold text-ink sm:text-xl">
              {isAr ? "تفضّل التواصل المباشر مع قطاع الدعاية والإعلان؟" : "Prefer to talk directly to our advertising team?"}
            </p>
            <p className="mt-1 text-sm text-ink/55">{isAr ? "اتصال أو واتساب خلال أوقات العمل." : "Call or WhatsApp during working hours."}</p>
          </div>
          <a href={telLink(SITE.advertising.primary.intl)} className="btn-ink shrink-0" dir="ltr">
            {SITE.advertising.primary.display}
          </a>
          <a
            href={waLink(SITE.advertising.primary.intl, dict.common.whatsappText)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#128C4B] transition hover:text-ink"
          >
            {dict.common.whatsappText}
            <DirArrow locale={locale} />
          </a>
        </div>
      </section>

      <CtaBand locale={locale} content={t.cta} />
    </>
  );
}
