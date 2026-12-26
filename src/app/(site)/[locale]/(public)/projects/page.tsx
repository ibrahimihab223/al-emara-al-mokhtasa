import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerHero, CtaBand } from "@/components/site/ui";
import { ProjectsGallery } from "@/components/site/ProjectsGallery";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { PROJECTS } from "@/lib/projects";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${dict.projects.hero.title} | ${dict.brand.full}`,
    description: dict.projects.hero.desc,
    path: "/projects",
  });
}

export default async function ProjectsPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const dict = getDictionary(locale);
  const t = dict.projects;
  const isAr = locale === "ar";

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        accent={t.hero.accent}
        desc={t.hero.desc}
        image="/images/facade-hero.jpg"
      />
      <ProjectsGallery items={PROJECTS} />
      <CtaBand
        locale={locale}
        content={{
          eyebrow: isAr ? "ابدأ مشروعك" : "Start your project",
          title: isAr ? "مشروعك القادم… يبدأ بمحادثة واحدة" : "Your next project starts with one conversation",
          desc: isAr
            ? "أخبرنا بما تحتاجه — تشطيبًا معماريًا أو حضورًا بصريًا — وسنعود إليك بعرض سعر واضح."
            : "Tell us what you need — an architectural finish or a visual presence — and we'll come back with a clear quote.",
          primary: dict.common.quote,
          secondary: dict.nav.contact,
        }}
      />
    </>
  );
}
