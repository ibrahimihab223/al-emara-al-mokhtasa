import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { ForgotPasswordForm } from "@/components/admin/ForgotResetForms";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function ForgotPasswordPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await getSession();
  if (session) redirect(`/${locale}/admin/account`);

  return (
    <main className="hero-glow relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-16">
      <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="relative w-full max-w-md rounded-[28px] border border-white/10 bg-white/[0.035] p-7 shadow-lift backdrop-blur-xl sm:p-9">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-ink">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-gold-300">استعادة الوصول</p>
            <h1 className="font-display text-xl font-extrabold text-ivory">نسيت كلمة المرور</h1>
          </div>
        </div>
        <p className="mt-4 text-xs leading-7 text-ivory/55">
          لا نكشف وجود الحسابات ولا نرسل كلمات مرور عبر البريد. عند تقديم الطلب يُنشئ مدير النظام رابط إعادة تعيين مؤقتًا لمدة 30 دقيقة ويسلمه عبر قناة موثوقة.
        </p>
        <ForgotPasswordForm locale={locale} />
      </div>
    </main>
  );
}
