const colors = require('./src/ui/colors.cjs');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './App.js',
    './index.js',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ...colors,
        slateText: '#0f172a',
        softBg: '#f8fafc',
        cardBorder: '#e2e8f0',
        success: '#16a34a',
        danger: '#dc2626',
        warning: '#f59e0b',
      },
      borderRadius: {
        xl2: '20px',
      },
      boxShadow: {
        card: '0 2px 6px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
