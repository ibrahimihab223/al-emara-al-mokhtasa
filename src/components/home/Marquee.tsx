import { Asterisk } from "lucide-react";

export function Marquee({ items }: { items: string[] }) {
  return (
    <div className="relative overflow-hidden border-y border-ink/15 bg-gold py-3.5 text-ink" dir="ltr">
      <div className="marquee-track" aria-hidden="true">
        {[0, 1].map((half) => (
          <div key={half} className="flex shrink-0 items-center">
            {items.map((item, i) => (
              <span key={`${half}-${i}`} className="flex items-center gap-5 whitespace-nowrap px-5 font-display text-sm font-bold sm:text-[15px]">
                <span>{item}</span>
                <Asterisk className="h-4 w-4 opacity-50" />
              </span>
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">{items.join(" · ")}</span>
    </div>
  );
}
