/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Tambour signature turquoise — the brand's real identity
        brand: {
          DEFAULT: "#069BA6",
          50: "#EAFBFB",
          100: "#C9F2F4",
          200: "#97E5E9",
          300: "#5BD2D8",
          400: "#25BAC2",
          500: "#069BA6",
          600: "#057F8A",
          700: "#0A646E",
          800: "#0E515A",
          900: "#10444B",
          950: "#06282D",
        },
        // warm construction amber — the complementary accent
        amber: { DEFAULT: "#F5A623", soft: "#FBE5C8" },
        success: "#1F9D63",
        // alert red — out-of-stock tags and scheduling conflicts (never the brand)
        danger: {
          DEFAULT: "#E11D2A",
          50: "#FEF2F2",
          100: "#FEE2E2",
          200: "#FECACA",
          500: "#E11D2A",
          600: "#C81420",
          700: "#A50F1A",
        },
        // warm-neutral surfaces (NOT default slate — that's the generic tell)
        ink: "#15171B",
        paper: "#F6F4EF",
        surface: {
          50: "#F7F6F3",
          100: "#EFEDE8",
          200: "#E4E1DA",
          700: "#23262B",
          800: "#191C20",
          850: "#15181C",
          900: "#121419",
          950: "#0A0B0E",
        },
      },
      fontFamily: {
        sans: ["Heebo", "system-ui", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      letterSpacing: {
        kicker: "0.16em",
      },
      boxShadow: {
        // restrained, premium — mostly hairline + soft ambient
        card: "0 1px 2px rgba(16,18,22,.04)",
        lift: "0 24px 60px -22px rgba(0,0,0,.5)",
        glow: "0 8px 30px -10px rgba(6,155,166,.5)",
        rail: "inset 2px 0 0 0 #069BA6",
      },
      borderRadius: {
        xl: "0.85rem",
        "2xl": "1.15rem",
      },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(10px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        "pulse-ring": { "0%": { boxShadow: "0 0 0 0 rgba(6,155,166,.5)" }, "70%": { boxShadow: "0 0 0 10px rgba(6,155,166,0)" }, "100%": { boxShadow: "0 0 0 0 rgba(6,155,166,0)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        "flow-dash": { to: { strokeDashoffset: "-16" } },
      },
      animation: {
        "fade-up": "fade-up .45s cubic-bezier(.22,1,.36,1) both",
        "pulse-ring": "pulse-ring 1.8s cubic-bezier(.66,0,0,1) infinite",
        shimmer: "shimmer 1.6s infinite",
        "flow-dash": "flow-dash 1s linear infinite",
      },
    },
  },
  plugins: [],
};
