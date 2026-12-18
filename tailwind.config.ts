import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx}", // game tile colours live in lib/games/registry.ts
  ],
  theme: {
    extend: {
      colors: {
        bg: "#150a2e",
        surface: "#211145",
        surface2: "#2e1a5e",
        line: "#452b7d",
        muted: "#b8a9da",
        gold: "#ffc83d",
        violet: "#8b5cff",
        win: "#3ddc68",
        loss: "#ff5a6b",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
