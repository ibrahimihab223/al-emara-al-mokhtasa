import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "404 | مؤسسة العمارة المختصة",
  robots: { index: false },
};

/** صفحة 404 عامة (خارج نظام اللغات) — تصميم داكن بسيط */
export default function GlobalNotFound() {
  return (
    <html lang="ar" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#09090A",
          color: "#F4F0E8",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif",
          textAlign: "center",
          padding: "24px",
        }}
      >
        <main>
          <p style={{ margin: 0, color: "#F2B300", fontWeight: 700, letterSpacing: "0.2em", fontSize: 13 }}>404</p>
          <h1 style={{ margin: "14px 0 8px", fontSize: 32 }}>الصفحة غير موجودة</h1>
          <p style={{ margin: "0 0 6px", color: "rgba(244,240,232,0.6)" }}>يبدو أن الرابط الذي تحاول الوصول إليه غير متاح أو تم نقله.</p>
          <p style={{ margin: "0 0 22px", color: "rgba(244,240,232,0.6)" }} dir="ltr">
            The page you are looking for is unavailable or has been moved.
          </p>
          <a
            href="/ar"
            style={{
              display: "inline-block",
              background: "#F2B300",
              color: "#09090A",
              textDecoration: "none",
              fontWeight: 700,
              padding: "12px 26px",
              borderRadius: 999,
            }}
          >
            العودة إلى الرئيسية
          </a>
        </main>
      </body>
    </html>
  );
}
