import Image from "next/image";
import { Reveal } from "@/components/reveal";
import { SectionHead } from "@/components/site/ui";
import { cn } from "@/lib/utils";

interface ProcessStep {
  num: string;
  title: string;
  desc: string;
}

interface ProcessStepsProps {
  eyebrow: string;
  title: string;
  accent: string;
  desc: string;
  steps: readonly ProcessStep[];
  tone?: "light" | "dark";
  /** صورة جانبية مرافقة (اختياري) */
  image?: { src: string; alt: string };
  id?: string;
}

/** قسم مراحل العمل — يُستخدم في الرئيسية وصفحتي القطاعين */
export function ProcessSteps({ eyebrow, title, accent, desc, steps, tone = "dark", image, id }: ProcessStepsProps) {
  const dark = tone === "dark";
  return (
    <section id={id} className={cn("relative overflow-hidden py-20 lg:py-28", dark ? "bg-coal text-ivory" : "bg-bone text-ink")}>
      {dark && <div className="blueprint-grid absolute inset-0 opacity-30" aria-hidden="true" />}
      {dark && <div className="pointer-events-none absolute -top-32 end-1/4 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(242,179,0,0.09)_0%,rgba(242,179,0,0)_68%)]" aria-hidden="true" />}

      <div className="wrap relative">
        <div className={cn("grid gap-10", image ? "lg:grid-cols-12 lg:items-end" : "")}>
          <div className={image ? "lg:col-span-7" : ""}>
            <SectionHead eyebrow={eyebrow} title={title} accent={accent} desc={desc} tone={dark ? "dark" : "light"} className="max-w-2xl" />
          </div>
          {image && (
            <Reveal className="hidden lg:col-span-5 lg:block">
              <div className="relative ms-auto h-52 w-full max-w-md overflow-hidden rounded-3xl border border-white/10">
                <Image src={image.src} alt={image.alt} fill sizes="420px" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent" aria-hidden="true" />
              </div>
            </Reveal>
          )}
        </div>

        <ol className={cn("mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-5", image && "lg:mt-12")}>
          {steps.map((step, index) => (
            <li key={step.num}>
              <Reveal delay={index * 100} className="h-full">
                <div
                  className={cn(
                    "group relative flex h-full flex-col overflow-hidden rounded-3xl border p-6 transition-all duration-500 sm:p-7",
                    dark
                      ? "border-white/10 bg-white/[0.03] hover:border-gold/40 hover:bg-white/[0.05]"
                      : "border-ink/[0.08] bg-white hover:border-gold/60 hover:shadow-card",
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none absolute -end-1 -top-3 font-display text-[92px] font-extrabold leading-none transition-colors duration-500",
                      dark ? "text-white/[0.05] group-hover:text-gold/15" : "text-ink/[0.05] group-hover:text-gold/25",
                    )}
                    aria-hidden="true"
                    dir="ltr"
                  >
                    {step.num}
                  </span>
                  <span className={cn("relative flex h-12 w-12 items-center justify-center rounded-2xl font-serif text-xl italic", dark ? "bg-gold text-ink" : "bg-ink text-gold")} dir="ltr">
                    {index + 1}
                  </span>
                  <h3 className={cn("relative mt-6 font-display text-lg font-bold sm:text-xl", dark ? "text-ivory" : "text-ink")}>{step.title}</h3>
                  <p className={cn("relative mt-2.5 text-sm leading-8", dark ? "text-ivory/60" : "text-ink/60")}>{step.desc}</p>
                  <span className={cn("mt-auto block h-px w-full pt-6", dark ? "bg-white/[0.07]" : "bg-ink/[0.07]")} aria-hidden="true">
                    <span className="block h-px w-10 bg-gold transition-all duration-500 group-hover:w-24" />
                  </span>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
