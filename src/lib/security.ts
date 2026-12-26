/**
 * أدوات سياق الطلب: عنوان IP (مع احترام TRUST_PROXY)، وكيل المستخدم، وفحص الأصل (Origin)
 * لمنع هجمات CSRF على واجهات POST العامة.
 */

function normalizeIp(value: string): string {
  const ip = value.trim().slice(0, 64);
  return ip || "unknown";
}

/** عنوان IP للعميل — لا نثق بترويسات الوكيل إلا عند ضبط TRUST_PROXY=1 خلف وكيل موثوق (Nginx) */
export function clientIpFromHeaders(h: Headers): string {
  if (process.env.TRUST_PROXY === "1") {
    const xff = h.get("x-forwarded-for");
    if (xff) return normalizeIp(xff.split(",")[0] ?? "");
    const real = h.get("x-real-ip");
    if (real) return normalizeIp(real);
  }
  return "direct";
}

export function clientIpFromRequest(request: Request): string {
  return clientIpFromHeaders(request.headers);
}

export function userAgentFromHeaders(h: Headers): string {
  return (h.get("user-agent") ?? "").slice(0, 240);
}

function allowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * فحص نفس الأصل لطلبات تغيير الحالة:
 *  - إن وُجد Origin: يجب أن يطابق مضيف الطلب (أو ALLOWED_ORIGINS الصريحة).
 *  - وإلا إن وُجد Sec-Fetch-Site: يجب أن يكون same-origin أو none.
 *  - الطلبات غير المتصفحية بلا الترويستين (مثل الاختبارات/سكربتات الخادم) تُسمح.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) {
    if (!origin || origin === "null") return false;
    if (allowedOrigins().includes(origin)) return true;
    try {
      const parsed = new URL(origin);
      const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
      if (!host) return false;
      const hostName = host.split(",")[0].trim().toLowerCase();
      return parsed.host.toLowerCase() === hostName && (parsed.protocol === "https:" || parsed.protocol === "http:");
    } catch {
      return false;
    }
  }
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  return true;
}

export function requestMeta(request: Request): { ip: string; userAgent: string } {
  return { ip: clientIpFromRequest(request), userAgent: userAgentFromHeaders(request.headers) };
}

/** فحص ترويسة Content-Length قبل قراءة الجسم (حماية من استهلاك الذاكرة) */
export function exceedsContentLength(request: Request, maxBytes: number): boolean {
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const n = Number(raw);
  return Number.isFinite(n) && n > maxBytes;
}
