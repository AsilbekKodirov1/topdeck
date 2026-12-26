/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Segoe UI Variable"',
          '"Segoe UI"',
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        mono: ['"Cascadia Code"', '"Consolas"', "ui-monospace", "monospace"],
      },
      colors: {
        obsidian: {
          950: "#090b0f",
          900: "#0d1117",
          850: "#121720",
          800: "#171d28",
        },
        accent: {
          cyan: "#38bdf8",
          teal: "#2dd4bf",
          amber: "#fbbf24",
          rose: "#fb7185",
        },
      },
    },
  },
  plugins: [],
};
