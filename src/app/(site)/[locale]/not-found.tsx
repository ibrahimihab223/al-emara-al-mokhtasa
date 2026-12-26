"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers";
import { localePath } from "@/lib/i18n";

export default function LocaleNotFound() {
  const { locale, dict } = useI18n();
  const t = dict.notFound;
  return (
    <section className="hero-glow relative flex min-h-[100svh] items-center justify-center overflow-hidden px-5 pb-20 pt-[140px] text-center">
      <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="pointer-events-none absolute start-1/2 top-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-gold/10 blur-3xl rtl:translate-x-1/2" aria-hidden="true" />
      <div className="relative mx-auto max-w-xl">
        <p className="font-serif text-[96px] italic leading-none text-gold sm:text-[140px]" dir="ltr">
          404
        </p>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-ivory sm:text-4xl">{t.title}</h1>
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-8 text-ivory/60">{t.desc}</p>
        <Link href={localePath(locale, "/")} className="btn-gold mt-8 px-7 py-4">
          {t.cta}
        </Link>
      </div>
    </section>
  );
}
