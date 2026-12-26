"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, User } from "lucide-react";
import Link from "next/link";
import { registerAction, type RegisterState } from "@/app/(site)/[locale]/(public)/register/actions";
import { useI18n } from "@/components/providers";
import { localePath } from "@/lib/i18n";

export function RegisterForm({ locale }: { locale: "ar" | "en" }) {
  const { dict } = useI18n();
  const [state, formAction, pending] = useActionState<RegisterState | undefined, FormData>(registerAction, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />

      {state?.error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs leading-6 text-red-200">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs leading-6 text-emerald-200">
          <p className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-4 w-4" />
            {dict.common.registerSuccess}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-name" className="mb-2 block text-sm font-semibold text-ivory/80">
            {dict.common.nameLabel}
          </label>
          <input
            id="reg-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            placeholder={dict.common.namePlaceholder}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory transition focus:border-gold focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="reg-email" className="mb-2 block text-sm font-semibold text-ivory/80">
            {dict.common.emailLabel}
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            placeholder={dict.common.emailPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory transition focus:border-gold focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="reg-password" className="mb-2 block text-sm font-semibold text-ivory/80">
          {dict.common.passwordLabel}
        </label>
        <div className="relative">
          <input
            id="reg-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            placeholder={dict.common.passwordPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory pr-12 transition focus:border-gold focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? dict.common.passwordToggleHide : dict.common.passwordToggleShow}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ivory/40 transition hover:text-gold"
          >
            {showPassword ? "🙈" : "👁️"}
          </button>
        </div>
        <p className="mt-1 text-[10px] text-ivory/45">
          {dict.common.passwordPlaceholder}
        </p>
      </div>

      <div>
        <label htmlFor="reg-confirm-password" className="mb-2 block text-sm font-semibold text-ivory/80">
          {dict.common.confirmPasswordLabel}
        </label>
        <div className="relative">
          <input
            id="reg-confirm-password"
            name="confirm_password"
            type={showConfirm ? "text" : "password"}
            required
            autoComplete="new-password"
            placeholder={dict.common.confirmPasswordPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory pr-12 transition focus:border-gold focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((s) => !s)}
            aria-label={showConfirm ? dict.common.confirmToggleHide : dict.common.confirmToggleShow}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ivory/40 transition hover:text-gold"
          >
            {showConfirm ? "🙈" : "👁️"}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-role" className="mb-2 block text-sm font-semibold text-ivory/80">
            {dict.common.roleLabel}
          </label>
          <select id="reg-role" name="role" defaultValue="sales_employee" className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-ivory transition focus:border-gold focus:outline-none">
            <option value="sales_employee">{dict.common.roleSalesEmployee}</option>
            <option value="employee">{dict.common.roleEmployee}</option>
            <option value="customer">{dict.common.roleCustomer}</option>
            <option value="supplier">{dict.common.roleSupplier}</option>
          </select>
        </div>
        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 cursor-select-none">
            <input name="accept_terms" type="checkbox" className="accent-gold" />
            <span className="text-xs text-ivory/70 leading-relaxed">
              {dict.common.termsText}{" "}
              <Link href={localePath(locale, "/privacy")} className="text-gold hover:underline">شروط الاستخدام وإشعار الخصوصية</Link>
            </span>
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="btn-gold w-full py-3.5 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {dict.common.registerPending}
          </>
        ) : (
          <>
            <User className="h-4 w-4" />
            {dict.common.registerButton}
          </>
        )}
      </button>

      <p className="mt-4 text-center text-xs leading-6 text-ivory/55">
        {dict.common.loginLink}
      </p>
      <Link
        href={localePath(locale, "/admin/login")}
        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-ivory/75 transition hover:border-gold/50 hover:text-gold"
      >
        <ArrowLeft className="h-3 w-3" />
        {dict.common.backToLogin}
      </Link>
    </form>
  );
}
