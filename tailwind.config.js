export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        sage: {
          50: "#f5f8f2",
          100: "#e6eee0",
          200: "#ccdcbc",
          300: "#a7c38e",
          400: "#81a665",
          500: "#5f8748",
          600: "#496b37",
          700: "#3b552f",
          800: "#314529",
          900: "#293923"
        },
        mineral: {
          50: "#f7f5ef",
          100: "#ebe4d7",
          200: "#d6c7ac",
          300: "#bea47d",
          400: "#a98859",
          500: "#8a6b43"
        },
        clay: "#c56b48",
        ink: "#1f2b23"
      },
      boxShadow: {
        phone: "0 28px 70px rgba(26, 39, 31, 0.22)",
        soft: "0 18px 55px rgba(45, 64, 48, 0.12)",
      }
    },
  },
  plugins: [],
};
