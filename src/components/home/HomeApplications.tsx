import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { DirArrow, SectionHead } from "@/components/site/ui";
import { localePath, type Locale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";

const IMAGES: Record<string, string> = {
  fins: "/images/app-fins.jpg",
  doors: "/images/app-doors.jpg",
  windows: "/images/app-windows.jpg",
  pergolas: "/images/app-pergolas.jpg",
};

export function HomeApplications({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.home.applications;
  const isAr = locale === "ar";

  return (
    <section id="applications" className="relative overflow-hidden bg-ink py-20 lg:py-28">
      <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} tone="dark" className="max-w-2xl" />
          <Link href={localePath(locale, "/metal-coating#applications")} className="btn-outline-light btn-sm shrink-0 self-start lg:self-end">
            {t.cta}
            <DirArrow locale={locale} />
          </Link>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-5">
          {t.items.map((item, index) => (
            <Reveal key={item.id} delay={index * 90}>
              <article className="group relative h-[340px] overflow-hidden rounded-3xl border border-white/10 bg-graphite sm:h-[400px]">
                <Image
                  src={IMAGES[item.id] ?? "/images/app-fins.jpg"}
                  alt={item.title}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10" aria-hidden="true" />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5">
                  <span className="font-serif text-[38px] italic leading-none text-gold/90" dir="ltr">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="rounded-full border border-white/15 bg-ink/45 px-3 py-1 text-[10.5px] font-medium text-ivory/80 backdrop-blur-md" dir="ltr">
                    {isAr ? item.en : item.title}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <h3 className="font-display text-xl font-extrabold text-ivory sm:text-[22px]">{item.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-7 text-ivory/65">{item.desc}</p>
                  <span className="mt-4 block h-px w-10 bg-gold transition-all duration-500 group-hover:w-20" aria-hidden="true" />
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
