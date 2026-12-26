import Link from "next/link";
import { KeyRound } from "lucide-react";
import { ResetPasswordForm } from "@/components/admin/ForgotResetForms";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResetPasswordPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";

  return (
    <main className="hero-glow relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-16">
      <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="relative w-full max-w-md rounded-[28px] border border-white/10 bg-white/[0.035] p-7 shadow-lift backdrop-blur-xl sm:p-9">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-ink">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-gold-300">رابط صالح لمرة واحدة</p>
            <h1 className="font-display text-xl font-extrabold text-ivory">إعادة تعيين كلمة المرور</h1>
          </div>
        </div>
        {token ? (
          <ResetPasswordForm locale={locale} token={token} />
        ) : (
          <div className="mt-6 space-y-4">
            <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs leading-6 text-red-200">
              الرابط غير مكتمل أو مفقود. اطلب رابطًا جديدًا من مدير النظام.
            </p>
            <Link href={`/${locale}/admin/login`} className="btn-gold w-full py-3">
              العودة إلى تسجيل الدخول
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
