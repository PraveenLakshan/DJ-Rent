/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#07090D',
        carbon: '#11151E',
        'carbon-soft': '#161B26',
        crimson: '#FF3D57',
        champagne: '#E5B96F',
        electric: '#22D3EE',
      },
      fontFamily: {
        display: ['"Syne"', '"Plus Jakarta Sans"', '"Noto Sans Sinhala"', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', '"Noto Sans Sinhala"', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans Sinhala"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'crimson-glow': '0 0 28px -6px rgba(255, 61, 87, 0.5)',
        'gold-glow': '0 0 24px -6px rgba(229, 185, 111, 0.4)',
        'cyan-glow': '0 0 20px -6px rgba(34, 211, 238, 0.4)',
      },
    },
  },
  plugins: [],
};
