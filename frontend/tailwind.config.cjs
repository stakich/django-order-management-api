/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brown: "#4A2E05",
        onbrown: "#F6EFE4",
        tan: "#EFE6D8",
        line: "#DCCFBD",
        ink: "#2B1B06",
        muted: "#6B5640",
        card: "#F6F1EA",
        accent: "#D23F24",
      },
      fontFamily: {
        serif: ["Instrument Serif", "Georgia", "serif"],
        sans: ["Space Grotesk", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
