import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        burgundy: {
          950: "#1D0206",
          900: "#2D0409",
          800: "#45060D",
          700: "#5D0911",
          600: "#790B13",
          500: "#A61020",
          400: "#C42838",
          300: "#D96671",
          200: "#EBA3AA",
          100: "#F7D9DC",
        },
        ivory: {
          50: "#FFFDF9",
          100: "#FFF7EC",
          200: "#FFF0DC",
          300: "#F6E3C6",
          400: "#E8D5B7",
          500: "#D4BA94",
          600: "#B89A6E",
        },
        champagne: "#E8D5B7",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
      },
      fontFamily: {
        display: ["var(--font-anton)", "var(--font-bebas)", "sans-serif"],
        bebas: ["var(--font-bebas)", "sans-serif"],
        serif: ["var(--font-playfair)", "Georgia", "serif"],
        sans: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        leather: "0 24px 60px -15px rgba(20, 2, 4, 0.72), inset 0 1px 0 rgba(255, 240, 220, 0.14)",
        card: "0 14px 36px -12px rgba(20, 2, 4, 0.55), inset 0 1px 0 rgba(255, 240, 220, 0.08)",
        ivory: "0 12px 30px -10px rgba(69, 6, 13, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.7)",
        emboss: "inset 0 1px 2px rgba(0,0,0,0.45), 0 1px 0 rgba(255,240,220,0.12)",
      },
      keyframes: {
        "float-slow": {
          "0%, 100%": { transform: "translateY(0px) rotate(var(--tw-rotate, 0deg))" },
          "50%": { transform: "translateY(-10px) rotate(var(--tw-rotate, 0deg))" },
        },
        "web-pulse": {
          "0%, 100%": { opacity: "0.28" },
          "50%": { opacity: "0.52" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "float-slow": "float-slow 6s ease-in-out infinite",
        "web-pulse": "web-pulse 4s ease-in-out infinite",
        shimmer: "shimmer 2.8s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
