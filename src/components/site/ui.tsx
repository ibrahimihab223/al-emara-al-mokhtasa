import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  Trees,
  Palette,
  Building2,
  Store,
  Lightbulb,
  Printer,
  Trophy,
  PenTool,
  Sparkles,
  SprayCan,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { localePath, type Locale } from "@/lib/i18n";

export function DirArrow({ locale, className }: { locale: Locale; className?: string }) {
  const Icon = locale === "ar" ? ArrowLeft : ArrowRight;
  return <Icon aria-hidden="true" className={cn("h-4 w-4", className)} />;
}

const ICONS: Record<string, LucideIcon> = {
  spray: SprayCan,
  wood: Trees,
  palette: Palette,
  building: Building2,
  layers: Layers,
  booth: Store,
  sign: Lightbulb,
  print: Printer,
  award: Trophy,
  identity: PenTool,
  spark: Sparkles,
};

export function ServiceIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon aria-hidden="true" className={className} />;
}

interface SectionHeadProps {
  eyebrow: string;
  title: string;
  accent?: string;
  desc?: string;
  tone?: "dark" | "light";
  align?: "start" | "center";
  className?: string;
}

export function SectionHead({ eyebrow, title, accent, desc, tone = "light", align = "start", className }: SectionHeadProps) {
  const dark = tone === "dark";
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      <div className={cn("flex items-center gap-3", align === "center" && "justify-center")}>
        <span className="h-px w-7 bg-gold" aria-hidden="true" />
        <span className={cn("text-[12px] font-bold sm:text-[13px]", dark ? "text-gold-300" : "text-gold-700")}>{eyebrow}</span>
      </div>
      <h2
        className={cn(
          "mt-4 text-balance font-display text-[28px] font-extrabold leading-[1.3] sm:text-4xl lg:text-[42px] lg:leading-[1.25]",
          dark ? "text-ivory" : "text-ink",
        )}
      >
        {title}
      </h2>
      {accent && (
        <p className={cn("mt-2 font-serif text-2xl italic sm:text-[28px]", dark ? "text-gold-300/90" : "text-gold-700/90")}>
          {accent}
        </p>
      )}
      {desc && (
        <p className={cn("mt-4 text-[15px] leading-8 sm:text-base sm:leading-9", dark ? "text-ivory/60" : "text-ink/60")}>
          {desc}
        </p>
      )}
    </div>
  );
}

interface InnerHeroProps {
  locale: Locale;
  eyebrow: string;
  title: string;
  accent: string;
  desc: string;
  image?: string;
  badges?: string[];
  children?: React.ReactNode;
}

/** واجهة الصفحات الداخلية — داكنة دائمًا لتناسق الهيدر */
export function InnerHero({ locale, eyebrow, title, accent, desc, image, badges, children }: InnerHeroProps) {
  const isAr = locale === "ar";
  return (
    <section className="relative isolate overflow-hidden bg-ink pt-[78px]">
      {image && (
        <Image
          src={image}
          alt=""
          fill
          priority
          sizes="100vw"
          className={cn("object-cover opacity-45", isAr ? "object-[30%_center]" : "object-[65%_center]")}
        />
      )}
      <div
        className={cn(
          "absolute inset-0",
          isAr ? "bg-gradient-to-l from-ink via-ink/85 to-ink/25" : "bg-gradient-to-r from-ink via-ink/85 to-ink/25",
        )}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-ink/70" />
      <div className="blueprint-grid absolute inset-0 opacity-30" />
      <div className="wrap relative pb-16 pt-16 sm:pb-20 sm:pt-20 lg:pb-24 lg:pt-24">
        <div className="max-w-3xl">
          <div className="animate-fade-up">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-gold" aria-hidden="true" />
              <span className="text-xs font-bold text-gold-300 sm:text-[13px]">{eyebrow}</span>
            </div>
          </div>
          <h1
            className="mt-5 animate-fade-up text-balance font-display text-[34px] font-extrabold leading-[1.2] text-ivory sm:text-5xl lg:text-[58px] lg:leading-[1.15]"
            style={{ animationDelay: "80ms" }}
          >
            {title}
          </h1>
          <p
            className="mt-3 animate-fade-up font-serif text-2xl italic text-gold-300/90 sm:text-[30px]"
            style={{ animationDelay: "150ms" }}
          >
            {accent}
          </p>
          <p
            className="mt-5 max-w-2xl animate-fade-up text-[15px] leading-8 text-ivory/70 sm:text-lg sm:leading-9"
            style={{ animationDelay: "220ms" }}
          >
            {desc}
          </p>
          {badges && badges.length > 0 && (
            <div className="mt-7 flex animate-fade-up flex-wrap gap-2" style={{ animationDelay: "300ms" }}>
              {badges.map((badge) => (
                <span key={badge} className="chip-dark">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                  {badge}
                </span>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}

interface CtaBandProps {
  locale: Locale;
  content: { eyebrow: string; title: string; desc: string; primary: string; secondary: string };
  primaryHref?: string;
  secondaryHref?: string;
}

export function CtaBand({ locale, content, primaryHref = "/quote", secondaryHref = "/contact" }: CtaBandProps) {
  return (
    <section className="relative overflow-hidden bg-gold text-ink">
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: "repeating-linear-gradient(135deg, #000 0 2px, transparent 2px 28px)" }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute -end-24 -top-28 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.28)_0%,rgba(255,255,255,0)_68%)]" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-32 start-1/4 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(9,9,10,0.14)_0%,rgba(9,9,10,0)_68%)]" aria-hidden="true" />

      <div className="wrap relative grid items-center gap-10 py-16 lg:grid-cols-12 lg:gap-8 lg:py-20">
        <div className="lg:col-span-8">
          <div className="flex items-center gap-3">
            <span className="h-px w-7 bg-ink/60" aria-hidden="true" />
            <span className="text-xs font-bold text-ink/70 sm:text-[13px]">{content.eyebrow}</span>
          </div>
          <h2 className="mt-4 max-w-3xl text-balance font-display text-[28px] font-extrabold leading-[1.25] sm:text-4xl lg:text-[46px]">
            {content.title}
          </h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-8 text-ink/75 sm:text-base">{content.desc}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col">
          <Link href={localePath(locale, primaryHref)} className="btn-ink w-full">
            {content.primary}
            <DirArrow locale={locale} />
          </Link>
          <Link href={localePath(locale, secondaryHref)} className="btn-outline-dark w-full">
            {content.secondary}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function IllustrativeNote({ children, tone = "light", className }: { children: React.ReactNode; tone?: "light" | "dark"; className?: string }) {
  return (
    <p className={cn("text-xs leading-6", tone === "dark" ? "text-ivory/40" : "text-ink/45", className)}>
      {children}
    </p>
  );
}
