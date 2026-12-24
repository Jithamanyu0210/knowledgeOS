/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        brand: {
          50: '#faffdb',
          100: '#f3ffb0',
          200: '#e8ff78',
          300: '#d9ff43',
          400: '#c8f528',
          500: '#b3e000',
          600: '#8fb300',
          700: '#6a8500',
          800: '#495c00',
          900: '#2d3800',
          950: '#171d00',
        },
        signal: {
          500: '#ff5722',
          600: '#e64210',
        },
      },
      boxShadow: {
        soft: '0 2px 0 0 rgba(10, 10, 10, 0.08)',
        'soft-dark': '0 4px 20px -4px rgba(0, 0, 0, 0.65)',
      },
    },
  },
  plugins: [],
};
