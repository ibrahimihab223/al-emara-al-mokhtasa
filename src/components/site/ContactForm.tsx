"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useI18n } from "@/components/providers";
import { localePath } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<"name" | "phone" | "email" | "message" | "form", string>>;

const PHONE_RE = /^\+?[\d\s\-()]{8,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ContactForm({ noticeVersion = "1.0" }: { noticeVersion?: string }) {
  const { dict, locale } = useI18n();
  const ar = locale === "ar";
  const f = dict.contactPage.form;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  function validate(): Errors {
    const next: Errors = {};
    if (name.trim().length < 2) next.name = f.errors.name;
    const digits = phone.replace(/\D/g, "");
    if (!PHONE_RE.test(phone.trim()) || digits.length < 8 || digits.length > 15) next.phone = f.errors.phone;
    if (email.trim() && !EMAIL_RE.test(email.trim())) next.email = f.errors.email;
    if (message.trim().length < 10) next.message = f.errors.message;
    return next;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          privacy_notice_version: noticeVersion,
          marketing_consent: marketingConsent,
          website,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok: true }
        | { ok: false; error?: string; fields?: Record<string, string> }
        | null;
      if (response.ok && payload && payload.ok) {
        setSent(true);
        return;
      }
      if (payload && "fields" in payload && payload.fields) {
        const mapped: Errors = {};
        if (payload.fields.name) mapped.name = f.errors.name;
        if (payload.fields.phone) mapped.phone = f.errors.phone;
        if (payload.fields.email) mapped.email = f.errors.email;
        if (payload.fields.message) mapped.message = f.errors.message;
        if (Object.keys(mapped).length === 0) mapped.form = f.errors.generic;
        setErrors(mapped);
      } else {
        setErrors({ form: f.errors.generic });
      }
    } catch {
      setErrors({ form: f.errors.generic });
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[26px] border border-ink/[0.08] bg-white p-8 text-center shadow-[0_20px_60px_-50px_rgba(9,9,10,0.4)]">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="mt-5 font-display text-2xl font-extrabold text-ink">{f.successTitle}</h3>
        <p className="mt-2 max-w-sm text-[15px] leading-8 text-ink/60">{f.successDesc}</p>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setName("");
            setPhone("");
            setEmail("");
            setSubject("");
            setMessage("");
            setMarketingConsent(false);
            setErrors({});
          }}
          className="btn-outline-dark mt-7"
        >
          {f.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="relative rounded-[26px] border border-ink/[0.08] bg-white p-5 shadow-[0_20px_60px_-50px_rgba(9,9,10,0.4)] sm:p-8"
    >
      <h2 className="font-display text-xl font-extrabold text-ink sm:text-2xl">{dict.contactPage.formTitle}</h2>
      <p className="mt-1.5 text-sm leading-7 text-ink/55">{dict.contactPage.formDesc}</p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="field-label">
            {f.name} <span className="text-gold-700">*</span>
          </label>
          <input
            id="c-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
            }}
            placeholder={f.namePh}
            className={cn("field", errors.name && "field-error")}
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name && <p className="mt-2 text-[13px] font-medium text-red-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="c-phone" className="field-label">
            {f.phone} <span className="text-gold-700">*</span>
          </label>
          <input
            id="c-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
            }}
            placeholder={f.phonePh}
            className={cn("field text-start", errors.phone && "field-error")}
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone && <p className="mt-2 text-[13px] font-medium text-red-600">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="c-email" className="field-label">
            {f.email}
          </label>
          <input
            id="c-email"
            name="email"
            type="email"
            inputMode="email"
            dir="ltr"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
            }}
            placeholder={f.emailPh}
            className={cn("field text-start", errors.email && "field-error")}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <p className="mt-2 text-[13px] font-medium text-red-600">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="c-subject" className="field-label">
            {f.subject}
          </label>
          <input
            id="c-subject"
            name="subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={f.subjectPh}
            className="field"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="c-message" className="field-label">
            {f.message} <span className="text-gold-700">*</span>
          </label>
          <textarea
            id="c-message"
            name="message"
            rows={5}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (errors.message) setErrors((p) => ({ ...p, message: undefined }));
            }}
            placeholder={f.messagePh}
            className={cn("field resize-y leading-8", errors.message && "field-error")}
            aria-invalid={Boolean(errors.message)}
          />
          {errors.message && <p className="mt-2 text-[13px] font-medium text-red-600">{errors.message}</p>}
        </div>
      </div>

      {/* الإقرار بإشعار الخصوصية + موافقة تسويقية منفصلة */}
      <div className="mt-5 space-y-2 rounded-2xl border border-ink/10 bg-ivory/60 p-4">
        <input type="hidden" name="privacy_notice_version" value={noticeVersion} />
        <p className="text-[12.5px] leading-7 text-ink/65">
          {ar ? (
            <>
              بإرسال الرسالة أقرّ بأنني اطّلعت على{" "}
              <Link href={localePath(locale, "/privacy")} target="_blank" className="font-semibold text-gold-700 underline underline-offset-2">
                إشعار الخصوصية
              </Link>{" "}
              (الإصدار {noticeVersion}).
            </>
          ) : (
            <>
              By submitting, I confirm I have read the{" "}
              <Link href={localePath(locale, "/privacy")} target="_blank" className="font-semibold text-gold-700 underline underline-offset-2">
                Privacy Notice
              </Link>{" "}
              (version {noticeVersion}).
            </>
          )}
        </p>
        <label htmlFor="c-marketing-consent" className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-6 text-ink/65">
          <input
            id="c-marketing-consent"
            name="marketing_consent"
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[#d99e00]"
          />
          <span>
            {ar
              ? "أوافق اختياريًا على استلام رسائل تسويقية، ويمكنني سحب الموافقة في أي وقت."
              : "I optionally agree to receive marketing messages, and I can withdraw consent at any time."}
          </span>
        </label>
      </div>

      {/* فخ الروبوتات */}
      <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="c-website">website</label>
        <input
          id="c-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {errors.form && (
        <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{errors.form}</p>
      )}

      <button type="submit" disabled={submitting} className="btn-gold mt-6 w-full disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto">
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {f.submitting}
          </>
        ) : (
          <>
            <Send className="h-4 w-4 rtl:-scale-x-100" />
            {f.submit}
          </>
        )}
      </button>
    </form>
  );
}
