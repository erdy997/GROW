/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 50: '#eef2f8', 100: '#d5deec', 200: '#aebfdb', 300: '#7d97c2', 400: '#4f6fa6', 500: '#33548c', 600: '#254272', 700: '#1c335b', 800: '#152747', 900: '#0f1d36' },
        teal: { 50: '#ecfbf8', 100: '#cff5ee', 200: '#a0e9dc', 300: '#67d6c5', 400: '#34bcaa', 500: '#1a9f8f', 600: '#138074', 700: '#13665e' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
    },
  },
  plugins: [],
}
