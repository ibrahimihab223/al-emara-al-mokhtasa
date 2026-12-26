import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerHero } from "@/components/site/ui";
import { DsrForm } from "@/components/site/DsrForm";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const ar = raw === "ar";
  const dict = getDictionary(raw);
  return buildPageMetadata(raw, {
    title: `${ar ? "طلب بيانات شخصية" : "Data Subject Request"} | ${dict.brand.full}`,
    description: ar
      ? "تقديم طلب الاطلاع أو التصحيح أو الحذف أو سحب الموافقة على البيانات الشخصية وفق نظام PDPL."
      : "Submit an access, correction, deletion or consent withdrawal request under the Saudi PDPL.",
    path: "/privacy/request",
  });
}

const HOW_AR = [
  { n: "1", t: "الإرسال", d: "املأ النموذج بدقة. ستحصل على رقم مرجع مثل DSR-2026-0001 لمتابعة طلبك." },
  { n: "2", t: "التحقق من الهوية", d: "نتواصل معك عبر وسيلة الاتصال المسجلة للتأكد من أن الطلب صادر منك فعلًا قبل أي إجراء." },
  { n: "3", t: "المعالجة والرد", d: "نرد خلال 30 يومًا كحد أقصى من تاريخ الاستلام، ونبلغك بالسبب إذا رُفض الطلب أو مُددت المدة نظامًا." },
  { n: "4", t: "السجلات", d: "نحفظ سجلات طلبات الخصوصية 5 سنوات على الأقل بعد انتهاء النشاط (التزامًا بضوابط حفظ السجلات)." },
];

const HOW_EN = [
  { n: "1", t: "Submit", d: "Complete the form. You will receive a reference number (e.g. DSR-2026-0001)." },
  { n: "2", t: "Identity verification", d: "We contact you via the registered contact method to confirm the request genuinely originates from you." },
  { n: "3", t: "Processing & response", d: "We respond within 30 days of receipt, and inform you of the reason if refused or extended as permitted by law." },
  { n: "4", t: "Records", d: "Privacy request records are retained for at least 5 years after activity ends, per record-keeping requirements." },
];

export default async function DsrPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const ar = locale === "ar";
  const steps = ar ? HOW_AR : HOW_EN;

  return (
    <>
      <InnerHero
        locale={locale}
        eyebrow={ar ? "حقوق أصحاب البيانات" : "Data Subject Rights"}
        title={ar ? "طلب بياناتك" : "Your Data,"}
        accent={ar ? "حقوقك" : "Your Rights"}
        desc={
          ar
            ? "يمكنك طلب الاطلاع على بياناتك أو نسخة منها أو تصحيحها أو إتلافها أو سحب موافقتك على التسويق في أي وقت."
            : "Request access to, a copy of, correction or deletion of your data, or withdraw your marketing consent at any time."
        }
      />
      <section className="bg-ivory py-14 text-ink sm:py-20">
        <div className="wrap grid max-w-6xl gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <DsrForm locale={locale} />
          </div>
          <aside className="lg:col-span-4 lg:col-start-9">
            <div className="rounded-[26px] border border-ink/[0.08] bg-white p-5 shadow-card sm:p-6">
              <h2 className="font-display text-lg font-extrabold text-ink">{ar ? "كيف نعالج طلبك؟" : "How we handle your request"}</h2>
              <ol className="mt-4 space-y-4">
                {steps.map((s) => (
                  <li key={s.n} className="flex gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-gold">{s.n}</span>
                    <div>
                      <p className="text-sm font-bold text-ink">{s.t}</p>
                      <p className="mt-1 text-[13px] leading-7 text-ink/60">{s.d}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-ink/10 pt-4 text-xs leading-7 text-ink/50">
                {ar
                  ? "لا يُرسل هذا النموذج بريدًا تلقائيًا حاليًا (لا يوجد مزود بريد مفعّل)؛ يُسجَّل الطلب في لوحة الإدارة ويُنبَّه فريق الخصوصية داخليًا. للاستعجال تواصل معنا هاتفيًا."
                  : "This form does not send automatic email yet (no email provider is active); the request is recorded in the admin dashboard and the privacy team is alerted internally."}
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
