"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { localePath, type Locale } from "@/lib/i18n";

const TYPES = [
  { value: "access", ar: "الاطلاع على بياناتي", en: "Access my data" },
  { value: "copy", ar: "الحصول على نسخة من بياناتي", en: "Obtain a copy of my data" },
  { value: "correct", ar: "تصحيح بيانات غير دقيقة", en: "Correct inaccurate data" },
  { value: "delete", ar: "إتلاف/حذف بياناتي", en: "Delete my data" },
  { value: "withdraw_consent", ar: "سحب الموافقة (التسويق)", en: "Withdraw consent (marketing)" },
  { value: "object", ar: "الاعتراض على المعالجة", en: "Object to processing" },
  { value: "other", ar: "طلب آخر", en: "Other request" },
];

export function DsrForm({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const [requestType, setRequestType] = useState("access");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [details, setDetails] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ ref: string; dueAt: string } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (name.trim().length < 2 || contact.trim().length < 5 || details.trim().length < 10) {
      setError(ar ? "يرجى إكمال الحقول المطلوبة بدقة (التفاصيل 10 أحرف على الأقل)." : "Please complete all required fields (details at least 10 characters).");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/privacy/dsr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request_type: requestType, name: name.trim(), contact: contact.trim(), details: details.trim(), website }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok: true; ref: string; dueAt: string }
        | { ok: false; error?: string }
        | null;
      if (response.ok && payload && payload.ok) {
        setResult({ ref: payload.ref, dueAt: payload.dueAt });
        return;
      }
      if (response.status === 429) setError(ar ? "تم إرسال طلبات كثيرة. حاول لاحقًا." : "Too many requests. Please try again later.");
      else setError(ar ? "تعذّر إرسال الطلب. تحقق من البيانات وحاول مرة أخرى." : "Could not submit the request. Check your input and try again.");
    } catch {
      setError(ar ? "تعذّر الاتصال بالخادم. حاول مرة أخرى." : "Connection error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    const due = new Date(result.dueAt).toLocaleDateString(ar ? "ar-SA" : "en-GB", { year: "numeric", month: "long", day: "numeric" });
    return (
      <div className="rounded-[26px] border border-ink/[0.08] bg-white p-6 text-center shadow-card sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-5 font-display text-2xl font-extrabold text-ink">{ar ? "تم استلام طلبك" : "Request received"}</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-8 text-ink/60">
          {ar
            ? "سنتحقق من هويتك عبر وسيلة التواصل التي أدخلتها قبل تنفيذ الطلب، وسنرد خلال 30 يومًا كحد أقصى من تاريخ الاستلام (وقد نمدد المدة حيث يسمح النظام مع إشعارك بالسبب)."
            : "We will verify your identity via the contact method provided before processing, and respond within 30 days at the latest (extendable where permitted with notice of the reason)."}
        </p>
        <div className="mx-auto mt-6 w-full max-w-sm rounded-2xl border border-dashed border-gold-600/50 bg-gold/[0.07] px-5 py-4">
          <p className="text-xs font-semibold text-ink/55">{ar ? "رقم المرجع" : "Reference number"}</p>
          <p className="mt-1 font-display text-2xl font-extrabold tracking-wider text-ink" dir="ltr">
            {result.ref}
          </p>
          <p className="mt-2 text-xs text-ink/50">
            {ar ? "آخر موعد للرد:" : "Response due by:"} <span dir="ltr">{due}</span>
          </p>
        </div>
        <p className="mt-4 text-xs text-ink/45">{ar ? "احتفظ برقم المرجع لمتابعة طلبك." : "Keep the reference number to follow up."}</p>
        <Link href={localePath(locale, "/privacy")} className="btn-outline-dark mt-6">
          {ar ? "العودة إلى إشعار الخصوصية" : "Back to privacy notice"}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-[26px] border border-ink/[0.08] bg-white p-5 shadow-card sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/15 text-gold-700">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-xl font-extrabold text-ink">{ar ? "نموذج طلب صاحب البيانات" : "Data Subject Request Form"}</h2>
          <p className="text-xs text-ink/50">{ar ? "وفق نظام حماية البيانات الشخصية السعودي (PDPL)" : "Under the Saudi Personal Data Protection Law (PDPL)"}</p>
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor="dsr-type" className="field-label">
          {ar ? "نوع الطلب" : "Request type"} <span className="text-gold-700">*</span>
        </label>
        <select id="dsr-type" value={requestType} onChange={(e) => setRequestType(e.target.value)} className="field">
          {TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {ar ? t.ar : t.en}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="dsr-name" className="field-label">
            {ar ? "الاسم الكامل" : "Full name"} <span className="text-gold-700">*</span>
          </label>
          <input id="dsr-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" className="field" />
        </div>
        <div>
          <label htmlFor="dsr-contact" className="field-label">
            {ar ? "وسيلة التواصل (جوال أو بريد)" : "Contact (mobile or email)"} <span className="text-gold-700">*</span>
          </label>
          <input id="dsr-contact" value={contact} onChange={(e) => setContact(e.target.value)} required dir="ltr" className="field text-start" />
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="dsr-details" className="field-label">
          {ar ? "تفاصيل الطلب" : "Request details"} <span className="text-gold-700">*</span>
        </label>
        <textarea
          id="dsr-details"
          rows={5}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          required
          placeholder={ar ? "اشرح طلبك واذكر مرجع أي طلب عرض سعر أو رسالة سابقة إن وُجد (دون إرفاق صور هوية هنا)." : "Describe your request and any prior quote/message reference (do not attach ID documents here)."}
          className="field resize-y leading-8"
        />
      </div>

      <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="dsr-website">website</label>
        <input id="dsr-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <p className="mt-4 text-xs leading-6 text-ink/45">
        {ar
          ? "سنطلب إثباتًا إضافيًا لهويتك قبل تنفيذ الطلب لحمايتك من الطلبات الانتحالية. لا تُرسل صور الهوية عبر هذا النموذج."
          : "We will request additional identity verification before acting, to protect you from impersonation. Do not send ID images through this form."}
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting} className="btn-gold mt-6 w-full disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto">
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {ar ? "جارٍ الإرسال…" : "Submitting…"}
          </>
        ) : ar ? (
          "إرسال الطلب"
        ) : (
          "Submit request"
        )}
      </button>
    </form>
  );
}
