import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { DirArrow, SectionHead } from "@/components/site/ui";
import { localePath, type Locale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";

export function SectorsSection({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.home.sectors;
  const cards = [
    {
      ...t.metal,
      href: "/metal-coating",
      image: "/images/tubes-stack.jpg",
      imageAlt: locale === "ar" ? "قطاعات ألومنيوم مطلية بألوان موحدة وتشطيب خشابي" : "Aluminium profiles in solid colours and wood-grain finishes",
    },
    {
      ...t.adv,
      href: "/advertising",
      image: "/images/ad-booth.jpg",
      imageAlt: locale === "ar" ? "جناح معرض بتصميم عصري" : "A contemporary exhibition stand",
    },
  ];

  return (
    <section id="sectors" className="relative overflow-hidden bg-ink py-20 lg:py-28">
      <div className="gold-line absolute inset-x-0 top-0 h-px" aria-hidden="true" />
      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} tone="dark" className="max-w-2xl" />
          <p className="hidden max-w-[220px] font-serif text-lg italic leading-8 text-ivory/35 lg:block" dir="ltr">
            Finishes that last.
            <br />
            Presence that stays.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:mt-14 lg:grid-cols-2 lg:gap-8">
          {cards.map((card, index) => (
            <Reveal key={card.num} delay={index * 120} className="h-full">
              <article className="group relative flex h-full flex-col overflow-hidden rounded-[28px] border border-white/10 bg-graphite transition-all duration-500 hover:border-gold/40 hover:shadow-lift">
                <div className="relative h-60 overflow-hidden sm:h-72">
                  <Image
                    src={card.image}
                    alt={card.imageAlt}
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-graphite via-graphite/25 to-transparent" aria-hidden="true" />
                  <span className="absolute start-5 top-4 font-serif text-[44px] italic leading-none text-gold/90 drop-shadow-lg sm:start-6 sm:top-5">
                    {card.num}
                  </span>
                  <span className="chip absolute end-5 top-5 border-white/15 bg-ink/60 text-[11px] text-ivory/85 backdrop-blur-md">
                    {card.sub}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6 pt-2 sm:p-8 sm:pt-2">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-display text-2xl font-extrabold text-ivory sm:text-[28px]">{card.title}</h3>
                    <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-ivory/70 transition-all duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-ink">
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" />
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-8 text-ivory/60 sm:text-[15px]">{card.desc}</p>

                  <ul className="mt-5 space-y-2.5">
                    {card.points.map((point) => (
                      <li key={point} className="flex items-center gap-2.5 text-sm text-ivory/80">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                        {point}
                      </li>
                    ))}
                  </ul>

                  <Link href={localePath(locale, card.href)} className="link-arrow mt-7 pt-1">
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
  );
}
