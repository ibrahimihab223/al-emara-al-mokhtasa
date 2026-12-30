import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { RegisterForm } from "@/components/site/RegisterForm";
import { getSession } from "@/lib/auth";
import { getDictionary, isLocale, localePath, type Locale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale: raw } = await params;
  const locale: Locale = raw === "en" ? "en" : "ar";
  const dict = getDictionary(locale);
  return buildPageMetadata(locale, {
    title: `${dict.common.registerTitle} | Al Emara Al Mokhtasa`,
    description: dict.common.registerDesc,
    path: "/register",
  });
}

export default async function RegisterPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale: Locale = raw === "en" ? "en" : "ar";
  const session = await getSession().catch(() => null);

  // إذا كان المستخدم مسجل دخول بالفعل، يُحوَّل إلى اللوحة أو الرئيسية
  if (session) {
    redirect(localePath(locale, "/admin"));
  }

  const dict = getDictionary(locale);

  return (
    <main className="hero-glow relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-16">
      <div className="blueprint-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="pointer-events-none absolute start-1/2 top-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />

      <div className="relative w-full max-w-md">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.035] p-7 shadow-lift backdrop-blur-xl sm:p-9">
          <div className="flex items-center gap-3 mb-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-ink">
              <UserPlus className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-gold-300">{dict.common.orgTag}</p>
              <h1 className="font-display text-2xl font-extrabold text-ivory">{dict.common.registerTitle}</h1>
            </div>
          </div>
          <p className="mb-6 text-sm leading-7 text-ivory/55">{dict.common.registerDesc}</p>
          <RegisterForm locale={locale} />
        </div>
        <p className="mt-4 text-center text-[11px] leading-6 text-ivory/35">
          {dict.common.registerNote}
        </p>
      </div>
    </main>
  );
}
