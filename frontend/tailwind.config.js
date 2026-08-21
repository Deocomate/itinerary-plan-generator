/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#1a73e8",
        "primary-dark": "#1557b0",
        "primary-light": "#e8f0fe",
        success: "#34a853",
        danger: "#ea4335",
        warn: "#fbbc04",
        bg: "#f5f7fa",
        surface: "#ffffff",
        border: "#dadce0",
        text: "#202124",
        "text-muted": "#5f6368",
        "text-light": "#80868b",
      },
      fontFamily: {
        sans: ['Monterrast', 'Montserrat', '"Segoe UI"', "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
