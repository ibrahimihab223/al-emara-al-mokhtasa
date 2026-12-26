import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "لوحة التحكم | مؤسسة العمارة المختصة",
  robots: { index: false, follow: false },
};

/** تخطيط لوحة التحكم — عربية دائمًا باتجاه RTL */
export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const dir = locale === "en" ? "/en" : "/ar";
  return (
    <div dir="rtl" lang="ar" data-base={dir} className="min-h-screen bg-[#0c0d0f] font-body text-ivory antialiased">
      {children}
    </div>
  );
}
