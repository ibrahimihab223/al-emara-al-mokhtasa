import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Alexandria, IBM_Plex_Sans_Arabic, Cormorant_Garamond } from "next/font/google";
import "../../globals.css";
import { Providers } from "@/components/providers";
import { getDictionary, isLocale, dirOf, locales, type Locale } from "@/lib/i18n";
import { SITE } from "@/lib/site";

const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-alexandria",
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090A",
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ar";
  const dict = getDictionary(locale);
  return {
    metadataBase: new URL(SITE.url),
    title: dict.meta.title,
    description: dict.meta.description,
    applicationName: dict.brand.full,
    keywords:
      locale === "ar"
        ? [
            "مؤسسة العمارة المختصة",
            "طلاء الالومنيوم بالبودرة",
            "تشطيب خشابي للالومنيوم",
            "الدعاية والإعلان",
            "بوثات معارض",
            "حروف بارزة ومضيئة",
            "الدمام",
            "السعودية",
          ]
        : [
            "Al Emara Al Mokhtasa",
            "aluminium powder coating Dammam",
            "wood grain aluminium finish",
            "advertising Dammam",
            "exhibition booths Saudi Arabia",
            "3D LED signage",
          ],
    alternates: {
      canonical: `/${locale}`,
      languages: { ar: "/ar", en: "/en", "x-default": "/ar" },
    },
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_SA" : "en_US",
      url: `/${locale}`,
      siteName: dict.brand.full,
      title: dict.meta.title,
      description: dict.meta.description,
      images: [{ url: `${SITE.url}/og.jpg`, width: 1200, height: 630, alt: dict.meta.ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: dict.meta.title,
      description: dict.meta.description,
      images: [`${SITE.url}/og.jpg`],
    },
    icons: {
      icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
      shortcut: "/favicon.svg",
    },
    robots: { index: true, follow: true },
  };
}

export default async function LocaleRootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  // قراءة x-nonce تضمن التصيير الديناميكي وإرفاق nonce لسكربتات Next.js مع CSP الصارمة
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  void nonce;
  const locale: Locale = raw;
  const dict = getDictionary(locale);

  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      className={`${alexandria.variable} ${plexArabic.variable} ${cormorant.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-ink font-body text-ivory antialiased">
        <Providers locale={locale} dict={dict}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
