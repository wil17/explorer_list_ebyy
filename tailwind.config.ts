import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: "#FFFDF7",
        cream: "#F7F3E8",
        stoneborder: "#E6DFCE",
        ink: "#1E293B",
        mutedink: "#64748B",
        wishlist: "#F59E0B",
        visited: "#10B981",
        skyaccent: "#0EA5E9",
        coral: "#FB7185",
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "sans-serif"],
        game: ["'Fredoka'", "'Plus Jakarta Sans'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        "game-card": "0 4px 0 0 #E6DFCE, 0 10px 24px -12px rgba(30, 41, 59, 0.14)",
        "game-card-hover": "0 6px 0 0 #DDD3BC, 0 16px 30px -12px rgba(30, 41, 59, 0.18)",
        "game-btn-ink": "0 4px 0 0 #0F172A",
        "game-btn-sky": "0 4px 0 0 #0284C7",
        "game-btn-emerald": "0 4px 0 0 #059669",
        "game-btn-amber": "0 4px 0 0 #D97706",
        "game-btn-soft": "0 3px 0 0 #E2DAC6",
      },
    },
  },
  plugins: [],
};

export default config;
