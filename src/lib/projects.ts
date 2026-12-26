export type ProjectCat = "metal" | "advertising";

export interface ProjectItem {
  id: string;
  cat: ProjectCat;
  image: string;
  titleAr: string;
  titleEn: string;
  tagAr: string;
  tagEn: string;
  /** تكبير البطاقة في الشبكة */
  wide?: boolean;
}

export const PROJECTS: ProjectItem[] = [
  {
    id: "facade",
    cat: "metal",
    image: "/images/facade-wide.jpg",
    titleAr: "واجهة سكنية بشرائح خشابية",
    titleEn: "Residential façade with wood-grain fins",
    tagAr: "شرائح الواجهات",
    tagEn: "Façade fins",
    wide: true,
  },
  {
    id: "doors",
    cat: "metal",
    image: "/images/app-doors.jpg",
    titleAr: "بوابة خارجية بتشطيب خشابي أفقي",
    titleEn: "Exterior gate, horizontal wood grain",
    tagAr: "أبواب وبوابات",
    tagEn: "Doors & gates",
  },
  {
    id: "windows",
    cat: "metal",
    image: "/images/app-windows.jpg",
    titleAr: "إطارات نوافذ فحمية مطفية",
    titleEn: "Charcoal matt window frames",
    tagAr: "إطارات النوافذ",
    tagEn: "Window frames",
  },
  {
    id: "pergolas",
    cat: "metal",
    image: "/images/app-pergolas.jpg",
    titleAr: "مظلة خارجية بتشطيب رمادي داكن",
    titleEn: "Exterior pergola with a dark grey finish",
    tagAr: "مظلات",
    tagEn: "Pergolas",
  },
  {
    id: "woodtubes",
    cat: "metal",
    image: "/images/wood-tubes.jpg",
    titleAr: "قطاعات ألومنيوم بتشطيب خشابي",
    titleEn: "Wood-grain aluminium profiles",
    tagAr: "بودرة على بودرة",
    tagEn: "Powder-on-powder",
  },
  {
    id: "booth",
    cat: "advertising",
    image: "/images/ad-booth.jpg",
    titleAr: "جناح معرض بلمسة ذهبية",
    titleEn: "Exhibition booth with golden accents",
    tagAr: "بوثات ومعارض",
    tagEn: "Booths & exhibitions",
  },
  {
    id: "signage",
    cat: "advertising",
    image: "/images/ad-signage.jpg",
    titleAr: "شعار مجسم مضيء على واجهة استقبال",
    titleEn: "Backlit 3D emblem on a reception wall",
    tagAr: "حروف بارزة",
    tagEn: "3D signage",
  },
  {
    id: "wrap",
    cat: "advertising",
    image: "/images/ad-wrap.jpg",
    titleAr: "استيكر سيارة بألوان الهوية",
    titleEn: "Branded vehicle wrap",
    tagAr: "طباعة واستيكرات",
    tagEn: "Printing & wraps",
  },
  {
    id: "awards",
    cat: "advertising",
    image: "/images/ad-awards.jpg",
    titleAr: "دروع أكريليك بتشطيب ذهبي",
    titleEn: "Acrylic awards with a gold finish",
    tagAr: "دروع وهدايا",
    tagEn: "Awards & gifts",
  },
  {
    id: "identity",
    cat: "advertising",
    image: "/images/ad-identity.jpg",
    titleAr: "نظام هوية بصرية متكامل",
    titleEn: "Complete visual identity system",
    tagAr: "هوية بصرية",
    tagEn: "Brand identity",
  },
];
