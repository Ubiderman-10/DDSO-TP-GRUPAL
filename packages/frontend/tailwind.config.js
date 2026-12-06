const defaultTheme = require("tailwindcss/defaultTheme");

// Paleta de la plataforma: azul para la estructura y las acciones principales, naranja para destacar lo importante.
// Los neutros (slate) quedan para textos, bordes y fondos.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}", "./public/index.html"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', ...defaultTheme.fontFamily.sans],
      },
      // Los @keyframes están en index.css. Con `motion-safe:` solo se animan quienes no pidieron menos movimiento
      animation: {
        entrada: "entrada 0.45s ease-out backwards",
        crecer: "crecer 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) backwards",
      },
    },
  },
  plugins: [],
};
