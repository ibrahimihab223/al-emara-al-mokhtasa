export type FinishType = "solid" | "wood";

export interface Finish {
  id: string;
  ar: string;
  en: string;
  subAr: string;
  subEn: string;
  type: FinishType;
  /** لون أساسي للعرض والألوان الموحدة */
  color: string;
  /** مسار صورة النقشة للخشابي */
  texture?: string;
}

export const FINISHES: Finish[] = [
  { id: "charcoal", ar: "فحمي مطفي", en: "Charcoal", subAr: "لون موحّد", subEn: "Solid colour", type: "solid", color: "#23262B" },
  { id: "signal", ar: "أصفر إشارة", en: "Signal Yellow", subAr: "لون موحّد", subEn: "Solid colour", type: "solid", color: "#F2B300" },
  { id: "sand", ar: "رملي دافئ", en: "Warm Sand", subAr: "لون موحّد", subEn: "Solid colour", type: "solid", color: "#C6AE8B" },
  { id: "forest", ar: "أخضر معماري", en: "Architectural Green", subAr: "لون موحّد", subEn: "Solid colour", type: "solid", color: "#14503F" },
  { id: "espresso", ar: "بني داكن", en: "Espresso", subAr: "تشطيب خشابي", subEn: "Wood grain", type: "wood", color: "#3A2318", texture: "/images/wood-espresso.jpg" },
  { id: "walnut", ar: "جوز", en: "Walnut", subAr: "تشطيب خشابي", subEn: "Wood grain", type: "wood", color: "#5E3520", texture: "/images/wood-walnut.jpg" },
  { id: "honey", ar: "ساج عسلي", en: "Honey Teak", subAr: "تشطيب خشابي", subEn: "Wood grain", type: "wood", color: "#B4702B", texture: "/images/wood-honey.jpg" },
  { id: "oak", ar: "بلوط فاتح", en: "Light Oak", subAr: "تشطيب خشابي", subEn: "Wood grain", type: "wood", color: "#D9B27C", texture: "/images/wood-oak.jpg" },
];

export const WOOD_FINISHES = FINISHES.filter((f) => f.type === "wood");
export const SOLID_FINISHES = FINISHES.filter((f) => f.type === "solid");

export function getFinish(id?: string | null): Finish | undefined {
  return FINISHES.find((f) => f.id === id);
}

export function finishName(f: Finish, locale: "ar" | "en"): string {
  return locale === "ar" ? f.ar : f.en;
}
