"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Lock, Loader2, ArrowLeft, ShieldCheck, RotateCcw } from "lucide-react";
import { loginAction, verifyMfaAction, type LoginState } from "@/app/(site)/[locale]/admin/actions";

export function LoginForm({ locale, next, resetOk }: { locale: "ar" | "en"; next?: string; resetOk?: boolean }) {
  const [loginState, loginFormAction, loginPending] = useActionState<LoginState | undefined, FormData>(loginAction, undefined);
  const [mfaState, mfaFormAction, mfaPending] = useActionState<LoginState | undefined, FormData>(verifyMfaAction, undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [cancelledMfa, setCancelledMfa] = useState(false);

  const activeMfa = !cancelledMfa && ((loginState?.mfaRequired && !mfaState?.mfaExpired) || mfaState?.mfaRequired);

  if (activeMfa) {
    const err = mfaState?.error;
    return (
      <form action={mfaFormAction} className="mt-7 space-y-4">
        <input type="hidden" name="locale" value={locale} />
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <div className="rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-xs leading-6 text-ivory/80">
          <p className="flex items-center gap-2 font-bold text-gold-300">
            <ShieldCheck className="h-4 w-4" />
            مطلوب التحقق بخطوتين (MFA)
          </p>
          <p className="mt-1 text-ivory/60">
            أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة، أو أحد رموز الاسترداد الأحادية (<span dir="ltr">XXXXX-XXXXX</span>).
          </p>
        </div>

        <div>
          <label htmlFor="mfa-code" className="mb-2 block text-sm font-semibold text-ivory/80">
            رمز التحقق
          </label>
          <input
            id="mfa-code"
            name="code"
            type="text"
            dir="ltr"
            required
            autoComplete="one-time-code"
            placeholder="123456 أو XXXXX-XXXXX"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center font-display text-lg tracking-widest text-ivory placeholder:text-xs placeholder:tracking-normal placeholder:text-ivory/25 transition focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/15"
          />
        </div>

        {err && (
          <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-200">
            {err}
          </p>
        )}

        <button type="submit" disabled={mfaPending} className="btn-gold w-full py-3.5 disabled:cursor-not-allowed disabled:opacity-70">
          {mfaPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              جارٍ تأكيد الرمز…
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" />
              تأكيد الدخول
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setCancelledMfa(true);
            setCode("");
          }}
          className="flex w-full items-center justify-center gap-2 text-xs text-ivory/50 transition hover:text-gold"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          إعادة إدخال البريد وكلمة المرور
        </button>
      </form>
    );
  }

  const displayError = mfaState?.mfaExpired ? mfaState.error : loginState?.error;

  return (
    <form
      action={(fd) => {
        setCancelledMfa(false);
        loginFormAction(fd);
      }}
      className="mt-7 space-y-4"
    >
      <input type="hidden" name="locale" value={locale} />
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {resetOk && (
        <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs leading-6 text-emerald-200">
          تم تعيين كلمة المرور الجديدة بنجاح. سجّل الدخول الآن.
        </p>
      )}

      <div>
        <label htmlFor="admin-email" className="mb-2 block text-sm font-semibold text-ivory/80">
          البريد الإلكتروني
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          dir="ltr"
          required
          autoComplete="username"
          placeholder={locale === "ar" ? "بريد المسؤول الإلكتروني" : "Admin email address"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-start text-[15px] text-ivory placeholder:text-ivory/25 transition focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/15"
        />
      </div>
      <div>
        <label htmlFor="admin-password" className="mb-2 block text-sm font-semibold text-ivory/80">
          كلمة المرور
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          dir="ltr"
          required
          autoComplete="current-password"
          placeholder="••••••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-start text-[15px] text-ivory placeholder:text-ivory/25 transition focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/15"
        />
      </div>

      {displayError && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-200">
          {displayError}
        </p>
      )}

      <button type="submit" disabled={loginPending} className="btn-gold w-full py-3.5 disabled:cursor-not-allowed disabled:opacity-70">
        {loginPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            جارٍ التحقق…
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" />
            تسجيل الدخول
          </>
        )}
      </button>

      <div className="flex items-center justify-between pt-1 text-xs text-ivory/45">
        <Link href={`/${locale}/admin/forgot-password`} className="transition hover:text-gold">
          نسيت كلمة المرور؟
        </Link>
        <Link href={`/${locale}`} className="inline-flex items-center gap-1.5 transition hover:text-gold">
          <ArrowLeft className="h-3.5 w-3.5 rotate-180" />
          العودة للموقع
        </Link>
      </div>
    </form>
  );
}
