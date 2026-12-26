"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, Copy, KeyRound, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  changePasswordAction,
  disableMfaAction,
  enableMfaAction,
  type ChangePasswordState,
  type DisableMfaState,
  type EnableMfaState,
} from "@/app/(site)/[locale]/admin/account-actions";

export function ChangePasswordForm({ locale }: { locale: "ar" | "en" }) {
  const [state, formAction, pending] = useActionState<ChangePasswordState | undefined, FormData>(changePasswordAction, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <div>
        <label htmlFor="pw-current" className="mb-1.5 block text-xs font-semibold text-ivory/70">
          كلمة المرور الحالية
        </label>
        <input
          id="pw-current"
          name="current"
          type="password"
          dir="ltr"
          required
          autoComplete="current-password"
          className="w-full rounded-xl border border-white/10 bg-[#14161a] px-4 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pw-next" className="mb-1.5 block text-xs font-semibold text-ivory/70">
            كلمة المرور الجديدة (12 حرفًا فأكثر)
          </label>
          <input
            id="pw-next"
            name="next"
            type="password"
            dir="ltr"
            required
            autoComplete="new-password"
            className="w-full rounded-xl border border-white/10 bg-[#14161a] px-4 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="pw-confirm" className="mb-1.5 block text-xs font-semibold text-ivory/70">
            تأكيد كلمة المرور الجديدة
          </label>
          <input
            id="pw-confirm"
            name="confirm"
            type="password"
            dir="ltr"
            required
            autoComplete="new-password"
            className="w-full rounded-xl border border-white/10 bg-[#14161a] px-4 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
          />
        </div>
      </div>

      <p className="text-[11px] leading-6 text-ivory/45">
        تتطلب السياسة 12 حرفًا على الأقل مع 3 فئات (صغيرة، كبيرة، أرقام، رموز)، دون اسمك أو بريدك، وتُنهي الجلسات الأخرى تلقائيًا.
      </p>

      {state?.error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          تم تحديث كلمة المرور وإبطال الجلسات الأخرى.
        </p>
      )}

      <button type="submit" disabled={pending} className="btn-gold">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        تحديث كلمة المرور
      </button>
    </form>
  );
}

export function EnableMfaForm({ secret, authUri }: { secret: string; authUri: string }) {
  const [state, formAction, pending] = useActionState<EnableMfaState | undefined, FormData>(enableMfaAction, undefined);
  const [copied, setCopied] = useState(false);

  if (state?.recoveryCodes) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-emerald-200">
          <ShieldCheck className="h-5 w-5" />
          تم تفعيل المصادقة الثنائية بنجاح!
        </div>
        <p className="text-xs leading-6 text-ivory/80">
          احفظ رموز الاسترداد التالية في مكان آمن الآن — <strong>لن تظهر مرة أخرى</strong>. كل رمز يُستخدم مرة واحدة عند فقدان تطبيق المصادقة:
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" dir="ltr">
          {state.recoveryCodes.map((c) => (
            <code key={c} className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-2 text-center font-mono text-xs font-bold text-gold-300">
              {c}
            </code>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-gold/25 bg-gold/[0.05] p-5">
      <p className="text-xs leading-7 text-ivory/75">
        1) افتح تطبيق المصادقة (مثل Google Authenticator أو Microsoft Authenticator أو Bitwarden)، وأضف حسابًا يدويًا بالمفتاح التالي:
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-4 py-3" dir="ltr">
        <code data-testid="mfa-secret" className="font-mono text-sm font-bold tracking-wider text-gold-300">{secret.match(/.{1,4}/g)?.join(" ") ?? secret}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(secret);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-ivory/75 hover:border-gold hover:text-gold"
        >
          <Copy className="h-3 w-3" />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <details className="text-[11px] text-ivory/45">
        <summary className="cursor-pointer hover:text-ivory/75">رابط الإعداد الكامل (otpauth URI)</summary>
        <code className="mt-2 block break-all rounded-lg bg-black/30 p-2 font-mono text-[10px] text-ivory/70" dir="ltr">
          {authUri}
        </code>
      </details>

      <form action={formAction} className="space-y-3 border-t border-white/10 pt-4">
        <label htmlFor="totp-confirm" className="block text-xs font-semibold text-ivory/80">
          2) أدخل الرمز الظاهر في التطبيق (6 أرقام) لتأكيد التفعيل:
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id="totp-confirm"
            name="code"
            type="text"
            dir="ltr"
            required
            maxLength={10}
            placeholder="000000"
            className="w-40 rounded-xl border border-white/10 bg-[#14161a] px-4 py-2.5 text-center font-mono text-base tracking-widest text-ivory focus:border-gold focus:outline-none"
          />
          <button type="submit" disabled={pending} className="btn-gold">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            تأكيد وتفعيل MFA
          </button>
        </div>
        {state?.error && (
          <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
            {state.error}
          </p>
        )}
      </form>
    </div>
  );
}

export function DisableMfaForm() {
  const [state, formAction, pending] = useActionState<DisableMfaState | undefined, FormData>(disableMfaAction, undefined);
  return (
    <form action={formAction} className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <p className="flex items-center gap-2 text-xs font-bold text-amber-300">
        <ShieldAlert className="h-4 w-4" />
        تعطيل المصادقة الثنائية (يتطلب كلمة المرور ورمز تحقق حالي)
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          name="password"
          type="password"
          dir="ltr"
          required
          placeholder="كلمة المرور الحالية"
          className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-xs text-ivory focus:border-gold focus:outline-none"
        />
        <input
          name="code"
          type="text"
          dir="ltr"
          required
          placeholder="رمز TOTP أو استرداد"
          className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-xs text-ivory focus:border-gold focus:outline-none"
        />
      </div>
      {state?.error && <p className="text-xs text-red-300">{state.error}</p>}
      {state?.ok && <p className="text-xs text-emerald-300">تم تعطيل المصادقة الثنائية.</p>}
      <button type="submit" disabled={pending} className="rounded-full border border-red-400/35 px-4 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500/15">
        {pending ? "جارٍ التعطيل…" : "تعطيل المصادقة الثنائية"}
      </button>
    </form>
  );
}
