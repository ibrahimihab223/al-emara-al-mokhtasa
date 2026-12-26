import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeHero } from "@/components/home/HomeHero";
import { Marquee } from "@/components/home/Marquee";
import { SectorsSection } from "@/components/home/SectorsSection";
import { ServicesTabs } from "@/components/home/ServicesTabs";
import { WoodTones } from "@/components/home/WoodTones";
import { HomeApplications } from "@/components/home/HomeApplications";
import { Showcase } from "@/components/home/Showcase";
import { SelectedWork } from "@/components/home/SelectedWork";
import { FinishStudio } from "@/components/site/FinishStudio";
import { ProcessSteps } from "@/components/site/ProcessSteps";
import { CtaBand } from "@/components/site/ui";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, { title: dict.meta.title, description: dict.meta.description, path: "/" });
}

export default async function HomePage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);

  return (
    <>
      <HomeHero locale={locale} dict={dict} />
      <Marquee items={dict.home.marquee} />
      <SectorsSection locale={locale} dict={dict} />
      <ServicesTabs />
      <FinishStudio />
      <WoodTones locale={locale} dict={dict} />
      <HomeApplications locale={locale} dict={dict} />
      <ProcessSteps
        eyebrow={dict.home.process.eyebrow}
        title={dict.home.process.title}
        accent={dict.home.process.accent}
        desc={dict.home.process.desc}
        steps={dict.home.process.steps}
        tone="dark"
        image={{ src: "/images/spray-booth.jpg", alt: locale === "ar" ? "ورشة الطلاء بالبودرة" : "Powder coating booth" }}
      />
      <Showcase locale={locale} dict={dict} />
      <SelectedWork locale={locale} dict={dict} />
      <CtaBand locale={locale} content={dict.home.cta} />
    </>
  );
}
