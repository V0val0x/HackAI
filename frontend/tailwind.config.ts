import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          amber: "#f59e0b"
        }
      }
    }
  },
  darkMode: "class",
  plugins: []
} satisfies Config;
