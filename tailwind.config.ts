import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#2F333B", 700: "#3B404A", 600: "#4A505B" },
        ink: { DEFAULT: "#2F333B", soft: "#3B404A" },
        brand: { DEFAULT: "#FFC107", dark: "#B58500", light: "#FFF6D6" },
        page: "#F1F2F6",
        sale: "#E5251B",
      },
      fontFamily: { sans: ["var(--font-poppins)", "system-ui", "sans-serif"] },
      borderRadius: { card: "20px" },
      keyframes: {
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-14px)" } },
        bob: { "0%,100%": { transform: "translateY(0) rotate(0)" }, "50%": { transform: "translateY(-7px) rotate(3deg)" } },
        glow: { "0%,100%": { opacity: "0.25", transform: "scale(1)" }, "50%": { opacity: "0.42", transform: "scale(1.12)" } },
        pop: { "0%": { transform: "scale(0.6)" }, "60%": { transform: "scale(1.3)" }, "100%": { transform: "scale(1)" } },
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        shimmer: { from: { backgroundPosition: "0 0" }, to: { backgroundPosition: "40px 0" } },
        drop: { from: { opacity: "0", transform: "translateY(-6px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        bob: "bob 3.2s ease-in-out infinite",
        glow: "glow 5s ease-in-out infinite",
        pop: "pop .35s ease-out",
        marquee: "marquee 30s linear infinite",
        shimmer: "shimmer 1s linear infinite",
        drop: "drop .2s ease-out",
      },
      boxShadow: { card: "0 1px 2px rgba(0,0,0,0.05)" },
    },
  },
  plugins: [],
};
export default config;
