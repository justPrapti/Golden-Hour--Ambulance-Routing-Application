/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class", // never applied: app is light-mode only
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}", "./lib/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--foreground))" },
        primary: { DEFAULT: "hsl(var(--primary) / <alpha-value>)", foreground: "hsl(var(--primary-foreground))" },
        danger: "hsl(var(--danger))",
        warn: "hsl(var(--warn))",
        ok: "hsl(var(--ok))",
      },
      borderRadius: { lg: "1.1rem", md: "0.85rem", sm: "0.5rem" },
    },
  },
  plugins: [],
};
