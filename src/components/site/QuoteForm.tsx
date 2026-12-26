"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Megaphone,
  Paperclip,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { useI18n } from "@/components/providers";
import { FINISHES, getFinish } from "@/lib/finishes";
import { localePath } from "@/lib/i18n";
import { SITE, waLink } from "@/lib/site";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Sector = "metal" | "advertising";
type FieldKey =
  | "sector"
  | "service"
  | "description"
  | "name"
  | "phone"
  | "email"
  | "attachment"
  | "form";

type Errors = Partial<Record<FieldKey, string>>;

const PHONE_RE = /^\+?[\d\s\-()]{8,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function digitsOf(value: string): string {
  return value.replace(/\D/g, "");
}

export function QuoteForm({ noticeVersion = "1.0" }: { noticeVersion?: string }) {
  const { locale, dict } = useI18n();
  const t = dict.quote;
  const isAr = locale === "ar";
  const searchParams = useSearchParams();

  const initialSector = ((): Sector | "" => {
    const s = searchParams.get("sector");
    return s === "metal" || s === "advertising" ? s : "";
  })();
  const initialFinish = (() => {
    const f = searchParams.get("finish");
    return f && getFinish(f) ? (f as string) : "";
  })();
  const initialService = (() => {
    const s = searchParams.get("service") ?? "";
    if (!s) return "";
    const all = [...t.servicesMetal, ...t.servicesAdv] as string[];
    return all.includes(s) ? s : "";
  })();

  const [step, setStep] = useState<1 | 2 | 3>(initialSector && initialService ? 2 : 1);
  const [sector, setSector] = useState<Sector | "">(initialSector);
  const [service, setService] = useState(initialService);
  const [finish, setFinish] = useState(initialFinish);
  const [usage, setUsage] = useState("");
  const [description, setDescription] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [quantity, setQuantity] = useState("");
  const [city, setCity] = useState("");
  const [timeline, setTimeline] = useState("");
  const [budget, setBudget] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [preferred, setPreferred] = useState<"phone" | "whatsapp" | "email">("phone");
  const [website, setWebsite] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ref: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formTopRef = useRef<HTMLDivElement>(null);

  const services = sector === "advertising" ? t.servicesAdv : t.servicesMetal;
  const finishLabel = finish === "unsure" ? t.finishUnsure : getFinish(finish) ? (isAr ? getFinish(finish)!.ar : getFinish(finish)!.en) : "";
  const usageLabel =
    usage === "indoor" ? t.usageIndoor : usage === "outdoor" ? t.usageOutdoor : usage === "both" ? t.usageBoth : "";

  const errorsView = useMemo(() => errors, [errors]);

  function scrollTop() {
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function chooseSector(next: Sector) {
    setSector(next);
    setService("");
    setErrors((prev) => ({ ...prev, sector: undefined, service: undefined }));
  }

  function validateStep(current: 1 | 2 | 3): Errors {
    const next: Errors = {};
    if (current === 1) {
      if (!sector) next.sector = t.errors.sector;
      if (!service) next.service = t.errors.service;
    }
    if (current === 2) {
      if (description.trim().length < 10) next.description = t.errors.desc;
    }
    if (current === 3) {
      if (name.trim().length < 2) next.name = t.errors.name;
      const digits = digitsOf(phone);
      if (!PHONE_RE.test(phone.trim()) || digits.length < 8 || digits.length > 15) next.phone = t.errors.phone;
      if (email.trim() && !EMAIL_RE.test(email.trim())) next.email = t.errors.email;
      if (preferred === "email" && !email.trim()) next.email = t.errors.email;
    }
    return next;
  }

  function goNext() {
    const found = validateStep(step);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s));
    scrollTop();
  }

  function goPrev() {
    setErrors({});
    setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s));
    scrollTop();
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!picked) return;
    if (!ALLOWED_UPLOAD_TYPES[picked.type]) {
      setErrors((prev) => ({ ...prev, attachment: t.errors.fileType }));
      setFile(null);
      return;
    }
    if (picked.size > MAX_UPLOAD_BYTES) {
      setErrors((prev) => ({ ...prev, attachment: t.errors.fileSize }));
      setFile(null);
      return;
    }
    setErrors((prev) => ({ ...prev, attachment: undefined }));
    setFile(picked);
  }

  function removeFile() {
    setFile(null);
    setErrors((prev) => ({ ...prev, attachment: undefined }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function serverMessage(code: string | undefined, fallback: string): string {
    if (code === "file_type") return t.errors.fileType;
    if (code === "file_size") return t.errors.fileSize;
    return fallback;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    // نتحقق من كل الخطوات قبل الإرسال
    const stepErrors = { ...validateStep(1), ...validateStep(2), ...validateStep(3) };
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      if (stepErrors.sector || stepErrors.service) setStep(1);
      else if (stepErrors.description) setStep(2);
      scrollTop();
      return;
    }
    if (!sector) return;

    setSubmitting(true);
    setErrors({});
    try {
      const fd = new FormData();
      fd.set("sector", sector);
      fd.set("service", service);
      fd.set("description", description.trim());
      fd.set("finish", sector === "metal" ? finishLabel : "");
      fd.set("usage", sector === "metal" ? usageLabel : "");
      fd.set("dimensions", dimensions.trim());
      fd.set("quantity", quantity.trim());
      fd.set("city", city.trim());
      fd.set("timeline", timeline);
      fd.set("budget", budget.trim());
      fd.set("name", name.trim());
      fd.set("company", company.trim());
      fd.set("phone", phone.trim());
      fd.set("email", email.trim());
      fd.set("preferred_contact", preferred);
      fd.set("privacy_notice_version", noticeVersion);
      fd.set("marketing_consent", marketingConsent ? "1" : "0");
      fd.set("website", website);
      if (file) fd.set("attachment", file);

      const response = await fetch("/api/quotes", { method: "POST", body: fd });
      const payload = (await response.json().catch(() => null)) as
        | { ok: true; ref: string }
        | { ok: false; error?: string; fields?: Record<string, string> }
        | null;

      if (response.ok && payload && payload.ok === true) {
        setResult({ ref: payload.ref });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (payload && "fields" in payload && payload.fields) {
        const mapped: Errors = {};
        const f = payload.fields;
        if (f.sector) mapped.sector = t.errors.sector;
        if (f.service) mapped.service = t.errors.service;
        if (f.description) mapped.description = t.errors.desc;
        if (f.name) mapped.name = t.errors.name;
        if (f.phone) mapped.phone = t.errors.phone;
        if (f.email) mapped.email = t.errors.email;
        if (f.attachment) mapped.attachment = serverMessage(f.attachment, t.errors.fileType);
        if (Object.keys(mapped).length === 0) mapped.form = t.errors.generic;
        setErrors(mapped);
        if (mapped.sector || mapped.service) setStep(1);
        else if (mapped.description) setStep(2);
        scrollTop();
      } else {
        setErrors({ form: t.errors.generic });
      }
    } catch {
      setErrors({ form: t.errors.generic });
    } finally {
      setSubmitting(false);
    }
  }

  /* ─────────────── شاشة النجاح ─────────────── */
  if (result) {
    const waNumber = sector === "advertising" ? SITE.advertising.primary.intl : SITE.metal.primary.intl;
    const waText = `${t.success.waText} ${result.ref}`;
    return (
      <div ref={formTopRef} className="card-light relative overflow-hidden p-7 text-center sm:p-12">
        <div className="pointer-events-none absolute -end-20 -top-24 h-64 w-64 rounded-full bg-gold/15 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gold/15 text-gold-700">
          <CheckCircle2 className="h-10 w-10" />
        </div>
        <h2 className="relative mt-6 font-display text-2xl font-extrabold text-ink sm:text-3xl">{t.success.title}</h2>
        <p className="relative mx-auto mt-3 max-w-md text-[15px] leading-8 text-ink/60">{t.success.desc}</p>

        <div className="relative mx-auto mt-7 w-full max-w-sm rounded-2xl border border-dashed border-gold-600/50 bg-gold/[0.07] px-5 py-4">
          <p className="text-xs font-semibold text-ink/55">{t.success.refLabel}</p>
          <p className="mt-1 font-display text-2xl font-extrabold tracking-wider text-ink" dir="ltr">
            {result.ref}
          </p>
        </div>
        <p className="relative mt-3 text-xs text-ink/45">{t.success.keepRef}</p>

        <div className="relative mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
          <a href={waLink(waNumber, waText)} target="_blank" rel="noopener noreferrer" className="btn-gold">
            {t.success.whatsapp}
          </a>
          <Link href={localePath(locale, "/")} className="btn-outline-dark">
            {t.success.home}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setStep(1);
            setSector("");
            setService("");
            setFinish("");
            setUsage("");
            setDescription("");
            setDimensions("");
            setQuantity("");
            setCity("");
            setTimeline("");
            setBudget("");
            setName("");
            setCompany("");
            setPhone("");
            setEmail("");
            setPreferred("phone");
            setMarketingConsent(false);
            setFile(null);
            setErrors({});
          }}
          className="relative mt-5 text-sm font-semibold text-gold-700 underline-offset-4 transition hover:text-ink hover:underline"
        >
          {t.success.again}
        </button>
      </div>
    );
  }

  const steps = [t.steps[0], t.steps[1], t.steps[2]];
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div ref={formTopRef} className="scroll-mt-28">
      {/* شريط الخطوات */}
      <ol className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
        {steps.map((label, index) => {
          const n = (index + 1) as 1 | 2 | 3;
          const done = step > n;
          const active = step === n;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => {
                  if (n < step) {
                    setErrors({});
                    setStep(n);
                  }
                }}
                disabled={n > step}
                className={cn(
                  "flex w-full flex-col items-start gap-2 rounded-2xl border px-3 py-3 text-start transition-all duration-300 sm:flex-row sm:items-center sm:gap-3 sm:px-4",
                  active
                    ? "border-ink bg-ink text-ivory shadow-card"
                    : done
                      ? "border-gold/50 bg-gold/10 text-ink"
                      : "border-ink/10 bg-white/60 text-ink/45",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    active ? "bg-gold text-ink" : done ? "bg-gold text-ink" : "bg-ink/[0.07] text-ink/45",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : `0${n}`}
                </span>
                <span className="text-[11px] font-semibold leading-5 sm:text-[13px]">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <form onSubmit={handleSubmit} noValidate className="card-light p-5 sm:p-8">
        {/* ────────────── الخطوة 1 ────────────── */}
        {step === 1 && (
          <div className="animate-fade-up" style={{ animationDuration: "0.45s" }}>
            <h2 className="font-display text-xl font-extrabold text-ink sm:text-[22px]">
              <span className="text-gold-700" dir="ltr">
                01
              </span>{" "}
              — {t.steps[0]}
            </h2>

            <fieldset className="mt-6">
              <legend className="field-label">{t.sectorLabel}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { key: "metal", title: t.sectorMetal, desc: t.sectorMetalDesc, Icon: Building2 },
                    { key: "advertising", title: t.sectorAdv, desc: t.sectorAdvDesc, Icon: Megaphone },
                  ] as const
                ).map(({ key, title, desc, Icon }) => {
                  const active = sector === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => chooseSector(key)}
                      aria-pressed={active}
                      className={cn(
                        "group relative flex items-start gap-4 rounded-2xl border-2 p-4 text-start transition-all duration-300 sm:p-5",
                        active
                          ? "border-gold-600 bg-gold/[0.08] shadow-[0_14px_40px_-24px_rgba(217,158,0,0.7)]"
                          : "border-ink/10 bg-white hover:border-ink/25 hover:bg-ivory/60",
                        errorsView.sector && !sector && "border-red-400",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors",
                          active ? "bg-ink text-gold" : "bg-ink/[0.06] text-ink/60 group-hover:text-ink",
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-[15px] font-bold text-ink sm:text-base">{title}</span>
                        <span className="mt-1 block text-[12.5px] leading-6 text-ink/55">{desc}</span>
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                          active ? "border-gold-600 bg-gold-600 text-white" : "border-ink/20",
                        )}
                      >
                        {active && <Check className="h-3 w-3" strokeWidth={3.5} />}
                      </span>
                    </button>
                  );
                })}
              </div>
              {errorsView.sector && <p className="mt-2 text-[13px] font-medium text-red-600">{errorsView.sector}</p>}
            </fieldset>

            <div className="mt-6">
              <label htmlFor="service" className="field-label">
                {t.serviceLabel} <span className="text-gold-700">*</span>
              </label>
              <select
                id="service"
                name="service"
                value={service}
                onChange={(e) => {
                  setService(e.target.value);
                  setErrors((prev) => ({ ...prev, service: undefined }));
                }}
                className={cn("field", errorsView.service && "field-error")}
                aria-invalid={Boolean(errorsView.service)}
              >
                <option value="">{t.servicePlaceholder}</option>
                {services.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {errorsView.service && <p className="mt-2 text-[13px] font-medium text-red-600">{errorsView.service}</p>}
            </div>

            {sector === "metal" && (
              <div className="mt-6 grid animate-fade-in gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="finish" className="field-label">
                    {t.finishLabel} <span className="font-normal text-ink/40">({dict.common.optional})</span>
                  </label>
                  <select
                    id="finish"
                    name="finish"
                    value={finish}
                    onChange={(e) => setFinish(e.target.value)}
                    className="field"
                  >
                    <option value="">{t.finishPlaceholder}</option>
                    {FINISHES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {isAr ? f.ar : f.en} — {isAr ? f.subAr : f.subEn}
                      </option>
                    ))}
                    <option value="unsure">{t.finishUnsure}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="usage" className="field-label">
                    {t.usageLabel} <span className="font-normal text-ink/40">({dict.common.optional})</span>
                  </label>
                  <select id="usage" name="usage" value={usage} onChange={(e) => setUsage(e.target.value)} className="field">
                    <option value="">—</option>
                    <option value="indoor">{t.usageIndoor}</option>
                    <option value="outdoor">{t.usageOutdoor}</option>
                    <option value="both">{t.usageBoth}</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ────────────── الخطوة 2 ────────────── */}
        {step === 2 && (
          <div className="animate-fade-up" style={{ animationDuration: "0.45s" }}>
            <h2 className="font-display text-xl font-extrabold text-ink sm:text-[22px]">
              <span className="text-gold-700" dir="ltr">
                02
              </span>{" "}
              — {t.steps[1]}
            </h2>

            <div className="mt-6">
              <label htmlFor="description" className="field-label">
                {t.descLabel} <span className="text-gold-700">*</span>
              </label>
              <textarea
                id="description"
                name="description"
                rows={5}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errorsView.description) setErrors((prev) => ({ ...prev, description: undefined }));
                }}
                placeholder={t.descPlaceholder}
                className={cn("field resize-y leading-8", errorsView.description && "field-error")}
                aria-invalid={Boolean(errorsView.description)}
              />
              <div className="mt-1.5 flex items-center justify-between gap-3">
                {errorsView.description ? (
                  <p className="text-[13px] font-medium text-red-600">{errorsView.description}</p>
                ) : (
                  <span />
                )}
                <span className="text-[11px] text-ink/35" dir="ltr">
                  {description.trim().length} / 4000
                </span>
              </div>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="dimensions" className="field-label">
                  {t.dimsLabel}
                </label>
                <input
                  id="dimensions"
                  name="dimensions"
                  type="text"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder={t.dimsPlaceholder}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="quantity" className="field-label">
                  {t.qtyLabel}
                </label>
                <input
                  id="quantity"
                  name="quantity"
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder={sector === "advertising" ? t.qtyAdvPlaceholder : t.qtyPlaceholder}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="city" className="field-label">
                  {t.cityLabel}
                </label>
                <input
                  id="city"
                  name="city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t.cityPlaceholder}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="timeline" className="field-label">
                  {t.timelineLabel}
                </label>
                <select id="timeline" name="timeline" value={timeline} onChange={(e) => setTimeline(e.target.value)} className="field">
                  <option value="">—</option>
                  {t.timelineOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="budget" className="field-label">
                  {t.budgetLabel}
                </label>
                <input
                  id="budget"
                  name="budget"
                  type="text"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder={t.budgetPlaceholder}
                  className="field sm:max-w-xs"
                />
              </div>
            </div>

            {/* المرفق */}
            <div className="mt-6">
              <p className="field-label">{t.fileLabel}</p>
              <input
                ref={fileInputRef}
                id="attachment"
                name="attachment"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={onFileChange}
                className="sr-only"
                tabIndex={-1}
              />
              {file ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold-600/40 bg-gold/[0.07] px-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-gold">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink" dir="auto">
                        {file.name}
                      </p>
                      <p className="text-xs text-ink/45" dir="ltr">
                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={removeFile}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/70 transition hover:border-red-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.fileRemove}
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="attachment"
                  className={cn(
                    "flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed px-4 py-5 transition-colors sm:px-5",
                    errorsView.attachment ? "border-red-400 bg-red-50/40" : "border-ink/15 bg-ivory/50 hover:border-gold-600 hover:bg-gold/[0.05]",
                  )}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-gold">
                    <Paperclip className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{t.fileChoose}</span>
                    <span className="mt-0.5 block text-xs leading-6 text-ink/50">{t.fileHint}</span>
                  </span>
                </label>
              )}
              {errorsView.attachment && <p className="mt-2 text-[13px] font-medium text-red-600">{errorsView.attachment}</p>}
            </div>
          </div>
        )}

        {/* ────────────── الخطوة 3 ────────────── */}
        {step === 3 && (
          <div className="animate-fade-up" style={{ animationDuration: "0.45s" }}>
            <h2 className="font-display text-xl font-extrabold text-ink sm:text-[22px]">
              <span className="text-gold-700" dir="ltr">
                03
              </span>{" "}
              — {t.steps[2]}
            </h2>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="field-label">
                  {t.nameLabel} <span className="text-gold-700">*</span>
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorsView.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder={t.namePlaceholder}
                  className={cn("field", errorsView.name && "field-error")}
                  aria-invalid={Boolean(errorsView.name)}
                />
                {errorsView.name && <p className="mt-2 text-[13px] font-medium text-red-600">{errorsView.name}</p>}
              </div>
              <div>
                <label htmlFor="company" className="field-label">
                  {t.companyLabel}
                </label>
                <input
                  id="company"
                  name="company"
                  type="text"
                  autoComplete="organization"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={t.companyPlaceholder}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="phone" className="field-label">
                  {t.phoneLabel} <span className="text-gold-700">*</span>
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errorsView.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  placeholder={t.phonePlaceholder}
                  className={cn("field text-start", errorsView.phone && "field-error")}
                  aria-invalid={Boolean(errorsView.phone)}
                />
                {errorsView.phone && <p className="mt-2 text-[13px] font-medium text-red-600">{errorsView.phone}</p>}
              </div>
              <div>
                <label htmlFor="email" className="field-label">
                  {t.emailLabel}
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorsView.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder={t.emailPlaceholder}
                  className={cn("field text-start", errorsView.email && "field-error")}
                  aria-invalid={Boolean(errorsView.email)}
                />
                {errorsView.email && <p className="mt-2 text-[13px] font-medium text-red-600">{errorsView.email}</p>}
              </div>
            </div>

            <fieldset className="mt-6">
              <legend className="field-label">{t.prefLabel}</legend>
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-ink/10 bg-ivory/60 p-1.5">
                {(
                  [
                    { key: "phone", label: t.prefPhone },
                    { key: "whatsapp", label: t.prefWhatsapp },
                    { key: "email", label: t.prefEmail },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setPreferred(opt.key)}
                    aria-pressed={preferred === opt.key}
                    className={cn(
                      "rounded-xl px-2 py-2.5 text-[13px] font-semibold transition-all duration-300 sm:text-sm",
                      preferred === opt.key ? "bg-ink text-ivory shadow-md" : "text-ink/55 hover:text-ink",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* ملخص الطلب */}
            <div className="mt-6 rounded-2xl border border-ink/10 bg-ivory/70 p-5">
              <p className="flex items-center gap-2 text-xs font-bold text-gold-700">
                <User className="h-3.5 w-3.5" />
                {t.summaryTitle}
              </p>
              <dl className="mt-3 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                {[
                  { label: t.summarySector, value: sector === "advertising" ? t.sectorAdv : t.sectorMetal },
                  { label: t.summaryService, value: service || t.summaryEmpty },
                  ...(sector === "metal"
                    ? [
                        { label: t.summaryFinish, value: finishLabel || t.summaryEmpty },
                        { label: t.summaryUsage, value: usageLabel || t.summaryEmpty },
                      ]
                    : []),
                  { label: t.summaryCity, value: city.trim() || t.summaryEmpty },
                ].map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-3 border-b border-dashed border-ink/10 pb-2">
                    <dt className="shrink-0 text-ink/50">{row.label}</dt>
                    <dd className="truncate text-end font-semibold text-ink">{row.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 line-clamp-3 text-[13px] leading-7 text-ink/55">{description}</p>
            </div>

            {/* الإقرار بإشعار الخصوصية + موافقة تسويقية منفصلة (PDPL) */}
            <div className="mt-6 space-y-3 rounded-2xl border border-ink/10 bg-ivory/60 p-4">
              <input type="hidden" name="privacy_notice_version" value={noticeVersion} />
              <p className="text-[12.5px] leading-7 text-ink/65">
                {isAr ? (
                  <>
                    بإرسال الطلب أقرّ بأنني اطّلعت على{" "}
                    <Link href={localePath(locale, "/privacy")} target="_blank" className="font-semibold text-gold-700 underline underline-offset-2">
                      إشعار الخصوصية
                    </Link>{" "}
                    (الإصدار {noticeVersion}) وأوافق على معالجة بياناتي للرد على طلبي.
                  </>
                ) : (
                  <>
                    By submitting, I confirm I have read the{" "}
                    <Link href={localePath(locale, "/privacy")} target="_blank" className="font-semibold text-gold-700 underline underline-offset-2">
                      Privacy Notice
                    </Link>{" "}
                    (version {noticeVersion}) and agree to processing for responding to my request.
                  </>
                )}
              </p>
              <label htmlFor="marketing-consent" className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-6 text-ink/65">
                <input
                  id="marketing-consent"
                  name="marketing_consent"
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(e) => setMarketingConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#d99e00]"
                />
                <span>
                  {isAr
                    ? "أوافق اختياريًا على استلام رسائل تسويقية وعروض من المؤسسة، ويمكنني سحب الموافقة في أي وقت. (منفصلة عن إرسال الطلب)"
                    : "I optionally agree to receive marketing messages and offers, and I can withdraw consent at any time. (Separate from submitting the request)"}
                </span>
              </label>
            </div>

            {/* فخ الروبوتات */}
            <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="website">{t.honeypot}</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            {errorsView.form && (
              <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {errorsView.form}
              </p>
            )}
          </div>
        )}

        {/* أزرار التنقل */}
        <div className="mt-8 flex flex-col-reverse items-stretch gap-3 border-t border-ink/[0.07] pt-6 sm:flex-row sm:items-center sm:justify-between">
          {step > 1 ? (
            <button type="button" onClick={goPrev} className="btn-outline-dark">
              <BackIcon className="h-4 w-4" />
              {t.prev}
            </button>
          ) : (
            <span className="hidden sm:block" />
          )}

          {step < 3 ? (
            <button type="button" onClick={goNext} className="btn-gold">
              {t.next}
              <NextIcon className="h-4 w-4" />
            </button>
          ) : (
            <button type="submit" disabled={submitting} className="btn-gold disabled:cursor-not-allowed disabled:opacity-70">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.submitting}
                </>
              ) : (
                <>
                  {t.submit}
                  <NextIcon className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs leading-6 text-ink/45">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
          {t.privacy}
        </p>
      </form>
    </div>
  );
}
