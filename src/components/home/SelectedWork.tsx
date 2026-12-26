import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { DirArrow, SectionHead } from "@/components/site/ui";
import { localePath, type Locale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";
import { PROJECTS } from "@/lib/projects";
import { cn } from "@/lib/utils";

const FEATURED_IDS = ["facade", "booth", "doors", "signage", "woodtubes", "wrap"];

export function SelectedWork({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.home.work;
  const isAr = locale === "ar";
  const items = FEATURED_IDS.map((id) => PROJECTS.find((p) => p.id === id)).filter(Boolean) as typeof PROJECTS;

  return (
    <section className="relative overflow-hidden bg-ink py-20 lg:py-28">
      <div className="gold-line absolute inset-x-0 top-0 h-px" aria-hidden="true" />
      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} tone="dark" className="max-w-2xl" />
          <Link href={localePath(locale, "/projects")} className="btn-outline-light btn-sm shrink-0 self-start lg:self-end">
            {t.cta}
            <DirArrow locale={locale} />
          </Link>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3 lg:gap-5">
          {items.map((project, index) => (
            <Reveal key={project.id} delay={(index % 3) * 90} className={cn(project.wide && "sm:col-span-2")}>
              <Link
                href={localePath(locale, `/projects#${project.id}`)}
                className={cn(
                  "group relative block overflow-hidden rounded-[26px] border border-white/10 bg-graphite",
                  project.wide ? "h-72 sm:h-[400px]" : "h-72 sm:h-[400px] lg:h-[380px]",
                )}
              >
                <Image
                  src={project.image}
                  alt={isAr ? project.titleAr : project.titleEn}
                  fill
                  sizes={project.wide ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
                  className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-[1.07]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-transparent" aria-hidden="true" />
                <span className="absolute end-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-ink/40 text-ivory opacity-0 backdrop-blur-md transition-all duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-ink group-hover:opacity-100">
                  <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
                </span>
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold-300 backdrop-blur-sm">
                    {isAr ? project.tagAr : project.tagEn}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold leading-8 text-ivory sm:text-xl">
                    {isAr ? project.titleAr : project.titleEn}
                  </h3>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
