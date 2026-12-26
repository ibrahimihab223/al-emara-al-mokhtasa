import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // درجات الشفافية الكاملة (0–100) حتى تعمل صيغ مثل text-ivory/55 و border-white/12
      opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [String(i), String(i / 100)])),
      colors: {
        ink: "#09090A",
        coal: "#101113",
        graphite: "#17191D",
        steel: "#2B2E34",
        ivory: "#F4F0E8",
        bone: "#EAE4D8",
        sand: "#D8CDBB",
        gold: {
          DEFAULT: "#F2B300",
          200: "#FFE9A6",
          300: "#FFD866",
          400: "#FFC933",
          500: "#F2B300",
          600: "#D99E00",
          700: "#A87A00",
        },
      },
      fontFamily: {
        display: ["var(--font-alexandria)", "system-ui", "sans-serif"],
        body: ["var(--font-plex-arabic)", "system-ui", "sans-serif"],
        serif: ["var(--font-cormorant)", "Georgia", "serif"],
      },
      boxShadow: {
        glow: "0 0 60px -12px rgba(242, 179, 0, 0.45)",
        card: "0 24px 60px -30px rgba(9, 9, 10, 0.35)",
        lift: "0 30px 80px -40px rgba(0, 0, 0, 0.6)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.55", transform: "scale(1.12)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        spinSlow: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
      },
      animation: {
        marquee: "marquee 36s linear infinite",
        "fade-up": "fade-up 0.9s cubic-bezier(0.2, 0.65, 0.2, 1) both",
        "fade-in": "fade-in 1.2s ease both",
        "pulse-soft": "pulse-soft 2.6s ease-in-out infinite",
        float: "float 6s ease-in-out infinite",
        shimmer: "shimmer 1.8s linear infinite",
        "spin-slow": "spinSlow 18s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
