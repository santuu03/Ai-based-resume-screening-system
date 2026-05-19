/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      colors: {
        brand: {
          50:  "#f0f4ff",
          100: "#e0e9ff",
          200: "#c1d3ff",
          300: "#93adff",
          400: "#6080ff",
          500: "#4f5eff",   // primary
          600: "#3b3ff7",
          700: "#2d2dd9",
          800: "#2626ae",
          900: "#252589",
        },
        accent: {
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
        },
        surface: {
          900: "#0a0a1a",
          800: "#0f1029",
          700: "#151535",
          600: "#1c1c45",
          500: "#252558",
        },
      },
      backgroundImage: {
        "gradient-brand": "linear-gradient(135deg, #4f5eff 0%, #8b5cf6 100%)",
        "gradient-dark":  "linear-gradient(135deg, #0a0a1a 0%, #0f1029 100%)",
        "gradient-card":  "linear-gradient(135deg, rgba(79,94,255,0.1) 0%, rgba(139,92,246,0.1) 100%)",
      },
      animation: {
        "fade-in":     "fadeIn 0.5s ease-in-out",
        "slide-up":    "slideUp 0.4s ease-out",
        "pulse-slow":  "pulse 3s infinite",
        "float":       "float 6s ease-in-out infinite",
        "spin-slow":   "spin 8s linear infinite",
        "glow":        "glow 2s ease-in-out infinite alternate",
      },
      keyframes: {
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%":   { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%":      { transform: "translateY(-10px)" },
        },
        glow: {
          "0%":   { boxShadow: "0 0 5px rgba(79,94,255,0.4)" },
          "100%": { boxShadow: "0 0 20px rgba(79,94,255,0.8), 0 0 40px rgba(139,92,246,0.4)" },
        },
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
};
