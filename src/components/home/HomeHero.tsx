import Link from "next/link";
import Image from "next/image";
import { DirArrow } from "@/components/site/ui";
import { localePath, type Locale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";
import { cn } from "@/lib/utils";

export function HomeHero({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.home.hero;
  const isAr = locale === "ar";
  return (
    <section className="hero-glow relative isolate min-h-[100svh] overflow-hidden pt-[78px]">
      {/* صورة ثابتة عالية الجودة (بدل النموذج ثلاثي الأبعاد) */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/facade-hero.jpg"
          alt={locale === "ar" ? "واجهة مؤسسة العمارة المختصة" : "Al Emara Al Mokhtasa facade"}
          fill
          sizes="100vw"
          quality={80}
          priority
          className="object-cover object-center"
        />
      </div>

      {/* تظليل لضمان تباين النص فوق الصورة */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-10 hidden lg:block",
          isAr ? "bg-gradient-to-l from-ink via-ink/70 to-transparent" : "bg-gradient-to-r from-ink via-ink/70 to-transparent",
        )}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-ink via-ink/55 to-ink/30 lg:hidden" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-ink to-transparent" />

      <div className="wrap relative z-20 flex min-h-[calc(100svh-78px)] flex-col">
        <div className="flex flex-1 items-end pb-10 pt-12 lg:items-center lg:pb-24 lg:pt-8">
          <div className="max-w-[640px]">
            <div className="inline-flex animate-fade-up items-center gap-2.5 rounded-full border border-white/15 bg-ink/35 px-4 py-1.5">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
              </span>
              <span className="text-[11px] font-semibold text-ivory/85 sm:text-xs">{t.eyebrow}</span>
            </div>

            <h1
              className="mt-6 animate-fade-up text-balance font-display text-[36px] font-extrabold leading-[1.14] text-ivory sm:text-6xl sm:leading-[1.12] lg:text-[72px] xl:text-[82px]"
              style={{ animationDelay: "90ms" }}
            >
              {t.title1}
              <br />
              <span className="relative inline-block text-gold">
                {t.title2}
                <span className="absolute -bottom-2 start-0 h-1 w-24 rounded-full bg-gold/50" aria-hidden="true" />
              </span>
            </h1>
            <p
              className="mt-5 animate-fade-up font-serif text-2xl italic text-gold-300/90 sm:text-[28px]"
              style={{ animationDelay: "170ms" }}
            >
              {t.accent}
            </p>
            <p
              className="mt-4 max-w-xl animate-fade-up text-[15px] leading-8 text-ivory/70 sm:text-[17px] sm:leading-9"
              style={{ animationDelay: "240ms" }}
            >
              {t.desc}
            </p>

            <div
              className="mt-8 flex animate-fade-up flex-col gap-3 sm:flex-row sm:items-center"
              style={{ animationDelay: "310ms" }}
            >
              <Link href={localePath(locale, "/quote")} className="btn-gold px-7 py-4">
                {t.primary}
                <DirArrow locale={locale} />
              </Link>
              <Link href="#sectors" className="btn-outline-light px-7 py-4">
                {t.secondary}
              </Link>
            </div>
          </div>
        </div>

        {/* أرقام وإحصائيات */}
        <div className="border-t border-white/10 pb-6 pt-5 lg:pb-8">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
            {t.stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-3">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="flex items-center gap-3">
                  <span className="font-display text-2xl font-extrabold leading-none text-gold sm:text-[32px]" dir="ltr">
                    {stat.value}
                  </span>
                  <span className="text-xs leading-5 text-ivory/60 sm:text-[13px]">{stat.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
