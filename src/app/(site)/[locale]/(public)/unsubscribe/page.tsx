import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, MailX } from "lucide-react";
import { InnerHero } from "@/components/site/ui";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const ar = raw === "ar";
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${ar ? "إلغاء الاشتراك التسويقي" : "Marketing Unsubscribe"} | ${dict.brand.full}`,
    description: ar ? "سحب الموافقة على الرسائل التسويقية." : "Withdraw marketing communications consent.",
    path: "/unsubscribe",
  });
}

async function withdrawAction(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "").slice(0, 200);
  const locale = formData.get("locale") === "en" ? "en" : "ar";
  let ok = false;
  try {
    const { withdrawConsentByToken } = await import("@/lib/db-privacy");
    const result = withdrawConsentByToken(token);
    if (result.ok) {
      ok = true;
      try {
        writeAudit({
          action: "consent.withdraw",
          entityType: "consent",
          entityId: result.id ?? null,
          result: "success",
          metadata: { via: "unsubscribe_page" },
        });
      } catch {
        /* ignore audit failure */
      }
    }
  } catch {
    /* قاعدة البيانات غير متاحة */
  }
  redirect(`/${locale}/unsubscribe?token=${encodeURIComponent(token)}&${ok ? "done=1" : "failed=1"}`);
}

export default async function UnsubscribePage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const ar = locale === "ar";
  const sp = await searchParams;
  const tokenRaw = typeof sp.token === "string" ? sp.token : "";
  const done = sp.done === "1";
  const failed = sp.failed === "1";
  let consent: Awaited<ReturnType<typeof import("@/lib/db-privacy").getConsentByToken>> = null;
  if (tokenRaw && !failed) {
    try {
      const { getConsentByToken } = await import("@/lib/db-privacy");
      consent = getConsentByToken(tokenRaw);
    } catch {
      consent = null;
    }
  }
  const marketing = consent && consent.purpose === "marketing" ? consent : null;

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={ar ? "التسويق والموافقات" : "Marketing & Consent"}
        title={ar ? "إلغاء" : "Marketing"}
        accent={ar ? "الاشتراك التسويقي" : "Unsubscribe"}
        desc={
          ar
            ? "نحترم اختيارك: يمكنك سحب الموافقة على الرسائل التسويقية في أي وقت، دون التأثير على طلبات العروض أو الخدمة."
            : "You can withdraw marketing consent at any time, without affecting your quote requests or service."
        }
      />
      <section className="bg-ivory py-14 text-ink sm:py-20">
        <div className="wrap max-w-2xl">
          <div className="card-light p-6 text-center sm:p-10">
            {done ? (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">{ar ? "تم سحب الموافقة التسويقية" : "Marketing consent withdrawn"}</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-8 text-ink/60">
                  {ar
                    ? "لن نستخدم بياناتك في الرسائل التسويقية مستقبلًا. قد تصلك رسائل متعلقة بطلباتك الحالية فقط."
                    : "We will no longer use your data for marketing. You may still receive messages related to your existing requests."}
                </p>
                <Link href={localePath(locale, "/")} className="btn-gold mt-6">
                  {ar ? "العودة للرئيسية" : "Back to home"}
                </Link>
              </>
            ) : marketing ? (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold-700">
                  <MailX className="h-8 w-8" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">{ar ? "سحب الموافقة على التسويق" : "Withdraw marketing consent"}</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-8 text-ink/60">
                  {marketing.withdrawn_at
                    ? ar
                      ? "تم سحب هذه الموافقة مسبقًا. لا حاجة لإجراء آخر."
                      : "This consent was already withdrawn. No further action is needed."
                    : ar
                      ? "سيتم إيقاف استخدام بياناتك في الرسائل التسويقية فورًا. الموافقة مرتبطة بطلبك عبر نماذج الموقع."
                      : "Your data will immediately stop being used for marketing. This consent is linked to your form submission."}
                </p>
                {!marketing.withdrawn_at && (
                  <form action={withdrawAction} className="mt-6">
                    <input type="hidden" name="token" value={tokenRaw} />
                    <input type="hidden" name="locale" value={locale} />
                    <button type="submit" className="btn-gold">
                      {ar ? "تأكيد سحب الموافقة" : "Confirm withdrawal"}
                    </button>
                  </form>
                )}
                <p className="mt-4 text-xs text-ink/45" dir="ltr">
                  {ar ? "تاريخ الموافقة:" : "Granted:"} {new Date(marketing.granted_at).toLocaleDateString(ar ? "ar-SA" : "en-GB")}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm leading-8 text-ink/60">
                  {failed
                    ? ar
                      ? "تعذّر تنفيذ سحب الموافقة حاليًا. يرجى المحاولة لاحقًا أو تقديم طلب سحب الموافقة من صفحة طلبات الخصوصية."
                      : "We could not process the withdrawal right now. Please try again later or submit a withdrawal request via the privacy request page."
                    : ar
                      ? "رابط إلغاء الاشتراك غير مكتمل أو غير صالح. استخدم الرابط الكامل المرسل مع رسالتك التسويقية، أو قدّم طلب سحب الموافقة من صفحة طلبات الخصوصية."
                      : "The unsubscribe link is incomplete or invalid. Use the full link included in your marketing message, or submit a consent withdrawal request via the privacy request page."}
                </p>
                <Link href={localePath(locale, "/privacy/request")} className="btn-gold mt-6">
                  {ar ? "تقديم طلب سحب الموافقة" : "Submit a withdrawal request"}
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
