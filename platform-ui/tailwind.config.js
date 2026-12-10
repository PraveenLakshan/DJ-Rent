/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B101D',
        pearl: '#F7F8FB',
        alabaster: '#EFF2F7',
        crimson: '#E11D48',
        champagne: '#B4781E',
        electric: '#0284C7',
      },
      fontFamily: {
        display: ['"Syne"', '"Plus Jakarta Sans"', '"Noto Sans Sinhala"', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', '"Noto Sans Sinhala"', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans Sinhala"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'crimson-glow': '0 10px 26px -6px rgba(225, 29, 72, 0.38)',
        'gold-glow': '0 10px 24px -6px rgba(180, 120, 30, 0.25)',
        'cyan-glow': '0 10px 22px -6px rgba(2, 132, 199, 0.22)',
        'luxury-card': '0 10px 34px -10px rgba(15, 23, 42, 0.07), 0 2px 6px -1px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
