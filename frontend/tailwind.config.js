/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Source Serif 4"', 'Georgia', 'serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        sans: ['"Instrument Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"Spline Sans Mono"', '"JetBrains Mono"', 'monospace'],
      },
      colors: {
        brand: {
          50: '#eef3ff',
          100: '#dce6ff',
          200: '#bfd1ff',
          300: '#93b1ff',
          400: '#5e87f7',
          500: '#315fe8',
          600: '#254cd1',
          700: '#1d3cb0',
          800: '#172b59',
          900: '#122042',
          950: '#10182b',
        },
        sun: {
          50: '#fffbe6',
          100: '#fff2b8',
          200: '#ffe785',
          300: '#ffd84d',
          400: '#f5c524',
          500: '#dfb012',
          600: '#b88b09',
        },
        navy: {
          800: '#1f2b47',
          850: '#172b59',
          900: '#10182b',
          950: '#0c111e',
        },
        signal: {
          500: '#e11d48',
          600: '#be123c',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(16, 24, 43, 0.05), 0 8px 24px -12px rgba(49, 95, 232, 0.12)',
        'soft-dark': '0 1px 2px rgba(0, 0, 0, 0.45), 0 12px 32px -12px rgba(0, 0, 0, 0.72)',
        lift: '0 14px 32px -14px rgba(49, 95, 232, 0.22)',
      },
    },
  },
  plugins: [],
};
