/**
 * بيانات التواصل والروابط الرسمية — مؤسسة العمارة المختصة
 * الأرقام مأخوذة من الملفات التعريفية للمصنع والوكالة (الدمام، السعودية).
 */
export const SITE = {
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  email: "info@al-emara.sa",
  mapsUrl: "https://www.google.com/maps?cid=15297247648125823451",
  metal: {
    primary: { display: "0591832881", intl: "+966591832881" },
    extra: [
      { display: "+966 58 023 2383", intl: "+966580232383" },
      { display: "+966 58 388 1007", intl: "+966583881007" },
    ],
  },
  advertising: {
    primary: { display: "0507033559", intl: "+966507033559" },
    extra: [] as { display: string; intl: string }[],
  },
} as const;

export function waLink(intl: string, text: string): string {
  return `https://wa.me/${intl.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(text)}`;
}

export function telLink(intl: string): string {
  return `tel:${intl}`;
}
