import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { LoginForm } from "@/components/admin/LoginForm";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminLoginPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw === "en" ? "en" : "ar";
  const session = await getSession();
  if (session) redirect(`/${locale}/admin`);

  const sp = await searchParams;
  const nextParam = typeof sp.next === "string" ? sp.next : "";
  const resetOk = sp.reset === "1";

  return (
    <main className="hero-glow relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-16">
      <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="pointer-events-none absolute start-1/2 top-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />

      <div className="relative w-full max-w-md">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.035] p-7 shadow-lift backdrop-blur-xl sm:p-9">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-ink">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-gold-300">مؤسسة العمارة المختصة</p>
              <h1 className="font-display text-2xl font-extrabold text-ivory">لوحة التحكم</h1>
            </div>
          </div>
          <p className="mt-4 text-sm leading-7 text-ivory/55">
            منطقة محمية لفريق المؤسسة لمتابعة طلبات عروض الأسعار والرسائل وإدارة الخصوصية والأمان.
          </p>
          <LoginForm locale={locale} next={nextParam || undefined} resetOk={resetOk} />
        </div>
        <p className="mt-4 text-center text-[11px] leading-6 text-ivory/35">
          تُدار الجلسات والصلاحيات على الخادم مع تسجيل محاولات الدخول وتفعيل التحقق بخطوتين (MFA) من داخل الحساب.
        </p>
      </div>
    </main>
  );
}
