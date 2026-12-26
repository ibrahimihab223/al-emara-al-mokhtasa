import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { getDictionary, type Locale } from "@/lib/i18n";

export function buildPageMetadata(
  locale: Locale,
  options: { title: string; description: string; path: string },
): Metadata {
  const dict = getDictionary(locale);
  const url = `/${locale}${options.path === "/" ? "" : options.path}`;
  return {
    title: options.title,
    description: options.description,
    alternates: {
      canonical: url,
      languages: {
        ar: `/ar${options.path === "/" ? "" : options.path}`,
        en: `/en${options.path === "/" ? "" : options.path}`,
        "x-default": `/ar${options.path === "/" ? "" : options.path}`,
      },
    },
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_SA" : "en_US",
      url,
      siteName: dict.brand.full,
      title: options.title,
      description: options.description,
      images: [{ url: `${SITE.url}/og.jpg`, width: 1200, height: 630, alt: dict.meta.ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: options.description,
      images: [`${SITE.url}/og.jpg`],
    },
  };
}
