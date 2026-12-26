import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { DirArrow, SectionHead } from "@/components/site/ui";
import { localePath, type Locale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";
import { cn } from "@/lib/utils";

/** Bento للدعاية والإعلان في الصفحة الرئيسية */
export function Showcase({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.home.showcase;
  const cards = t.cards;
  const images = [
    { src: "/images/ad-booth.jpg", alt: locale === "ar" ? "جناح معرض بتصميم عصري" : "Contemporary exhibition stand", span: "lg:col-span-2 lg:row-span-2", ratio: "h-72 sm:h-96 lg:h-full lg:min-h-[560px]" },
    { src: "/images/ad-signage.jpg", alt: locale === "ar" ? "شعار مجسم مضيء على واجهة" : "Illuminated 3D signage on a façade", span: "lg:col-span-2", ratio: "h-64 sm:h-72" },
    { src: "/images/ad-wrap.jpg", alt: locale === "ar" ? "استيكر سيارة بألوان الهوية" : "Branded vehicle wrap", span: "", ratio: "h-64 sm:h-72" },
    { src: "/images/ad-awards.jpg", alt: locale === "ar" ? "دروع أكريليك بتشطيب ذهبي" : "Acrylic awards with a gold finish", span: "", ratio: "h-64 sm:h-72" },
    { src: "/images/ad-identity.jpg", alt: locale === "ar" ? "نظام هوية بصرية متكامل" : "Complete visual identity system", span: "sm:col-span-2 lg:col-span-2", ratio: "h-64 sm:h-72 lg:h-80" },
  ];

  return (
    <section className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} className="max-w-2xl" />
          <Link href={localePath(locale, "/advertising")} className="btn-ink btn-sm shrink-0 self-start lg:self-end">
            {t.cta}
            <DirArrow locale={locale} />
          </Link>
        </div>

        {/* شبكة Bento: 4 أعمدة على الشاشات الكبيرة */}
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:auto-rows-fr lg:gap-5">
          {cards.map((card, index) => {
            const img = images[index];
            const wide = index === 0 || index === 1 || index === 4;
            return (
              <Reveal key={card.title} delay={index * 80} className={cn(img.span, "h-full")}>
                <Link
                  href={localePath(locale, card.href)}
                  className={cn(
                    "group relative block h-full overflow-hidden rounded-[26px] border border-ink/10 bg-graphite",
                    img.ratio,
                  )}
                >
                  <Image
                    src={img.src}
                    alt={img.alt}
                    fill
                    sizes={wide ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                    className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-[1.07]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/5 transition-opacity duration-500 group-hover:from-ink group-hover:via-ink/55" aria-hidden="true" />
                  <span className="absolute end-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-ink/40 text-ivory backdrop-blur-md transition-all duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-ink">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" />
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <span className="font-serif text-lg italic text-gold-300/90" dir="ltr">
                      0{index + 1}
                    </span>
                    <h3 className={cn("mt-1 font-display font-extrabold text-ivory", index === 0 ? "text-2xl sm:text-[30px]" : "text-lg sm:text-xl")}>
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-7 text-ivory/65">{card.desc}</p>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
