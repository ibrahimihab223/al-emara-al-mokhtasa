"use client";

import Link from "next/link";
import { useI18n } from "@/components/providers";
import { localePath } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface LogoProps {
  /** على خلفية داكنة (افتراضي) أم فاتحة */
  tone?: "light" | "dark";
  className?: string;
  compact?: boolean;
}

/** شعار مؤسسة العمارة المختصة — قوس معماري بشرائح ذهبية */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <rect x="1" y="1" width="46" height="46" rx="13" className="fill-gold" />
      <path
        d="M11 36V23.5C11 16.04 16.7 10 23.9 10c7.1 0 12.8 5.9 13 13.2V36"
        stroke="#0A0A0B"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path d="M18.6 36V25.5" stroke="#0A0A0B" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M24.2 36V21.5" stroke="#0A0A0B" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M29.8 36V25.5" stroke="#0A0A0B" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M8.5 36h31" stroke="#0A0A0B" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ tone = "light", className, compact = false }: LogoProps) {
  const { locale, dict } = useI18n();
  const isAr = locale === "ar";
  return (
    <Link
      href={localePath(locale, "/")}
      aria-label={dict.brand.full}
      className={cn("group inline-flex shrink-0 items-center gap-2.5 sm:gap-3", className)}
    >
      <LogoMark className="h-9 w-9 shrink-0 transition-transform duration-500 group-hover:-rotate-3 sm:h-11 sm:w-11" />
      {!compact && (
        <span className="flex min-w-0 flex-col justify-center gap-[3px] leading-none">
          {isAr ? (
            <>
              <span
                className={cn(
                  "whitespace-nowrap font-display text-[17px] font-extrabold leading-none sm:text-[21px]",
                  tone === "light" ? "text-ivory" : "text-ink",
                )}
              >
                العمارة <span className="text-gold">المختصة</span>
              </span>
              <span
                className={cn(
                  "hidden text-[8px] font-semibold uppercase tracking-[0.24em] sm:block sm:text-[8.5px] sm:tracking-[0.28em]",
                  tone === "light" ? "text-white/55" : "text-ink/55",
                )}
                dir="ltr"
              >
                AL EMARA AL MOKHTASA
              </span>
            </>
          ) : (
            <>
              <span
                className={cn(
                  "whitespace-nowrap font-display text-[12px] font-extrabold uppercase leading-none tracking-[0.02em] min-[390px]:text-[13.5px] sm:text-[16px] sm:tracking-[0.04em]",
                  tone === "light" ? "text-ivory" : "text-ink",
                )}
              >
                AL EMARA <span className="text-gold">AL MOKHTASA</span>
              </span>
              <span
                className={cn(
                  "hidden text-[8px] font-semibold uppercase tracking-[0.18em] sm:block sm:text-[8.5px] sm:tracking-[0.24em]",
                  tone === "light" ? "text-white/55" : "text-ink/55",
                )}
              >
                Architectural Finishes &amp; Advertising
              </span>
            </>
          )}
        </span>
      )}
    </Link>
  );
}
