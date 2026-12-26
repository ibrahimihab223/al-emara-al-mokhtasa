import { ar, en, type Dictionary } from "./dictionary";

export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}

export function getDictionary(locale: Locale): Dictionary {
  return locale === "ar" ? ar : en;
}

export function dirOf(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

export function otherLocale(locale: Locale): Locale {
  return locale === "ar" ? "en" : "ar";
}

/** يضيف بادئة اللغة إلى مسار داخلي مع الحفاظ على الـ hash */
export function localePath(locale: Locale, path = "/"): string {
  if (!path || path === "/") return `/${locale}`;
  if (path.startsWith("http") || path.startsWith("mailto:") || path.startsWith("tel:")) return path;
  const [clean, hash] = path.split("#");
  const base = clean.startsWith("/") ? clean : `/${clean}`;
  const prefixed = base === "/" ? `/${locale}` : `/${locale}${base}`;
  return hash ? `${prefixed}#${hash}` : prefixed;
}

/** يحوّل المسار الحالي إلى اللغة الأخرى مع الحفاظ على الصفحة والـ hash */
export function switchLocalePath(pathname: string, target: Locale): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return `/${target}`;
  parts[0] = target;
  return `/${parts.join("/")}`;
}

export function formatDateTime(utc: string, locale: Locale): string {
  const date = new Date(utc.includes("T") ? utc : utc.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return utc;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(date);
}
