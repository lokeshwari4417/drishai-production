import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Deep Medical Blue primary palette — approachable healthcare trust
        brand: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          450: "#38bdf8",
          500: "#2563eb",
          600: "#1d4ed8",
          700: "#1e40af",
          800: "#1e3a8a",
          900: "#0f172a",
          950: "#0a1936",
        },
        // Clinical Teal secondary palette
        secondary: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          300: "#5eead4",
          400: "#2dd4bf",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
          800: "#115e59",
          900: "#134e4a",
        },
        // Fresh Mint accent
        mint: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
        },
        // Soft medical indigo/warm amber accent compatibility
        accent: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
        },
        severity: {
          0: "#10b981", // No DR — fresh clinical green
          1: "#65a30d", // Mild — olive-green
          2: "#d97706", // Moderate — amber
          3: "#ea580c", // Severe — warm orange
          4: "#dc2626", // Proliferative — clinical red
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
      keyframes: {
        "scan-sweep": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "ring-pulse": {
          "0%, 100%": { opacity: "0.5", transform: "scale(1)" },
          "50%": { opacity: "0.15", transform: "scale(1.08)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.92)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "bob-gentle": {
          "0%, 100%": { transform: "translateY(0px) scale(1)" },
          "50%": { transform: "translateY(-4px) scale(1.015)" },
        },
        "wave-hand": {
          "0%, 100%": { transform: "rotate(0deg)" },
          "18%": { transform: "rotate(14deg)" },
          "34%": { transform: "rotate(-6deg)" },
          "50%": { transform: "rotate(12deg)" },
          "66%": { transform: "rotate(0deg)" },
        },
        "blink-eye": {
          "0%, 88%, 100%": { transform: "scaleY(1)" },
          "92%, 95%": { transform: "scaleY(0.08)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.9", transform: "scale(1)" },
          "50%": { opacity: "0.55", transform: "scale(0.96)" },
        },
        "head-think": {
          "0%, 100%": { transform: "rotate(0deg) translateY(0px)" },
          "35%": { transform: "rotate(-6deg) translateY(-2px)" },
          "70%": { transform: "rotate(-3.5deg) translateY(-1px)" },
        },
        "listen-lean": {
          "0%, 100%": { transform: "rotate(0deg) translateX(0px)" },
          "45%": { transform: "rotate(5deg) translateX(2px)" },
        },
        "happy-bounce": {
          "0%, 100%": { transform: "translateY(0px) scale(1)" },
          "40%": { transform: "translateY(-6px) scale(1.035)" },
          "65%": { transform: "translateY(-2px) scale(1.01)" },
        },
        "mouth-talk": {
          "0%, 100%": { transform: "scaleY(0.35) scaleX(0.95)" },
          "25%": { transform: "scaleY(1.15) scaleX(1.04)" },
          "50%": { transform: "scaleY(0.55) scaleX(0.98)" },
          "75%": { transform: "scaleY(1.05) scaleX(1.02)" },
        },
        "shadow-breathe": {
          "0%, 100%": { opacity: "0.26", transform: "scaleX(1)" },
          "50%": { opacity: "0.14", transform: "scaleX(0.88)" },
        },
        "sound-ripple": {
          "0%, 100%": { opacity: "0.25", transform: "scale(0.92)" },
          "50%": { opacity: "0.95", transform: "scale(1.08)" },
        },
      },
      animation: {
        "scan-sweep": "scan-sweep 2.2s linear infinite",
        "ring-pulse": "ring-pulse 2.4s ease-in-out infinite",
        "fade-up": "fade-up 0.5s ease-out both",
        "fade-in": "fade-in 0.4s ease-out both",
        "pop-in": "pop-in 0.2s ease-out both",
        "float-slow": "float-slow 3.8s ease-in-out infinite",
        "bob-gentle": "bob-gentle 3s ease-in-out infinite",
        "wave-hand": "wave-hand 1.9s ease-in-out infinite",
        "blink-eye": "blink-eye 4.4s ease-in-out infinite",
        "pulse-soft": "pulse-soft 2.2s ease-in-out infinite",
        "head-think": "head-think 2.8s ease-in-out infinite",
        "listen-lean": "listen-lean 2.4s ease-in-out infinite",
        "happy-bounce": "happy-bounce 1.8s ease-in-out infinite",
        "mouth-talk": "mouth-talk 0.42s ease-in-out infinite",
        "shadow-breathe": "shadow-breathe 3.8s ease-in-out infinite",
        "sound-ripple": "sound-ripple 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
