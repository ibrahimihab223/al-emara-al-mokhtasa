import Image from "next/image";
import { Reveal } from "@/components/reveal";
import { IllustrativeNote, SectionHead } from "@/components/site/ui";
import { WOOD_FINISHES } from "@/lib/finishes";
import type { Locale } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";

export function WoodTones({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.home.wood;
  const isAr = locale === "ar";
  const ct = t.ct;

  return (
    <section id="wood-tones" className="relative overflow-hidden bg-ivory py-20 text-ink lg:py-28">
      <div className="pointer-events-none absolute -start-32 top-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(242,179,0,0.12)_0%,rgba(242,179,0,0)_68%)]" aria-hidden="true" />
      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} className="max-w-2xl" />
          <IllustrativeNote className="max-w-xs shrink-0">{t.note}</IllustrativeNote>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-5">
          {WOOD_FINISHES.map((finish, index) => {
            const item = t.items.find((i) => i.id === finish.id) ?? t.items[index];
            const name = isAr ? finish.ar : finish.en;
            const latin = isAr ? finish.en : finish.ar;
            return (
              <Reveal key={finish.id} delay={index * 90}>
                <article className="group relative overflow-hidden rounded-3xl border border-ink/[0.08] bg-white p-2.5 shadow-[0_20px_60px_-45px_rgba(9,9,10,0.4)] transition-all duration-500 hover:-translate-y-1.5 hover:border-gold/60 hover:shadow-card">
                  <div className="relative h-64 overflow-hidden rounded-[18px] bg-bone sm:h-72 lg:h-80">
                    <Image
                      src={finish.texture as string}
                      alt={`${name} — ${latin}`}
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-[1600ms] ease-out group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent opacity-80" aria-hidden="true" />
                    <span className="absolute start-4 top-4 rounded-full border border-white/20 bg-ink/70 px-3 py-1 text-[10.5px] font-semibold text-ivory/90">
                      {t.eyebrow}
                    </span>
                    <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl font-extrabold leading-tight text-ivory">{name}</h3>
                        <p className="mt-0.5 font-serif text-base italic text-gold-300/90" dir="ltr">
                          {latin}
                        </p>
                      </div>
                      <span className="font-serif text-2xl italic leading-none text-white/35" dir="ltr">
                        0{index + 1}
                      </span>
                    </div>
                  </div>
                  <p className="px-3 pb-3 pt-4 text-sm leading-7 text-ink/60">{item?.desc}</p>
                </article>
              </Reveal>
            );
          })}
        </div>

        {/* اللون والملمس */}
        <div className="mt-16 grid gap-8 rounded-[32px] border border-ink/[0.08] bg-white p-6 shadow-[0_30px_80px_-60px_rgba(9,9,10,0.45)] sm:p-10 lg:mt-20 lg:grid-cols-12 lg:items-center lg:gap-10">
          <Reveal className="lg:col-span-5">
            <div className="relative h-72 overflow-hidden rounded-3xl sm:h-80 lg:h-[360px]">
              <Image
                src="/images/textures.jpg"
                alt={isAr ? "مقارنة ملمس الطلاء: لامع ومطفي ومحبب" : "Coating texture comparison: gloss, matt and textured"}
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" aria-hidden="true" />
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap gap-2">
                {ct.items.map((item) => (
                  <span key={item.title} className="rounded-full border border-white/15 bg-ink/75 px-3.5 py-1.5 text-[11px] font-semibold text-ivory/90">
                    {item.title}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={120} className="lg:col-span-7">
            <div className="flex items-center gap-3">
              <span className="h-px w-7 bg-gold" aria-hidden="true" />
              <span className="text-[12px] font-bold text-gold-700 sm:text-[13px]">{ct.eyebrow}</span>
            </div>
            <h3 className="mt-4 font-display text-[26px] font-extrabold leading-[1.3] text-ink sm:text-[32px]">{ct.title}</h3>
            <p className="mt-2 font-serif text-2xl italic text-gold-700/90" dir="ltr">
              {ct.accent}
            </p>
            <p className="mt-3 text-[15px] leading-8 text-ink/60">{ct.desc}</p>

            <div className="mt-7 space-y-4">
              {ct.items.map((item, index) => (
                <div key={item.title} className="flex gap-4 rounded-2xl border border-ink/[0.07] bg-ivory/60 p-4 sm:p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink font-serif text-xl italic text-gold" dir="ltr">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h4 className="font-display text-base font-bold text-ink sm:text-[17px]">{item.title}</h4>
                    <p className="mt-1 text-sm leading-7 text-ink/60">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
