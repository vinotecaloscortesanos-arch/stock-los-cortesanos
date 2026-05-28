import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Fuentes: el index.html del App carga Fraunces (display) + Inter Tight (UI).
        display: ["Fraunces", "ui-serif", "Georgia", "serif"],
        sans: ['"Inter Tight"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          950: "#0A0A0A",
          900: "#111111",
          800: "#1A1A1A",
          700: "#2A2A2A",
          500: "#6B6B6B",
          300: "#B5B5B5",
        },
        paper: {
          50:  "#FAFAF7", // fondo principal
          100: "#F4F3EE",
          200: "#ECEAE2",
          300: "#D9D6CB",
        },
        wine: {
          DEFAULT: "#5B1A1A",
          light:   "#7A2A2A",
          dark:    "#3D0F0F",
        },
        gold: "#B8985A",
        ok:      "#1F7A4D",
        warn:    "#B07A00",
        danger:  "#B23A2A",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(10,10,10,0.04), 0 1px 1px rgba(10,10,10,0.02)",
        soft: "0 8px 24px -8px rgba(10,10,10,0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
