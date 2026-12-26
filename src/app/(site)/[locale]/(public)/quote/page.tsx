import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Check, Loader2, Phone } from "lucide-react";
import { InnerHero } from "@/components/site/ui";
import { QuoteForm } from "@/components/site/QuoteForm";
import { Reveal } from "@/components/reveal";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { SITE, telLink } from "@/lib/site";
import { getPublishedNotice } from "@/lib/db-privacy";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${dict.quote.hero.eyebrow} | ${dict.brand.full}`,
    description: dict.quote.hero.desc,
    path: "/quote",
  });
}

export default async function QuotePage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);
  const t = dict.quote;
  const isAr = locale === "ar";
  const noticeVersion = getPublishedNotice(locale)?.version ?? getPublishedNotice("ar")?.version ?? "1.0";

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        accent={t.hero.accent}
        desc={t.hero.desc}
        image="/images/aluminum-profiles.jpg"
      />

      <section className="relative overflow-hidden bg-bone py-16 text-ink lg:py-24">
        <div className="pointer-events-none absolute -start-24 top-32 h-96 w-96 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
        <div className="wrap relative grid gap-8 lg:grid-cols-12 lg:gap-10">
          {/* الشريط الجانبي */}
          <aside className="order-2 space-y-5 lg:order-1 lg:col-span-4">
            <div className="rounded-[26px] border border-ink/[0.08] bg-white p-6 shadow-[0_20px_60px_-50px_rgba(9,9,10,0.4)]">
              <h2 className="font-display text-lg font-extrabold text-ink sm:text-xl">{t.asideTitle}</h2>

              <div className="mt-5 rounded-2xl bg-ivory/70 p-4">
                <p className="flex items-center gap-2 text-[13px] font-bold text-gold-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-600" aria-hidden="true" />
                  {t.metalNeedsTitle}
                </p>
                <ul className="mt-3 space-y-2.5">
                  {t.metalNeeds.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[13px] leading-7 text-ink/70">
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-gold-700" strokeWidth={3} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 rounded-2xl bg-ivory/70 p-4">
                <p className="flex items-center gap-2 text-[13px] font-bold text-gold-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-600" aria-hidden="true" />
                  {t.advNeedsTitle}
                </p>
                <ul className="mt-3 space-y-2.5">
                  {t.advNeeds.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[13px] leading-7 text-ink/70">
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-gold-700" strokeWidth={3} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[26px] bg-ink p-6 text-ivory">
              <div className="pointer-events-none absolute -end-10 -top-10 h-36 w-36 rounded-full bg-gold/15 blur-2xl" aria-hidden="true" />
              <h3 className="relative font-display text-lg font-extrabold">{t.contactTitle}</h3>
              <p className="relative mt-1.5 text-[13px] leading-7 text-ivory/60">{t.contactDesc}</p>
              <div className="relative mt-5 space-y-3">
                <a href={telLink(SITE.metal.primary.intl)} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 transition hover:border-gold/40">
                  <span className="flex items-center gap-2.5 text-[13px] text-ivory/70">
                    <Phone className="h-4 w-4 text-gold" />
                    {dict.footer.metalDept}
                  </span>
                  <span className="font-display text-sm font-bold text-ivory" dir="ltr">
                    {SITE.metal.primary.display}
                  </span>
                </a>
                <a href={telLink(SITE.advertising.primary.intl)} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 transition hover:border-gold/40">
                  <span className="flex items-center gap-2.5 text-[13px] text-ivory/70">
                    <Phone className="h-4 w-4 text-gold" />
                    {dict.footer.advDept}
                  </span>
                  <span className="font-display text-sm font-bold text-ivory" dir="ltr">
                    {SITE.advertising.primary.display}
                  </span>
                </a>
              </div>
            </div>
          </aside>

          {/* النموذج */}
          <div className="order-1 lg:order-2 lg:col-span-8">
            <Reveal>
              <Suspense
                fallback={
                  <div className="card-light flex min-h-[420px] flex-col items-center justify-center gap-3 p-8 text-ink/50">
                    <Loader2 className="h-6 w-6 animate-spin text-gold-600" />
                    <span className="text-sm">{dict.common.loading}</span>
                  </div>
                }
              >
                <QuoteForm noticeVersion={noticeVersion} />
              </Suspense>
            </Reveal>
            <p className="mt-4 text-xs leading-6 text-ink/45">
              {isAr
                ? "الصور والألوان توضيحية، ويُعتمد التشطيب النهائي على عيّنة فعلية."
                : "Images and colours are illustrative; the final finish is confirmed on a physical sample."}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
