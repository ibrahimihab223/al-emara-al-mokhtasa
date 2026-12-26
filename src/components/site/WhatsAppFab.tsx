"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/components/providers";
import { SITE, waLink } from "@/lib/site";
import { cn } from "@/lib/utils";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.44.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.29Z" />
    </svg>
  );
}

export function WhatsAppFab() {
  const { locale, dict } = useI18n();
  const [open, setOpen] = useState(false);
  const isAr = locale === "ar";

  const options = [
    {
      key: "metal",
      title: isAr ? "قطاع التشطيبات المعمارية" : "Architectural Finishes",
      phone: SITE.metal.primary.intl,
      display: SITE.metal.primary.display,
    },
    {
      key: "advertising",
      title: isAr ? "قطاع الدعاية والإعلان" : "Advertising Sector",
      phone: SITE.advertising.primary.intl,
      display: SITE.advertising.primary.display,
    },
  ];

  return (
    <div className="fixed bottom-5 end-4 z-40 flex flex-col items-end gap-3 sm:bottom-7 sm:end-6">
      <div
        className={cn(
          "flex w-[270px] origin-bottom flex-col gap-2 rounded-3xl border border-white/10 bg-ink/95 p-3 shadow-lift backdrop-blur-xl transition-all duration-300",
          open ? "pointer-events-auto translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-3 scale-95 opacity-0",
        )}
      >
        <div className="flex items-center justify-between px-1.5 pb-1 pt-0.5">
          <p className="text-xs font-semibold text-ivory/80">
            {isAr ? "اختر القطاع للتواصل عبر واتساب" : "Choose a sector to chat on WhatsApp"}
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="rounded-full p-1 text-ivory/50 transition hover:bg-white/10 hover:text-ivory"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {options.map((opt) => (
          <a
            key={opt.key}
            href={waLink(opt.phone, dict.common.whatsappText)}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.04] p-3 transition hover:border-[#25D366]/50 hover:bg-[#25D366]/[0.08]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25D366]/15 text-[#4ade80]">
              <WhatsAppIcon className="h-5 w-5" />
            </span>
            <span className="flex min-w-0 flex-col text-start">
              <span className="text-[13px] font-semibold text-ivory">{opt.title}</span>
              <span className="text-xs text-ivory/50" dir="ltr">
                {opt.display}
              </span>
            </span>
          </a>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={isAr ? "تواصل عبر واتساب" : "Chat on WhatsApp"}
        aria-expanded={open}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_14px_40px_-10px_rgba(37,211,102,0.7)] transition-transform duration-300 hover:scale-105 active:scale-95"
      >
        {!open && (
          <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#25D366]/40" style={{ animationDuration: "2.4s" }} />
        )}
        {open ? <X className="h-6 w-6" /> : <WhatsAppIcon className="h-7 w-7" />}
      </button>
    </div>
  );
}
