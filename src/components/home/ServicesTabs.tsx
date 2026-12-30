"use client";

import { useState } from "react";
import Link from "next/link";
import { useI18n } from "@/components/providers";
import { DirArrow, SectionHead, ServiceIcon } from "@/components/site/ui";
import { localePath } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type TabKey = "metal" | "advertising";

export function ServicesTabs() {
  const { locale, dict } = useI18n();
  const t = dict.home.services;
  const [tab, setTab] = useState<TabKey>("metal");
  const isAr = locale === "ar";
  const items = tab === "metal" ? t.metal : t.advertising;

  return (
    <section className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
      <div className="pointer-events-none absolute -end-24 top-10 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(242,179,0,0.12)_0%,rgba(242,179,0,0)_68%)]" aria-hidden="true" />
      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} className="max-w-2xl" />

          <div
            role="tablist"
            aria-label={t.eyebrow}
            className="inline-flex w-full shrink-0 self-start rounded-full border border-ink/10 bg-white p-1.5 shadow-sm sm:w-auto lg:self-end"
          >
            {(["metal", "advertising"] as const).map((key) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`tab-${key}`}
                  aria-selected={active}
                  aria-controls={`panel-${key}`}
                  onClick={() => setTab(key)}
                  className={cn(
                    "flex-1 whitespace-nowrap rounded-full px-4 py-2.5 text-[13px] font-semibold transition-all duration-300 sm:px-6 sm:text-sm",
                    active ? "bg-ink text-ivory shadow-md" : "text-ink/55 hover:text-ink",
                  )}
                >
                  {key === "metal" ? t.tabMetal : t.tabAdv}
                </button>
              );
            })}
          </div>
        </div>

        <div
          key={tab}
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          className="mt-10 grid animate-fade-up gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-5"
          style={{ animationDuration: "0.5s" }}
        >
          {items.map((item, index) => (
            <article
              key={`${tab}-${item.title}`}
              className={cn(
                "group relative flex h-full flex-col rounded-3xl border border-ink/[0.08] bg-white p-6 shadow-[0_20px_60px_-45px_rgba(9,9,10,0.4)] transition-all duration-500 hover:-translate-y-1 hover:border-gold/60 hover:shadow-card sm:p-7",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-gold transition-colors duration-500 group-hover:bg-gold group-hover:text-ink">
                  <ServiceIcon name={item.icon} className="h-5 w-5" />
                </span>
                <span className="font-serif text-2xl italic text-ink/15" dir="ltr">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-6 font-display text-lg font-bold leading-8 text-ink sm:text-[19px]">{item.title}</h3>
              <p className="mt-2.5 text-sm leading-7 text-ink/60">{item.desc}</p>
            </article>
          ))}
        </div>

        <div className="mt-9 flex flex-wrap items-center gap-4">
          <Link href={localePath(locale, tab === "metal" ? "/metal-coating" : "/advertising")} className="btn-ink">
            {tab === "metal" ? t.metalCta : t.advCta}
            <DirArrow locale={locale} />
          </Link>
          <span className="text-xs text-ink/45">{isAr ? "تشطيبات تدوم • حضور يلفت الأنظار" : "Finishes that last • Presence that stays"}</span>
        </div>
      </div>
    </section>
  );
}
