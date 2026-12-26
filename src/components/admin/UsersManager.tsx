"use client";

import { useActionState } from "react";
import { CheckCircle2, KeyRound, Loader2, Mail, UserPlus } from "lucide-react";
import {
  createResetLinkAction,
  createUserAction,
  type CreateUserState,
  type ResetLinkState,
} from "@/app/(site)/[locale]/admin/users-actions";
import { ASSIGNABLE_ROLES, ROLE_LABELS_AR } from "@/lib/rbac";

export function CreateUserForm({ locale, smtpConfigured }: { locale: "ar" | "en"; smtpConfigured: boolean }) {
  const [state, formAction, pending] = useActionState<CreateUserState | undefined, FormData>(createUserAction, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="new-name" className="mb-1.5 block text-xs font-semibold text-ivory/70">
            الاسم الكامل
          </label>
          <input id="new-name" name="name" required className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label htmlFor="new-email" className="mb-1.5 block text-xs font-semibold text-ivory/70">
            البريد الإلكتروني الرسمي
          </label>
          <input id="new-email" name="email" type="email" dir="ltr" required className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="new-role" className="mb-1.5 block text-xs font-semibold text-ivory/70">
            الدور (RBAC)
          </label>
          <select id="new-role" name="role" defaultValue="sales_employee" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none">
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS_AR[r]} ({r})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="new-pw" className="mb-1.5 block text-xs font-semibold text-ivory/70">
            كلمة مرور مخصصة (اختياري)
          </label>
          <input id="new-pw" name="password" type="password" dir="ltr" placeholder="اتركه فارغًا للتوليد التلقائي" className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3.5 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none" />
        </div>
      </div>
      <div className="flex flex-wrap gap-5 text-xs text-ivory/70">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="auto_password" value="1" defaultChecked className="accent-gold" />
          توليد كلمة مرور مؤقتة عشوائية آمنة
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="must_change" value="1" defaultChecked className="accent-gold" />
          إلزام بتغيير كلمة المرور عند أول دخول
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="send_invite" value="1" className="accent-gold" />
          إرسال دعوة/رابط تعيين بالبريد الإلكتروني
          {!smtpConfigured && <span className="text-amber-300">(SMTP غير مُعد — سيُسجَّل كـ skipped)</span>}
        </label>
      </div>
      {state?.error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">{state.error}</p>}
      {state?.ok && (
        <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs leading-6 text-emerald-200">
          <p className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4" />
            تم إنشاء الحساب: <span dir="ltr">{state.createdEmail}</span>
          </p>
          {state.tempPassword && (
            <p className="mt-1">
              كلمة المرور المؤقتة (تظهر مرة واحدة):{" "}
              <code data-testid="created-temp-pw" className="rounded bg-black/40 px-2 py-0.5 font-mono text-gold-300" dir="ltr">
                {state.tempPassword}
              </code>
            </p>
          )}
          {state.emailStatus && <p className="mt-1 text-emerald-100/90">{state.emailStatus}</p>}
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-gold">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        إنشاء مستخدم
      </button>
    </form>
  );
}

export function ResetLinkButton({ locale, userId }: { locale: "ar" | "en"; userId: number }) {
  const [state, formAction, pending] = useActionState<ResetLinkState | undefined, FormData>(createResetLinkAction, undefined);
  return (
    <div className="space-y-1.5">
      <form action={formAction} className="space-y-1.5">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={userId} />
        <label className="flex items-center gap-1.5 text-[10px] text-ivory/55">
          <input type="checkbox" name="send_email" value="1" className="accent-gold" />
          <Mail className="h-3 w-3" /> إرسال الرابط بالبريد
        </label>
        <button type="submit" disabled={pending} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-ivory/75 transition hover:border-gold hover:text-gold">
          {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : <KeyRound className="h-3 w-3" />}
          رابط تعيين (30د)
        </button>
      </form>
      {state?.ok && state.resetPath && (
        <div className="max-w-[260px] rounded-xl border border-gold/30 bg-gold/10 p-2 text-[10px] text-gold-200" dir="ltr">
          <p className="font-bold">استخدمه مرة واحدة (30د):</p>
          <code className="mt-0.5 block break-all select-all text-ivory">{state.resetPath}</code>
        </div>
      )}
      {state?.emailStatus && <p className="max-w-[260px] text-[10px] leading-5 text-emerald-200">{state.emailStatus}</p>}
      {state?.error && <p className="text-[11px] text-red-300">{state.error}</p>}
    </div>
  );
}
