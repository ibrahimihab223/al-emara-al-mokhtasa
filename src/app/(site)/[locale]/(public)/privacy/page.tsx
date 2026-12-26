import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileCheck2, ShieldCheck } from "lucide-react";
import { InnerHero } from "@/components/site/ui";
import { Reveal } from "@/components/reveal";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { getPublishedNotice } from "@/lib/db-privacy";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const ar = raw === "ar";
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${ar ? "إشعار الخصوصية" : "Privacy Notice"} | ${dict.brand.full}`,
    description: ar
      ? "إشعار الخصوصية وسياسة حماية البيانات الشخصية لدى مؤسسة العمارة المختصة وفق نظام PDPL السعودي."
      : "Privacy notice and personal data protection policy of Al Emara Al Mokhtasa under Saudi PDPL.",
    path: "/privacy",
  });
}

export default async function PrivacyPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const ar = locale === "ar";
  const notice = getPublishedNotice(locale) ?? getPublishedNotice("ar");
  if (!notice) notFound();

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={ar ? "الخصوصية والبيانات الشخصية" : "Privacy & Personal Data"}
        title={ar ? "إشعار" : "Privacy"}
        accent={ar ? "الخصوصية" : "Notice"}
        desc={
          ar
            ? "نوضح هنا كيف نجمع بياناتكم ونستخدمها ونحميها وفق نظام حماية البيانات الشخصية السعودي (PDPL)."
            : "How we collect, use and protect your personal data under the Saudi Personal Data Protection Law (PDPL)."
        }
        badges={[ar ? `الإصدار ${notice.version}` : `Version ${notice.version}`, ar ? `تاريخ النفاذ ${notice.effective_date}` : `Effective ${notice.effective_date}`]}
      />

      <section className="bg-ivory py-14 text-ink sm:py-20">
        <div className="wrap max-w-4xl">
          <div className="mb-6 flex flex-wrap gap-3">
            <Link href={localePath(locale, "/privacy/request")} className="btn-gold">
              <ShieldCheck className="h-4 w-4" />
              {ar ? "تقديم طلب بيانات شخصية (DSR)" : "Submit a data subject request"}
            </Link>
            <Link href={localePath(locale, "/unsubscribe")} className="btn-outline-dark">
              {ar ? "إلغاء الاشتراك التسويقي" : "Unsubscribe from marketing"}
            </Link>
          </div>

          <Reveal>
            <article className="card-light p-6 sm:p-10">
              <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 pb-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/15 text-gold-700">
                  <FileCheck2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-xl font-extrabold text-ink sm:text-2xl">{notice.title}</h2>
                  <p className="mt-1 text-xs text-ink/50" dir="ltr">
                    {ar ? "الإصدار" : "Version"} {notice.version} · {ar ? "تاريخ النفاذ" : "Effective"} {notice.effective_date}
                  </p>
                </div>
              </div>
              <div className="mt-6 whitespace-pre-line text-[15px] leading-9 text-ink/75">{notice.body}</div>
            </article>
          </Reveal>

          <p className="mt-5 text-xs leading-7 text-ink/45">
            {ar
              ? "ملاحظة: هذا الإشعار مسودة عمل تقنية قابلة للتحديث، ويخضع لمراجعة المستشار القانوني قبل الإطلاق الرسمي. لا يُعدّ أي جزء منه شهادة امتثال نظامية."
              : "Note: this notice is a working technical draft subject to legal review before official launch, and is not a certification of regulatory compliance."}
          </p>
        </div>
      </section>
    </>
  );
}
