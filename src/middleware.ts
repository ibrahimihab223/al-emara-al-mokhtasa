import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_FILE = /\.[a-zA-Z0-9]+$/;
const isDev = process.env.NODE_ENV !== "production";

/**
 * CSP صارمة عبر nonce (Next.js يقرأ الـ nonce من ترويسة الطلب ويضيفه لسكربتاته الداخلية):
 *  - script-src: self + nonce + strict-dynamic (لا unsafe-inline في الإنتاج؛ unsafe-eval في التطوير فقط).
 *  - object-src 'none'، frame-ancestors 'none'، base-uri 'self'، form-action 'self'.
 */
function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/**
 * الوسيط:
 *  - "/" → "/ar"، والمسارات بلا لغة → "/ar/..."، مع الحفاظ على سلوك إعادة التوجيه الحالي.
 *  - إضافة CSP nonce لصفحات HTML، و Cache-Control: no-store لواجهات API ومسارات الإدارة.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // واجهات API: بلا CSP (ليست مستندات HTML) + منع التخزين المؤقت
  if (pathname.startsWith("/api")) {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images") ||
    pathname === "/og.jpg" ||
    pathname === "/favicon.svg" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    PUBLIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const first = pathname.split("/")[1];
  const isLocalized = first === "ar" || first === "en";
  if (!isLocalized) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/ar" : `/ar${pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);

  // صفحات لوحة التحكم/الحساب: منع التخزين المؤقت على مستوى المتصفح والوسطاء
  if (/^\/(ar|en)\/admin(\/|$)/.test(pathname)) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images|favicon\\.svg|og\\.jpg|robots\\.txt|sitemap\\.xml).*)"],
};
