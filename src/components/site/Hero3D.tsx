"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/components/providers";
import { cn } from "@/lib/utils";

const HeroCanvas = dynamic(() => import("@/components/three/HeroCanvas"), { ssr: false });

class CanvasErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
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
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

/**
 * طبقة المشهد ثلاثي الأبعاد في الواجهة الرئيسية:
 * - تحاول تحميل WebGL بعد التركيب فقط (لا تعطّل SSR)
 * - عند عدم توفر WebGL أو حدوث خطأ تعرض صورة ثابتة بديلة
 */
export function Hero3D() {
  const { locale } = useI18n();
  const [mode, setMode] = useState<"pending" | "canvas" | "image">("pending");
  const [ready, setReady] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setMode(hasWebGL() ? "canvas" : "image");
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleReady = useCallback(() => setReady(true), []);
  const handleError = useCallback(() => setMode("image"), []);

  return (
    <div ref={hostRef} className="absolute inset-0 overflow-hidden" aria-hidden={mode === "image" ? "true" : undefined}>
      {/* الصورة البديلة / الأولية */}
      <Image
        src="/images/hero-tubes.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className={cn(
          "object-cover transition-opacity duration-1000",
          locale === "ar" ? "object-[62%_center] lg:object-[28%_center]" : "object-[62%_center] lg:object-[70%_center]",
          mode === "image" ? "opacity-100" : "opacity-0",
        )}
      />

      {mode === "canvas" && (
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-1000",
            ready ? "opacity-100" : "opacity-0",
            !inView && "pointer-events-none",
          )}
        >
          <CanvasErrorBoundary onError={handleError}>
            <HeroCanvas locale={locale} onReady={handleReady} active={inView} reduced={reduced} />
          </CanvasErrorBoundary>
        </div>
      )}

      {mode === "pending" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-gold/70" />
        </div>
      )}
    </div>
  );
}
