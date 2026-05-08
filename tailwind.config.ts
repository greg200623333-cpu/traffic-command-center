import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        tactical: {
          bg: "#0D1117",
          panel: "#11131a",
          border: "#1e2130",
          text: "#8b92a8",
          highlight: "#e2e5ef",
        },
        radar: {
          green: "#00ff88",
          dim: "#00ff8833",
          glow: "#00ff8866",
        },
        alert: {
          yellow: "#ffcc00",
          dim: "#ffcc0033",
          glow: "#ffcc0066",
        },
        danger: {
          red: "#ff3366",
          dim: "#ff336633",
          glow: "#ff336666",
        },
        deep: {
          space: "#0D1117",
          void: "#000000",
        },
      },
      fontFamily: {
        mono: [
          "var(--font-jetbrains)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      animation: {
        "scan-line": "scanLine 3s linear infinite",
        "grid-pulse": "gridPulse 4s ease-in-out infinite",
        "count-up": "countUp 0.5s ease-out forwards",
        "pulse-glow": "pulseGlow 2s ease-in-out infinite",
        "breathe": "breathe 3s ease-in-out infinite",
        "typewriter": "typewriter 0.8s steps(20) forwards",
        "crt-flicker": "crtFlicker 0.15s infinite",
        "corner-pulse": "cornerPulse 2s ease-in-out infinite",
        "shimmer": "shimmer 1.5s infinite",
      },
      keyframes: {
        scanLine: {
          "0%": { transform: "translateY(-100%)", opacity: "0" },
          "10%": { opacity: "1" },
          "90%": { opacity: "1" },
          "100%": { transform: "translateY(100vh)", opacity: "0" },
        },
        gridPulse: {
          "0%, 100%": { opacity: "0.15" },
          "50%": { opacity: "0.35" },
        },
        countUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseGlow: {
          "0%, 100%": { boxShadow: "0 0 4px #00ff8844" },
          "50%": { boxShadow: "0 0 16px #00ff88aa, 0 0 32px #00ff8833" },
        },
        breathe: {
          "0%, 100%": { opacity: "0.4", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.05)" },
        },
        typewriter: {
          "0%": { width: "0%" },
          "100%": { width: "100%" },
        },
        crtFlicker: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.98" },
        },
        cornerPulse: {
          "0%, 100%": { opacity: "0.6" },
          "50%": { opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
