"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Loader2, MousePointer2, Rotate3D } from "lucide-react";
import { useI18n } from "@/components/providers";
import { FINISHES, getFinish } from "@/lib/finishes";
import { localePath } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DirArrow, SectionHead } from "@/components/site/ui";

const StudioCanvas = dynamic(() => import("@/components/three/StudioCanvas"), { ssr: false });

class StudioErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  constructor(props: { children: ReactNode; onError: () => void }) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function hasWebGL(): boolean {
  try {
    if (typeof window === "undefined" || !("WebGLRenderingContext" in window)) return false;
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * استوديو التشطيبات: مجسّم 3D حي لتجربة اللون والخشب واللمعان قبل طلب عرض السعر.
 */
export function FinishStudio() {
  const { locale, dict } = useI18n();
  const t = dict.home.studio;
  const isAr = locale === "ar";
  const [finishId, setFinishId] = useState("honey");
  const [gloss, setGloss] = useState<"matt" | "gloss">("matt");
  const [supported, setSupported] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [near, setNear] = useState(false);

  useEffect(() => {
    setSupported(hasWebGL());
  }, []);

  // لا نحمّل مشهد Three.js إلا عند الاقتراب من القسم لتسريع التحميل الأول
  useEffect(() => {
    const el = viewerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setNear(true);
      },
      { threshold: 0.02, rootMargin: "0px 0px 220px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);

  const selected = getFinish(finishId) ?? FINISHES[0];
  const selectedName = isAr ? selected.ar : selected.en;
  const glossLabel = gloss === "gloss" ? t.glossGloss : t.glossMatt;
  const quoteHref = localePath(locale, `/quote?sector=metal&finish=${finishId}`);

  return (
    <section id="studio" className="relative overflow-hidden bg-coal py-20 lg:py-28">
      <div className="blueprint-grid absolute inset-0 opacity-40" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-40 start-1/4 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(242,179,0,0.09)_0%,rgba(242,179,0,0)_68%)]"
        aria-hidden="true"
      />

      <div className="wrap relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHead eyebrow={t.eyebrow} title={t.title} accent={t.accent} desc={t.desc} tone="dark" className="max-w-2xl" />
          <div className="hidden shrink-0 items-center gap-2 font-serif text-lg italic text-ivory/35 lg:flex" dir="ltr">
            <Rotate3D className="h-5 w-5 text-gold/70" />
            Interactive 3D
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:mt-12 lg:grid-cols-[1.12fr_0.88fr] lg:gap-8">
          {/* العارض ثلاثي الأبعاد */}
          <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(80%_80%_at_50%_38%,#1d1c18_0%,#0d0e10_70%)]">
            <div ref={viewerRef} className="relative h-[400px] sm:h-[480px] lg:h-[560px]">
              {supported === true && near && !failed && (
                <div className={cn("absolute inset-0 transition-opacity duration-700", ready ? "opacity-100" : "opacity-0")}>
                  <StudioErrorBoundary onError={onError}>
                    <StudioCanvas finishId={finishId} gloss={gloss} onReady={onReady} active={inView} />
                  </StudioErrorBoundary>
                </div>
              )}

              {/* بديل ثابت عند غياب WebGL */}
              {(supported === false || failed) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8 text-center">
                  <div
                    className="h-40 w-28 rounded-2xl border border-white/15 shadow-lift"
                    style={
                      selected.type === "wood"
                        ? { backgroundImage: `url(${selected.texture})`, backgroundSize: "cover" }
                        : { background: `linear-gradient(150deg, rgba(255,255,255,.25), transparent 40%), ${selected.color}` }
                    }
                  />
                  <p className="max-w-xs text-sm leading-7 text-ivory/55">{t.webglFallback}</p>
                </div>
              )}

              {/* تحميل */}
              {(supported === null || (supported === true && !failed && (!ready || !near))) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <Loader2 className="h-7 w-7 animate-spin text-gold" />
                  <p className="text-xs text-ivory/45">{t.loading}</p>
                </div>
              )}

              {/* شرائح فوق المشهد */}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4 sm:p-5">
                <span className="chip border-white/10 bg-ink/80 text-[11px] text-ivory/70">
                  <MousePointer2 className="h-3.5 w-3.5 text-gold" />
                  {t.dragHint}
                </span>
                <span className="chip border-gold/25 bg-ink/80 text-[11px] text-gold-300">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/30"
                    style={
                      selected.type === "wood"
                        ? { backgroundImage: `url(${selected.texture})`, backgroundSize: "cover" }
                        : { backgroundColor: selected.color }
                    }
                    aria-hidden="true"
                  />
                  {selectedName}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-ink/40 px-5 py-3.5 text-[11px] leading-5 text-ivory/40">
              <span>{t.note}</span>
              <span className="font-serif text-sm italic text-gold/70" dir="ltr">
                {selected.en} · {gloss === "gloss" ? "Gloss" : "Matt"}
              </span>
            </div>
          </div>

          {/* لوحة التحكم */}
          <div className="card-dark flex flex-col gap-6 p-5 sm:p-7">
            <div>
              <p className="text-sm font-semibold text-ivory/85">{t.finishLabel}</p>
              <div className="mt-3.5 grid grid-cols-4 gap-2 sm:gap-2.5">
                {FINISHES.map((f) => {
                  const active = f.id === finishId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFinishId(f.id)}
                      aria-pressed={active}
                      title={isAr ? f.ar : f.en}
                      className={cn(
                        "group relative rounded-2xl border p-1.5 text-start transition-all duration-300 sm:p-2",
                        active
                          ? "border-gold bg-gold/[0.09] shadow-[0_0_0_1px_rgba(242,179,0,0.35)]"
                          : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]",
                      )}
                    >
                      <span
                        className="block aspect-square w-full rounded-xl border border-white/10 shadow-inner transition-transform duration-500 group-hover:scale-[1.03]"
                        style={
                          f.type === "wood"
                            ? { backgroundImage: `url(${f.texture})`, backgroundSize: "cover", backgroundPosition: "center" }
                            : {
                                backgroundImage: "linear-gradient(140deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.28) 100%)",
                                backgroundColor: f.color,
                              }
                        }
                      />
                      <span className="mt-2 block truncate px-0.5 text-[11px] font-semibold text-ivory/85 sm:text-xs">
                        {isAr ? f.ar : f.en}
                      </span>
                      <span className="mt-0.5 block truncate px-0.5 text-[9.5px] text-ivory/40">
                        {isAr ? f.subAr : f.subEn}
                      </span>
                      {active && (
                        <span className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-ink shadow-md">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-ivory/85">{t.glossLabel}</p>
              <div className="mt-3 grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1">
                {(["matt", "gloss"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGloss(g)}
                    aria-pressed={gloss === g}
                    className={cn(
                      "rounded-full py-2.5 text-sm font-semibold transition-all duration-300",
                      gloss === g ? "bg-gold text-ink shadow-[0_6px_20px_-8px_rgba(242,179,0,0.8)]" : "text-ivory/60 hover:text-ivory",
                    )}
                  >
                    {g === "matt" ? t.glossMatt : t.glossGloss}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-ink/50 p-4">
              <p className="text-[11px] font-semibold text-ivory/40">{t.selected}</p>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="font-display text-lg font-bold text-ivory sm:text-xl">
                  {selectedName}
                  <span className="ms-2 font-body text-xs font-medium text-ivory/45">
                    / {gloss === "gloss" ? t.glossGloss : t.glossMatt}
                  </span>
                </p>
                <span className="font-serif text-base italic text-gold-300/90" dir="ltr">
                  {selected.en}
                </span>
              </div>
            </div>

            <Link href={quoteHref} className="btn-gold mt-auto w-full">
              {t.cta}
              <DirArrow locale={locale} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
