import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { locales } from "@/lib/i18n";

const PAGES = ["", "/metal-coating", "/advertising", "/projects", "/about", "/quote", "/contact"];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  for (const locale of locales) {
    for (const page of PAGES) {
      const suffix = page === "" ? "" : page;
      entries.push({
        url: `${SITE.url}/${locale}${suffix}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: page === "" ? 1 : 0.8,
        alternates: {
          languages: {
            ar: `${SITE.url}/ar${suffix}`,
            en: `${SITE.url}/en${suffix}`,
          },
        },
      });
    }
  }
  return entries;
}
