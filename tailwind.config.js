/** Same colors and fonts as imaginum.in. @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        cobalt: { DEFAULT: "#0a1a9c", deep: "#06106e", light: "#2a3fd6", soft: "#e8ecff", sky: "#9fb0ff" },
        ink: "#0b1446",
        paper: "#f4f6ff",
        muted: "rgba(11, 20, 70, 0.64)",
        line: "rgba(11, 20, 70, 0.1)",
      },
      fontFamily: {
        sans: ['"Geist Variable"', "system-ui", "sans-serif"],
        mono: ['"Geist Mono Variable"', "ui-monospace", "monospace"],
        pixel: ["Silkscreen", "monospace"],
      },
    },
  },
  plugins: [],
};
