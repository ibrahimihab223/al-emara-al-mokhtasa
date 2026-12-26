"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound, Loader2, Mail } from "lucide-react";
import {
  forgotPasswordAction,
  resetPasswordAction,
  type ForgotState,
  type ResetState,
} from "@/app/(site)/[locale]/admin/account-actions";

export function ForgotPasswordForm({ locale }: { locale: "ar" | "en" }) {
  const [state, formAction, pending] = useActionState<ForgotState | undefined, FormData>(forgotPasswordAction, undefined);
  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div>
        <label htmlFor="forgot-email" className="mb-2 block text-sm font-semibold text-ivory/80">
          البريد الإلكتروني المسجل
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          dir="ltr"
          required
          placeholder={locale === "ar" ? "بريدك الإلكتروني" : "Your email address"}
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory focus:border-gold focus:outline-none"
        />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {state.error}
        </p>
      )}
      {state?.message && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs leading-6 text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-gold w-full py-3">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
        إرسال طلب إعادة التعيين
      </button>
      <Link href={`/${locale}/admin/login`} className="block text-center text-xs text-ivory/50 hover:text-gold">
        العودة إلى تسجيل الدخول
      </Link>
    </form>
  );
}

export function ResetPasswordForm({ locale, token }: { locale: "ar" | "en"; token: string }) {
  const [state, formAction, pending] = useActionState<ResetState | undefined, FormData>(resetPasswordAction, undefined);
  return (
    <form action={formAction} className="mt-6 space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="reset-pw" className="mb-2 block text-sm font-semibold text-ivory/80">
          كلمة المرور الجديدة (12 حرفًا فأكثر)
        </label>
        <input
          id="reset-pw"
          name="password"
          type="password"
          dir="ltr"
          required
          autoComplete="new-password"
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory focus:border-gold focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="reset-confirm" className="mb-2 block text-sm font-semibold text-ivory/80">
          تأكيد كلمة المرور
        </label>
        <input
          id="reset-confirm"
          name="confirm"
          type="password"
          dir="ltr"
          required
          autoComplete="new-password"
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory focus:border-gold focus:outline-none"
        />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending || !token} className="btn-gold w-full py-3">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        حفظ كلمة المرور الجديدة
      </button>
    </form>
  );
}
