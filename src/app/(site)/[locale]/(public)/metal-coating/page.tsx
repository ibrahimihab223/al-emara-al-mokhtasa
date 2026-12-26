import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Check, FileText, Ruler, Palette, MapPin, Truck } from "lucide-react";
import { InnerHero, DirArrow, SectionHead, IllustrativeNote, CtaBand } from "@/components/site/ui";
import { ProcessSteps } from "@/components/site/ProcessSteps";
import { Reveal } from "@/components/reveal";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { WOOD_FINISHES } from "@/lib/finishes";
import { SITE, telLink } from "@/lib/site";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${dict.metal.hero.title} | ${dict.brand.full}`,
    description: dict.metal.hero.desc,
    path: "/metal-coating",
  });
}

const APP_IMAGES: Record<string, string> = {
  fins: "/images/app-fins.jpg",
  doors: "/images/app-doors.jpg",
  windows: "/images/app-windows.jpg",
  pergolas: "/images/app-pergolas.jpg",
};

const QUOTE_ICONS = [FileText, Ruler, Palette, MapPin, Truck];

export default async function MetalCoatingPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);
  const t = dict.metal;
  const isAr = locale === "ar";
  const apps = dict.home.applications.items;

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        accent={t.hero.accent}
        desc={t.hero.desc}
        image="/images/aluminum-profiles.jpg"
        badges={t.hero.badges}
      >
        <div className="mt-8 flex animate-fade-up flex-col gap-3 sm:flex-row" style={{ animationDelay: "360ms" }}>
          <Link href={localePath(locale, "/quote?sector=metal")} className="btn-gold px-7 py-4">
            {t.hero.primary}
            <DirArrow locale={locale} />
          </Link>
          <Link href="#quote-requirements" className="btn-outline-light px-7 py-4">
            {t.hero.secondary}
          </Link>
        </div>
      </InnerHero>

      {/* عن المصنع */}
      <section className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
        <div className="wrap">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            <Reveal className="lg:col-span-6">
              <div className="relative">
                <div className="relative h-[340px] overflow-hidden rounded-[32px] sm:h-[440px]">
                  <Image
                    src="/images/tubes-stack.jpg"
                    alt={isAr ? "قطاعات ألومنيوم مطلية بألوان موحدة وتشطيبات خشابية" : "Aluminium profiles in solid colours and wood-grain finishes"}
                    fill
                    sizes="(min-width: 1024px) 45vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="absolute -bottom-7 end-5 hidden w-60 overflow-hidden rounded-3xl border-4 border-ivory shadow-lift sm:block">
                  <div className="relative h-40">
                    <Image src="/images/wood-slats.jpg" alt={isAr ? "شرائح بتشطيب خشابي" : "Wood-grain slats"} fill sizes="240px" className="object-cover" />
                  </div>
                </div>
                <div className="absolute -start-3 -top-3 hidden h-24 w-24 rounded-tl-[28px] border-s-2 border-t-2 border-gold sm:block" aria-hidden="true" />
              </div>
            </Reveal>

            <div className="lg:col-span-6">
              <SectionHead eyebrow={t.about.eyebrow} title={t.about.title} accent={t.about.accent} desc={t.about.desc} />
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {t.about.points.map((point) => (
                  <div key={point.title} className="rounded-2xl border border-ink/[0.08] bg-white p-4 shadow-[0_20px_50px_-45px_rgba(9,9,10,0.4)]">
                    <h3 className="font-display text-[15px] font-bold text-ink">{point.title}</h3>
                    <p className="mt-1.5 text-[13px] leading-6 text-ink/55">{point.desc}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-ink p-5 text-ivory">
                  <p className="text-xs font-bold text-gold-300">{t.about.visionTitle}</p>
                  <p className="mt-2.5 text-[15px] leading-8 text-ivory/80">{t.about.vision}</p>
                </div>
                <div className="rounded-2xl border border-ink/10 bg-white p-5">
                  <p className="text-xs font-bold text-gold-700">{t.about.missionTitle}</p>
                  <p className="mt-2.5 text-[15px] leading-8 text-ink/70">{t.about.mission}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ألوان موحدة */}
      <section id="powder" className="relative overflow-hidden bg-ink py-20 text-ivory lg:py-28">
        <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="wrap relative">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            <div className="lg:col-span-6">
              <SectionHead eyebrow={t.powder.eyebrow} title={t.powder.title} accent={t.powder.accent} tone="dark" />
              <p className="mt-6 text-[15px] leading-9 text-ivory/70 sm:text-base">{t.powder.desc1}</p>
              <p className="mt-4 text-[15px] leading-9 text-ivory/60 sm:text-base">{t.powder.desc2}</p>
              <div className="mt-7 flex flex-wrap gap-2">
                {t.powder.chips.map((chip) => (
                  <span key={chip} className="chip-dark">
                    <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                    {chip}
                  </span>
                ))}
              </div>
              {/* عينات ألوان موحدة */}
              <div className="mt-9 grid grid-cols-4 gap-3 sm:max-w-md">
                {[
                  { c: "#23262B", ar: "فحمي", en: "Charcoal" },
                  { c: "#F2B300", ar: "أصفر إشارة", en: "Signal" },
                  { c: "#C6AE8B", ar: "رملي", en: "Sand" },
                  { c: "#14503F", ar: "أخضر", en: "Green" },
                ].map((s) => (
                  <div key={s.en} className="rounded-2xl border border-white/10 bg-white/[0.03] p-2">
                    <div
                      className="aspect-square rounded-xl border border-white/10 shadow-inner"
                      style={{ backgroundImage: "linear-gradient(140deg, rgba(255,255,255,.28), rgba(255,255,255,0) 45%, rgba(0,0,0,.3))", backgroundColor: s.c }}
                    />
                    <p className="mt-2 truncate px-0.5 text-[11px] font-semibold text-ivory/70">{isAr ? s.ar : s.en}</p>
                  </div>
                ))}
              </div>
              <IllustrativeNote tone="dark" className="mt-4">
                {dict.common.illustrative}
              </IllustrativeNote>
            </div>

            <Reveal delay={120} className="lg:col-span-6">
              <div className="relative">
                <div className="relative h-[360px] overflow-hidden rounded-[32px] border border-white/10 sm:h-[480px]">
                  <Image
                    src="/images/powder-spray.jpg"
                    alt={isAr ? "رش البودرة الكهروستاتيكية على قطاعات الألومنيوم" : "Electrostatic powder spraying on aluminium profiles"}
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" aria-hidden="true" />
                  <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-ink/60 px-4 py-3 backdrop-blur-md">
                    <span className="text-sm font-semibold text-ivory">
                      {isAr ? "بودرة جافة • تثبيت حراري في الفرن" : "Dry powder • Oven heat-curing"}
                    </span>
                    <span className="font-serif text-lg italic text-gold-300" dir="ltr">
                      Electrostatic · 180–200°C
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* الطلاء الخشابي */}
      <section id="wood" className="relative overflow-hidden bg-bone py-20 text-ink lg:py-28">
        <div className="wrap">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            <Reveal className="lg:col-span-6 lg:order-2">
              <div className="relative">
                <div className="relative h-[360px] overflow-hidden rounded-[32px] sm:h-[460px]">
                  <Image
                    src="/images/wood-tubes.jpg"
                    alt={isAr ? "قطاعات ألومنيوم بتشطيب خشابي" : "Wood-grain aluminium profiles"}
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="absolute -bottom-6 start-5 hidden w-56 -rotate-2 overflow-hidden rounded-2xl border-4 border-bone shadow-lift sm:block">
                  <div className="relative h-36">
                    <Image src="/images/wood-slats.jpg" alt={isAr ? "تفاصيل العرق الخشابي" : "Wood grain detail"} fill sizes="224px" className="object-cover" />
                  </div>
                </div>
              </div>
            </Reveal>

            <div className="lg:col-span-6 lg:order-1">
              <SectionHead eyebrow={t.wood.eyebrow} title={t.wood.title} accent={t.wood.accent} desc={t.wood.desc1} />
              <p className="mt-4 text-[15px] leading-9 text-ink/65 sm:text-base">{t.wood.desc2}</p>
              <div className="mt-7 flex flex-wrap gap-2">
                {t.wood.chips.map((chip) => (
                  <span key={chip} className="chip-light">
                    <span className="h-1.5 w-1.5 rounded-full bg-gold-600" aria-hidden="true" />
                    {chip}
                  </span>
                ))}
              </div>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-ink/10 bg-white p-4">
                  <p className="font-display text-[15px] font-bold text-ink">{isAr ? "العرق العمودي" : "Vertical grain"}</p>
                  <p className="mt-1 text-[13px] leading-7 text-ink/55">{isAr ? "يمنح شرائح الواجهات امتدادًا رأسيًا وإحساسًا بالارتفاع." : "Gives façade fins vertical rhythm and a sense of height."}</p>
                </div>
                <div className="rounded-2xl border border-ink/10 bg-white p-4">
                  <p className="font-display text-[15px] font-bold text-ink">{isAr ? "العرق الأفقي" : "Horizontal grain"}</p>
                  <p className="mt-1 text-[13px] leading-7 text-ink/55">{isAr ? "يمتد بالعين عبر الأبواب والبوابات العريضة." : "Draws the eye across doors and wide gates."}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* درجات الخشب */}
      <section id="tones" className="relative overflow-hidden bg-ink py-20 text-ivory lg:py-28">
        <div className="wrap relative">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <SectionHead eyebrow={t.tones.eyebrow} title={t.tones.title} accent={t.tones.accent} tone="dark" className="max-w-2xl" />
            <IllustrativeNote tone="dark" className="max-w-xs shrink-0">
              {t.tones.note}
            </IllustrativeNote>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {WOOD_FINISHES.map((finish, index) => (
              <Reveal key={finish.id} delay={index * 90}>
                <article className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-2.5 transition-all duration-500 hover:-translate-y-1.5 hover:border-gold/40">
                  <div className="relative h-72 overflow-hidden rounded-[18px] sm:h-80">
                    <Image
                      src={finish.texture as string}
                      alt={isAr ? finish.ar : finish.en}
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-transparent" aria-hidden="true" />
                    <div className="absolute inset-x-4 bottom-4">
                      <h3 className="font-display text-xl font-extrabold text-ivory">{isAr ? finish.ar : finish.en}</h3>
                      <p className="font-serif text-base italic text-gold-300/90" dir="ltr">
                        {isAr ? finish.en : finish.ar}
                      </p>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* اللون والملمس */}
      <section id="texture" className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
        <div className="wrap">
          <SectionHead eyebrow={t.texture.eyebrow} title={t.texture.title} accent={t.texture.accent} desc={t.texture.desc} align="center" />
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {t.texture.items.map((item, index) => (
              <Reveal key={item.title} delay={index * 100}>
                <article className="group relative h-full overflow-hidden rounded-[28px] border border-ink/[0.08] bg-white p-2.5 shadow-[0_20px_60px_-50px_rgba(9,9,10,0.4)] transition-all duration-500 hover:-translate-y-1 hover:border-gold/60 hover:shadow-card">
                  <div className="relative h-56 overflow-hidden rounded-[20px]">
                    <Image
                      src={index === 0 ? "/images/wood-tones.jpg" : index === 1 ? "/images/facade-wide.jpg" : "/images/textures.jpg"}
                      alt={item.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, 100vw"
                      className="object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" aria-hidden="true" />
                    <span className="absolute bottom-4 start-4 font-serif text-2xl italic text-gold-300" dir="ltr">
                      0{index + 1}
                    </span>
                  </div>
                  <div className="p-5 pt-4">
                    <h3 className="font-display text-xl font-extrabold text-ink">{item.title}</h3>
                    <p className="mt-2 text-sm leading-8 text-ink/60">{item.desc}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* التطبيقات المعمارية */}
      <section id="applications" className="relative overflow-hidden bg-coal py-20 text-ivory lg:py-28">
        <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="wrap relative">
          <SectionHead eyebrow={t.apps.eyebrow} title={t.apps.title} accent={t.apps.accent} desc={t.apps.desc} tone="dark" className="max-w-2xl" />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {apps.map((item, index) => (
              <Reveal key={item.id} delay={index * 90}>
                <article className="group relative h-[340px] overflow-hidden rounded-3xl border border-white/10 bg-graphite sm:h-[400px]">
                  <Image
                    src={APP_IMAGES[item.id] ?? "/images/app-fins.jpg"}
                    alt={item.title}
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/5" aria-hidden="true" />
                  <span className="absolute start-5 top-4 font-serif text-[38px] italic leading-none text-gold/90" dir="ltr">
                    0{index + 1}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <h3 className="font-display text-xl font-extrabold text-ivory sm:text-[22px]">{item.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-7 text-ivory/65">{item.desc}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* مراحل الطلاء */}
      <ProcessSteps
        id="process"
        eyebrow={t.process.eyebrow}
        title={t.process.title}
        accent={t.process.accent}
        desc={t.process.desc}
        steps={dict.home.process.steps}
        tone="light"
      />

      {/* متطلبات التسعير + دعوة */}
      <section id="quote-requirements" className="relative overflow-hidden bg-ink py-20 text-ivory lg:py-28">
        <div className="gold-line absolute inset-x-0 top-0 h-px" aria-hidden="true" />
        <div className="wrap relative">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <SectionHead eyebrow={t.quote.eyebrow} title={t.quote.title} accent={t.quote.accent} desc={t.quote.desc} tone="dark" />
              <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Link href={localePath(locale, "/quote?sector=metal")} className="btn-gold px-7 py-4">
                  {t.quote.cta}
                  <DirArrow locale={locale} />
                </Link>
                <a href={telLink(SITE.metal.primary.intl)} className="btn-outline-light px-7 py-4" dir="ltr">
                  {SITE.metal.primary.display}
                </a>
              </div>
              <IllustrativeNote tone="dark" className="mt-5">
                {t.quote.note}
              </IllustrativeNote>
            </div>

            <div className="lg:col-span-7">
              <ul className="grid gap-3 sm:grid-cols-2">
                {t.quote.items.map((item, index) => {
                  const Icon = QUOTE_ICONS[index] ?? FileText;
                  return (
                    <li key={item.title}>
                      <Reveal delay={index * 70} className="h-full">
                        <div className={cn("flex h-full items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-colors duration-300 hover:border-gold/35 hover:bg-white/[0.05]", index === 4 && "sm:col-span-2")}>
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold">
                            <Icon className="h-5 w-5" />
                          </span>
                          <div>
                            <h3 className="font-display text-base font-bold text-ivory sm:text-[17px]">{item.title}</h3>
                            <p className="mt-1 text-sm leading-7 text-ivory/60">{item.desc}</p>
                          </div>
                          <span className="ms-auto hidden items-center self-center text-ivory/20 sm:flex">
                            <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
                          </span>
                        </div>
                      </Reveal>
                    </li>
                  );
                })}
                <li className="sm:col-span-2">
                  <div className="flex items-center gap-3 rounded-2xl border border-gold/25 bg-gold/[0.07] px-5 py-4 text-sm leading-7 text-gold-200">
                    <Check className="h-5 w-5 shrink-0 text-gold" />
                    <span>{isAr ? "أرفق صورة أو رسمًا للقطعة مع الطلب إن توفّر — يساعدنا على تسعير أدق." : "Attach a photo or drawing of the part with your request if available — it helps us quote more accurately."}</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <CtaBand locale={locale} content={dict.home.cta} />
    </>
  );
}
