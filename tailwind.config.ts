import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        display: ["Plus Jakarta Sans", "sans-serif"]
      },
      colors: {
        cream: {
          50: "#FDFCF7",
          100: "#F9F6EC",
          200: "#F2ECDA",
          300: "#E5DCC0"
        }
      },
      boxShadow: {
        soft: "0 12px 32px -8px rgba(6, 78, 59, 0.08)",
        phone: "0 25px 60px -15px rgba(2, 44, 34, 0.25)"
      }
    }
  },
  plugins: []
} satisfies Config;
