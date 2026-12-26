"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { useI18n } from "@/components/providers";
import { localePath } from "@/lib/i18n";
import type { ProjectItem } from "@/lib/projects";
import { cn } from "@/lib/utils";
import { DirArrow } from "@/components/site/ui";
import Link from "next/link";

type Filter = "all" | "metal" | "advertising";

export function ProjectsGallery({ items }: { items: ProjectItem[] }) {
  const { locale, dict } = useI18n();
  const t = dict.projects;
  const isAr = locale === "ar";
  const [filter, setFilter] = useState<Filter>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((p) => p.cat === filter)),
    [filter, items],
  );

  const close = useCallback(() => setActiveIndex(null), []);
  const step = useCallback(
    (dir: number) => {
      setActiveIndex((current) => {
        if (current === null) return current;
        const next = (current + dir + filtered.length) % filtered.length;
        return next;
      });
    },
    [filtered.length],
  );

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(isAr ? -1 : 1);
      if (event.key === "ArrowLeft") step(isAr ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIndex, close, step, isAr]);

  const active = activeIndex !== null ? filtered[activeIndex] : null;

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: t.filters.all, count: items.length },
    { key: "metal", label: t.filters.metal, count: items.filter((p) => p.cat === "metal").length },
    { key: "advertising", label: t.filters.advertising, count: items.filter((p) => p.cat === "advertising").length },
  ];

  return (
    <section className="relative overflow-hidden bg-ivory py-16 text-ink lg:py-24">
      <div className="wrap">
        {/* أزرار التصفية */}
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div role="tablist" aria-label={t.hero.eyebrow} className="inline-flex max-w-full flex-wrap gap-1.5 rounded-full border border-ink/10 bg-white p-1.5 shadow-sm">
            {filters.map((f) => {
              const activeFilter = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter}
                  onClick={() => {
                    setFilter(f.key);
                    setActiveIndex(null);
                  }}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-all duration-300 sm:px-5 sm:text-sm",
                    activeFilter ? "bg-ink text-ivory shadow-md" : "text-ink/55 hover:text-ink",
                  )}
                >
                  {f.label}
                  <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold", activeFilter ? "bg-gold text-ink" : "bg-ink/[0.06] text-ink/50")} dir="ltr">
                    {String(f.count).padStart(2, "0")}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-6 text-ink/45">{t.note}</p>
        </div>

        {/* الشبكة */}
        {filtered.length === 0 ? (
          <p className="mt-16 text-center text-ink/55">{t.empty}</p>
        ) : (
          <div key={filter} className="mt-10 grid animate-fade-in gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-5" style={{ animationDuration: "0.6s" }}>
            {filtered.map((project, index) => (
              <article key={project.id} id={project.id} className={cn("scroll-mt-28", project.wide && "sm:col-span-2")}>
                <button
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`${isAr ? project.titleAr : project.titleEn} — ${isAr ? "عرض الصورة" : "view image"}`}
                  className={cn(
                    "group relative block w-full overflow-hidden rounded-[26px] border border-ink/10 bg-graphite text-start shadow-[0_25px_70px_-55px_rgba(9,9,10,0.5)] transition-all duration-500 hover:-translate-y-1 hover:border-gold/50 hover:shadow-card",
                    project.wide ? "h-80 sm:h-[420px]" : "h-80 sm:h-[380px]",
                  )}
                >
                  <Image
                    src={project.image}
                    alt={isAr ? project.titleAr : project.titleEn}
                    fill
                    sizes={project.wide ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
                    className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-[1.07]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" aria-hidden="true" />
                  <span className="absolute end-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-ink/40 text-ivory backdrop-blur-md transition-all duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-ink">
                    <Expand className="h-4 w-4" />
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold-300 backdrop-blur-sm">
                      {isAr ? project.tagAr : project.tagEn}
                    </span>
                    <h3 className="mt-3 font-display text-lg font-bold leading-8 text-ivory sm:text-xl">
                      {isAr ? project.titleAr : project.titleEn}
                    </h3>
                  </div>
                </button>
              </article>
            ))}
          </div>
        )}

        {/* دعوة أسفل القائمة */}
        <div className="mt-16 flex flex-col items-center justify-between gap-5 rounded-[28px] bg-ink px-6 py-7 text-ivory sm:flex-row sm:px-9">
          <div>
            <h2 className="font-display text-xl font-extrabold sm:text-2xl">{t.ctaTitle}</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-7 text-ivory/60">{t.ctaDesc}</p>
          </div>
          <Link href={localePath(locale, "/quote")} className="btn-gold shrink-0">
            {dict.common.quote}
            <DirArrow locale={locale} />
          </Link>
        </div>
      </div>

      {/* Lightbox */}
      {active && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? active.titleAr : active.titleEn}
          className="fixed inset-0 z-[90] flex flex-col bg-ink/95 backdrop-blur-xl"
          onClick={close}
        >
          <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <span className="font-serif text-lg italic text-gold-300/90" dir="ltr">
              {String(activeIndex + 1).padStart(2, "0")} / {String(filtered.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={close}
              aria-label={t.close}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-ivory transition hover:border-gold hover:text-gold"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 pb-4 sm:px-8" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={isAr ? "السابق" : "Previous"}
              className="absolute start-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-ink/60 text-ivory backdrop-blur transition hover:border-gold hover:text-gold sm:start-8"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative h-[62vh] w-full overflow-hidden rounded-3xl border border-white/10 bg-graphite sm:h-[70vh]">
              <Image
                key={active.id}
                src={active.image}
                alt={isAr ? active.titleAr : active.titleEn}
                fill
                sizes="(min-width: 1280px) 1100px, 100vw"
                className="animate-fade-in object-contain"
                priority
              />
            </div>

            <button
              type="button"
              onClick={() => step(1)}
              aria-label={isAr ? "التالي" : "Next"}
              className="absolute end-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-ink/60 text-ivory backdrop-blur transition hover:border-gold hover:text-gold sm:end-8"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="px-5 pb-6 text-center sm:px-8" onClick={(e) => e.stopPropagation()}>
            <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold-300">
              {isAr ? active.tagAr : active.tagEn}
            </span>
            <h3 className="mt-3 font-display text-xl font-bold text-ivory sm:text-2xl">{isAr ? active.titleAr : active.titleEn}</h3>
            <p className="mt-2 text-xs text-ivory/40">{t.note}</p>
          </div>
        </div>
      )}
    </section>
  );
}
