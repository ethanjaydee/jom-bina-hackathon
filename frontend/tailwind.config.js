/** @type {import('tailwindcss').Config} */
// The exact Stitch design tokens from the original pages' tailwind-config
// script block: colors, fonts, border radii, and spacing scale.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // "Sea from Space" palette: deep ocean navy through teal with a
        // golden-sand accent (from the reference palette image).
        "midnight": "#0a1530",
        "background": "#0a1530",
        "surface": "#0e1d3f",
        "surface-container": "#13264e",
        "surface-container-high": "#1a3161",
        "surface-container-lowest": "#060d20",
        "surface-container-low": "#112142",
        "surface-container-highest": "#223c72",
        "on-surface": "#dce8f2",
        "on-surface-variant": "#9db3cc",
        "primary": "#45c6d8",          // shallow-water aqua
        "primary-container": "#2a94a8",
        "on-primary": "#04262e",
        "on-primary-container": "#d3f4fa",
        "secondary": "#2fa8a0",        // mid-ocean teal
        "on-secondary": "#032624",
        "secondary-container": "#1d7c78",
        "tertiary": "#e3b23c",         // golden sand
        "tertiary-container": "#b8862a",
        "on-tertiary": "#2e1f04",
        "outline": "#35507e",
        "outline-variant": "#1f3358",
      },
      borderRadius: {
        DEFAULT: "0.375rem",
        lg: "0.75rem",
        xl: "1rem",
        "2xl": "1.5rem",
        "3xl": "2rem",
        full: "9999px",
      },
      fontFamily: {
        "display": ["Bitcount Grid Double", "Outfit", "sans-serif"],
        "headline-xl": ["Bitcount Grid Double", "Outfit", "sans-serif"],
        "headline-lg": ["Bitcount Grid Double", "Outfit", "sans-serif"],
        "headline-md": ["Bitcount Grid Double", "Outfit", "sans-serif"],
        "title-lg": ["Bitcount Grid Double", "Outfit", "sans-serif"],
        "title-md": ["Outfit", "sans-serif"],
        "body-lg": ["Outfit", "sans-serif"],
        "body-md": ["Outfit", "sans-serif"],
        "body-sm": ["Outfit", "sans-serif"],
        "label-lg": ["Outfit", "sans-serif"],
        "label-md": ["Outfit", "sans-serif"],
        "label-sm": ["Outfit", "sans-serif"],
      },
      spacing: {
        "gutter": "1.5rem",
        "space-xs": "0.25rem",
        "space-sm": "0.5rem",
        "space-md": "1rem",
        "space-lg": "1.5rem",
        "space-xl": "2.5rem",
        "margin": "2.5rem",
        "margin-mobile": "1.25rem",
      },
    },
  },
  plugins: [],
};
